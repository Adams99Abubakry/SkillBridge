import { createHmac, randomInt, timingSafeEqual } from 'node:crypto'
import { PASSING_SCORE } from './assessment'
import { gigSource } from './gigs'
import { limit, matches } from './auth'
import { emailSettings,sendEmail } from './brevo'
import { digest as hash,id,ready,row,rows,run,StateConflict,transaction,withMutation } from './db'

export const emailPurposes = ['register','verify','recover','login'] as const
export type EmailPurpose = (typeof emailPurposes)[number]
const tenMinutes = 10 * 60_000
const oneDay = 24 * 60 * 60_000

export async function emailMutation<T>(callback: () => T | Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try { return await withMutation(async () => callback()) }
    catch (error) {
      if (!(error instanceof StateConflict) || attempt >= 2) throw error
      await new Promise(resolve => setTimeout(resolve, 80 * (attempt + 1)))
    }
  }
}

function codeDigest(secret: string, email: string, purpose: EmailPurpose, code: string) {
  return createHmac('sha256', secret).update(JSON.stringify([email, purpose, code])).digest('hex')
}

export function canResetByEmail(role:string,verified:unknown){
  return role==='member'||Boolean(verified)
}
export async function issueEmailCode(email: string, purpose: EmailPurpose, ipKey: string, password?: string) {
  const settings = emailSettings()
  if (!settings) return 'unavailable'
  const result = await emailMutation(async () => {
    if (!limit('email-code-ip:'+ipKey,12,3600000) || !limit('email-code:'+hash(email),4,3600000)) return { limit: true }
    const user = row('SELECT u.id,u.role,u.password,p.verified FROM users u LEFT JOIN email_preferences p ON p.owner=u.id WHERE u.email=?', email)
    if (purpose === 'login' && !(await matches(password??'',user?.password) && user)) return { invalid:true }
    if (purpose !== 'login' && (purpose === 'register' ? user : purpose === 'recover' ? !user||!canResetByEmail(user.role,user.verified) : !user || user.verified)) return {}
    const previous = row('SELECT expires FROM email_codes WHERE email=? AND purpose=?', email, purpose)
    if (previous && Number(previous.expires) > Date.now() + tenMinutes - 60000) return { limit: true }
    if (!limit('brevo-code-budget',100,oneDay)) return { limit: true }
    const code = String(randomInt(1_000_000)).padStart(6,'0')
    const digest = codeDigest(settings.codeSecret,email,purpose,code)
    run(`INSERT INTO email_codes(email,purpose,digest,expires) VALUES(?,?,?,?)
      ON CONFLICT(email,purpose) DO UPDATE SET digest=excluded.digest,expires=excluded.expires,attempts=0`,
      email,purpose,digest,Date.now()+tenMinutes)
    return {code,digest}
  })
  if (result.invalid) return 'invalid'
  if (result.limit) return 'limited'
  if (!result.code) return 'accepted'
  const subject = purpose === 'login' ? 'Your SkillBridge sign-in code' : purpose === 'recover' ? 'Reset your SkillBridge password' : 'Verify your SkillBridge email'
  let status = 0
  try {
    status = await sendEmail(email,{
      subject,body:purpose==='login'?'Enter this code to finish signing in to SkillBridge.':purpose==='recover'?'Use this code to set a new password for your SkillBridge account.':'Enter this code in SkillBridge to confirm your email address.',
      code:result.code,
    })
  } catch { /* Delivery may still complete if the request timed out. */ }
  if (status >= 200 && status < 300) return 'accepted'
  if (status >= 400 && status < 500) {
    await emailMutation(() => run('DELETE FROM email_codes WHERE email=? AND purpose=? AND digest=?',email,purpose,result.digest!))
  }
  console.error('Brevo verification email deferred',status)
  return purpose!=='login'&&(status===0||status>=500)?'accepted':'unavailable'
}

// On success the caller consumes the code in the same transaction as the account change.
export function checkEmailCode(email: string,purpose: EmailPurpose,code: string) {
  const secret = emailSettings()?.codeSecret
  if (!secret || !/^\d{6}$/.test(code)) return undefined
  const saved = row('SELECT digest FROM email_codes WHERE email=? AND purpose=? AND expires>? AND attempts<5',email,purpose,Date.now())
  if (!saved) return undefined
  const digest = codeDigest(secret,email,purpose,code)
  if (timingSafeEqual(Buffer.from(saved.digest,'hex'),Buffer.from(digest,'hex'))) return digest
  run('UPDATE email_codes SET attempts=attempts+1 WHERE email=? AND purpose=? AND digest=?',email,purpose,saved.digest)
  return undefined
}

export function consumeEmailCode(email: string,purpose: EmailPurpose,digest: string) {
  return run('DELETE FROM email_codes WHERE email=? AND purpose=? AND digest=? AND expires>? AND attempts<5',
    email,purpose,digest,Date.now()).changes
}

export function queueAssessmentResultEmail(owner:string,details:{
  assessment:string; score:number; href:string; certificate?:string; review?:{feedback:string;appeal:boolean}; catchUp?:boolean; restored?:boolean
}){
  if(!emailSettings())return
  const passed=details.score>=PASSING_SCORE
  const subject=details.restored?'Your SkillBridge certificate is available again':details.review
    ? details.review.appeal?'Your SkillBridge assessment appeal has been reviewed':'Your SkillBridge assessment has been reviewed'
    : passed?'Congratulations, you passed your SkillBridge assessment!':'Your SkillBridge assessment result is ready'
  const body=[
    details.assessment,
    details.restored?'Your assessment score has been corrected to 99%, and your certificate is available to download.':null,
    `${details.review?'Reviewed score':'Score'}: ${details.score}%`,
    `Outcome: ${passed?'Passed':'Did not pass'} · Pass mark: ${PASSING_SCORE}%`,
    details.review?`Reviewer feedback\n${details.review.feedback}`:null,
    passed&&details.certificate?'Congratulations! Open your certificates to download a verified copy.':null,
    !passed?'Review your result and feedback, then start a new attempt when you’re ready.':null,
  ].filter(Boolean).join('\n\n')
  const now=Date.now()
  const content={body,links:details.certificate?[{
    label:details.certificate==='/credentials'?'Open certificates':'Preview certificate',href:details.certificate,
  }]:undefined}
  run('INSERT INTO email_outbox(id,owner,kind,subject,body,href,created,available) VALUES(?,?,?,?,?,?,?,?)',
    details.catchUp?'assessment-result:catchup:'+owner:details.restored?'assessment-result:restored:'+id():'assessment-result:'+id(),
    owner,'alert',subject,JSON.stringify(content),details.href,now,now)
}

export async function queueExistingAssessmentResults(){
  if(!emailSettings())return 0
  return emailMutation(()=>transaction(()=>{
    const key='assessment-result-catchup-complete'
    if(row('SELECT key FROM app_meta WHERE key=?',key))return 0
    const candidates=rows(`WITH ranked AS (
      SELECT a.id,a.owner,a.score,a.review,t.title,c.revoked AS revoked,CASE WHEN c.revoked IS NULL THEN c.id END AS certificate,
        CASE WHEN json_valid(a.feedback) THEN json_extract(a.feedback,'$[0].prompt') END AS feedback_prompt,
        CASE WHEN json_valid(a.feedback) THEN json_extract(a.feedback,'$[0].explanation') END AS feedback_text,
        ROW_NUMBER() OVER(PARTITION BY a.owner ORDER BY
          CASE WHEN c.id IS NOT NULL AND c.revoked IS NULL THEN 0 WHEN a.score>=? THEN 1 ELSE 2 END,
          COALESCE(a.finished,a.created) DESC,a.id) AS rank
      FROM attempts a JOIN templates t ON t.id=a.template
      LEFT JOIN credentials c ON c.attempt=a.id
      WHERE a.status='Complete' AND a.score IS NOT NULL
    )
    SELECT r.* FROM ranked r WHERE r.rank=1 AND NOT EXISTS(
      SELECT 1 FROM email_outbox o WHERE o.owner=r.owner AND o.href='/assessment/'||r.id AND o.id LIKE 'assessment-result:%'
    )`,PASSING_SCORE)
    for(const attempt of candidates){
      const score=Number(attempt.score)
      queueAssessmentResultEmail(attempt.owner,{
        assessment:attempt.title,score,href:'/assessment/'+attempt.id,catchUp:true,
        certificate:attempt.certificate?'/credentials/'+attempt.certificate:score>=PASSING_SCORE&&!attempt.revoked?'/credentials':undefined,
        review:attempt.feedback_prompt==='Reviewer feedback'&&typeof attempt.feedback_text==='string'
          ? {feedback:attempt.feedback_text,appeal:attempt.review?.startsWith('Resolved: ')??false}:undefined,
      })
    }
    run('INSERT INTO app_meta(key,value) VALUES(?,?)',key,String(Date.now()))
    return candidates.length
  }))
}

const eligible = `(o.id LIKE 'assessment-result:%' OR (o.id LIKE 'job-digest:%' AND o.created>? AND NOT EXISTS(
 SELECT 1 FROM job_digest_opt_out d WHERE d.owner=o.owner
 )) OR (o.id LIKE 'weekly:%' AND NOT EXISTS(
 SELECT 1 FROM weekly_email_opt_out w WHERE w.owner=o.owner
 )) OR (p.verified=1 AND (o.kind='security' OR (o.kind='alert' AND p.alerts=1 AND o.id NOT LIKE 'job-digest:%') OR
 (o.kind='reminder' AND p.reminders=1 AND EXISTS(SELECT 1 FROM milestones m JOIN contracts c ON c.id=m.contract
 WHERE m.id=o.milestone AND m.status='Pending' AND c.status='Active' AND m.due>=?)))))`
const lagosDate = (now=new Date()) => new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos',year:'numeric',month:'2-digit',day:'2-digit'}).format(now)

export async function queueFridayReminder(now=new Date()){
 const today=lagosDate(now)
 if(!emailSettings()||new Date(today+'T12:00:00Z').getUTCDay()!==5)return 0
 return emailMutation(()=>Number(run(`INSERT OR IGNORE INTO email_outbox(id,owner,kind,subject,body,href,created,available)
   SELECT 'weekly:'||?||':'||u.id,u.id,'reminder','Your Friday SkillBridge check-in',
   'Set aside a few minutes to browse new jobs and short gigs, update your profile, or take the next step on an assessment.','/dashboard',?,?
   FROM users u WHERE NOT EXISTS(SELECT 1 FROM weekly_email_opt_out w WHERE w.owner=u.id)`,
   today,now.getTime(),now.getTime()).changes))
}

export async function queueDailyJobsDigest(now=new Date()){
  if (!emailSettings()) return 0
  const today = lagosDate(now)
  const until = now.getTime()
  return emailMutation(()=>transaction(()=>{
    const key = 'job-digest-last-run'
    const last = Number(row('SELECT value FROM app_meta WHERE key=?',key)?.value||0)
    if(last && lagosDate(new Date(last))===today)return 0
    const since = last || until-oneDay
    const availableJobs = `active=1 AND (expires IS NULL OR expires>?) AND created>? AND created<=?
      AND ((source IS NOT NULL AND source<>? AND url IS NOT NULL)
        OR company IN (SELECT id FROM companies WHERE status='Verified'))`
    const parameters = [until,since,until,gigSource]
    const jobs = rows(`SELECT id,title,organization,location,work,kind FROM jobs WHERE ${availableJobs}
      ORDER BY created DESC,id LIMIT 10`,...parameters)
    const total = Number(row(`SELECT COUNT(*) AS total FROM jobs WHERE ${availableJobs}`,...parameters)?.total||0)
    run('INSERT OR REPLACE INTO app_meta VALUES(?,?)',key,String(until))
    if (!total) return 0
    const content = {
      body: `${total} new ${total===1?'job is':'jobs are'} available on SkillBridge.`,
      listings: jobs.map(job=>({
        title:job.title, details:[job.organization,job.location,job.work,job.kind].filter(Boolean).join(' · '),
        href:'/jobs?id='+encodeURIComponent(job.id),
      })),
    }
    return Number(run(`INSERT OR IGNORE INTO email_outbox(id,owner,kind,subject,body,href,created,available)
      SELECT 'job-digest:'||?||':'||u.id,u.id,'alert',?,?,'/jobs?view=all&posted=1',?,?
      FROM users u WHERE NOT EXISTS (SELECT 1 FROM job_digest_opt_out d WHERE d.owner=u.id)`,
      today,'New jobs on SkillBridge',JSON.stringify(content),until,until).changes)
  }))
}

export async function queueMilestoneReminders() {
  if (!emailSettings()) return
  await emailMutation(() => transaction(() => {
    const today = lagosDate()
    const tomorrow = new Date(Date.parse(today+'T12:00:00Z')+oneDay).toISOString().slice(0,10)
    const now = Date.now()
    run(`INSERT OR IGNORE INTO email_outbox(id,owner,kind,subject,body,href,created,available,milestone)
      SELECT 'milestone:'||m.id,c.freelancer,'reminder','SkillBridge milestone reminder',
        '“'||m.title||'” is due on '||m.due||' (Lagos time).','/contracts',?,?,m.id
      FROM milestones m JOIN contracts c ON c.id=m.contract JOIN email_preferences p ON p.owner=c.freelancer
      WHERE c.status='Active' AND m.status='Pending' AND m.due BETWEEN ? AND ? AND p.verified=1 AND p.reminders=1`,
      now,now,today,tomorrow)
    run('DELETE FROM email_codes WHERE expires<=?',now)
    run('DELETE FROM email_outbox WHERE created<?',now-30*oneDay)
    run("DELETE FROM app_meta WHERE key LIKE 'brevo-notice-budget:%' AND key<?",'brevo-notice-budget:'+new Date(now-2*oneDay).toISOString().slice(0,10))
  }))
}

export async function deliverQueuedEmails(batchSize=8) {
  if (!emailSettings()) return
  await ready(true)
  const now = Date.now()
  if (!row("SELECT id FROM email_outbox WHERE status='pending' AND available<=? LIMIT 1",now)) return
  const batch = await emailMutation(() => transaction(() => {
    const today = lagosDate()
    const budgetKey = 'brevo-notice-budget:'+new Date(now).toISOString().slice(0,10)
    const sent = Number(row('SELECT value FROM app_meta WHERE key=?',budgetKey)?.value??0)
    const remaining = Math.min(batchSize,170-sent)
    if (remaining<=0) return []
    const messages = rows(`SELECT o.*,u.email FROM email_outbox o JOIN users u ON u.id=o.owner
      LEFT JOIN email_preferences p ON p.owner=o.owner
      WHERE o.status='pending' AND o.available<=? AND (o.created>? OR o.id LIKE 'assessment-result:catchup:%') AND ${eligible}
      ORDER BY CASE WHEN o.kind='security' THEN 0 WHEN o.id LIKE 'assessment-result:%' THEN 1
      WHEN o.kind='reminder' THEN 2 ELSE 3 END,o.created LIMIT ?`,
      now,now-7*oneDay,now-oneDay,today,remaining)
    for (const message of messages) run("UPDATE email_outbox SET status='sending',attempts=attempts+1 WHERE id=?",message.id)
    if (messages.length) run('INSERT OR REPLACE INTO app_meta VALUES(?,?)',budgetKey,String(sent+messages.length))
    return messages
  }))
  if (!batch.length) return
  const results = await Promise.all(batch.map(async message => {
    let status = 0
    try {
      const isDigest=message.id.startsWith('job-digest:')
      const isAssessment=message.id.startsWith('assessment-result:')
      const content=isDigest||isAssessment?JSON.parse(message.body):{body:message.body}
      status = await sendEmail(message.email,{
        subject:message.subject,...content,href:message.href,
        action:isDigest?'Browse all jobs':isAssessment?'View assessment result':undefined,preferences:!isAssessment,
      })
    } catch { /* An ambiguous response must not cause a duplicate email. */ }
    if (status<200 || status>=300) console.error('Brevo queued email deferred',status)
    const state = status>=200 && status<300?'sent':status===429 && Number(message.attempts)<3?'pending':'failed'
    return {id:message.id,state}
  }))
  await emailMutation(() => transaction(() => {
    for (const result of results) run("UPDATE email_outbox SET status=?,available=? WHERE id=? AND status='sending'",
      result.state,Date.now()+15*60_000,result.id)
  }))
}
