import { createHash,timingSafeEqual } from 'node:crypto'
import { emailSettings,sendEmail } from '@/lib/brevo'
import { emailMutation } from '@/lib/email-delivery'
import { digest,ready,row,rows,run,transaction } from '@/lib/db'
import { discardIdentityEvidence } from '@/lib/identity-files'
import { deleteResumeObject } from '@/lib/resume-storage'

export const maxDuration=60
const keep=['adamsabubakr74@gmail.com','adamsabubakrsiddique@gmail.com'] as const
const once='maintenance:2026-12-06-accounts'
const credential='9e68a172d04432d49fbfe8c14a3abd3434ec48efa0b882e4313c6ff80a4570ca'
type Queue={emails:string[];identity:string[];resumes:string[];deleted:number;kept:number;accepted:number}
function state(){
 return JSON.parse(row('SELECT value FROM app_meta WHERE key=?',once)?.value||'null') as Queue|null
}
function save(value:Queue){run('INSERT OR REPLACE INTO app_meta VALUES(?,?)',once,JSON.stringify(value))}
export async function POST(request:Request){
 const supplied=createHash('sha256').update(request.headers.get('authorization')?.replace(/^Bearer /,'')||'').digest()
 if(!timingSafeEqual(supplied,Buffer.from(credential,'hex')))return new Response(null,{status:404})
 if(process.env.VERCEL_ENV!=='production'||!emailSettings())return new Response(null,{status:503})
 const phase=new URL(request.url).searchParams.get('phase')
 await ready(true)
 if(phase==='plan')return Response.json({
  kept:Number(row('SELECT COUNT(*) AS n FROM users WHERE lower(email) IN (?,?)',...keep)?.n),
  affected:Number(row('SELECT COUNT(*) AS n FROM users WHERE lower(email) NOT IN (?,?)',...keep)?.n),
 })
 if(phase==='delete'){
  const result=await emailMutation(()=>transaction(()=>{
   const previous=state()
   if(previous)return {deleted:previous.deleted,kept:previous.kept}
   const kept=Number(row('SELECT COUNT(*) AS n FROM users WHERE lower(email) IN (?,?)',...keep)?.n)
   if(kept<1)throw new Error('Neither protected account exists')
   const affected=rows('SELECT id,email FROM users WHERE lower(email) NOT IN (?,?)',...keep)
   const condition="SELECT id FROM users WHERE lower(email) NOT IN (?,?)"
   const identity=rows(`SELECT e.location FROM identity_evidence e JOIN identity_checks c ON c.id=e.check_id
    WHERE c.owner IN (${condition}) AND e.location IS NOT NULL`,...keep).map(item=>item.location)
   const resumes=rows(`SELECT o.url FROM resume_objects o JOIN resumes r ON r.id=o.resume
    WHERE r.owner IN (${condition})`,...keep).map(item=>item.url)
   const contracts=`SELECT id FROM contracts WHERE client IN (${condition}) OR freelancer IN (${condition})`
   const payments=`SELECT id FROM transactions WHERE owner IN (${condition}) OR contract IN (${contracts})`
   run(`DELETE FROM plan_orders WHERE transaction_id IN (${payments})`,...keep,...keep,...keep)
   run(`DELETE FROM transactions WHERE id IN (${payments})`,...keep,...keep,...keep)
   run(`DELETE FROM contracts WHERE id IN (${contracts})`,...keep,...keep)
   run(`DELETE FROM subscriptions WHERE owner IN (${condition})`,...keep)
   run(`DELETE FROM job_moderation WHERE actor IN (${condition})`,...keep)
   run(`DELETE FROM jobs WHERE company IN (SELECT id FROM companies WHERE owner IN (${condition}))`,...keep)
   run(`DELETE FROM audit WHERE actor IN (${condition}) OR target IN (${condition})`,...keep,...keep)
   for(const item of affected){
    run('DELETE FROM email_codes WHERE email=?',item.email)
    run('DELETE FROM rate_limits WHERE key IN (?,?,?,?,?,?)','auth:'+digest(item.email),'email-code:'+digest(item.email),
     'security:'+item.id,'write:'+item.id,'quiz:'+item.id,'identity-status:'+item.id)
   }
   const deleted=Number(run('DELETE FROM users WHERE lower(email) NOT IN (?,?)',...keep).changes)
   save({emails:affected.map(item=>item.email),identity,resumes,deleted,kept,accepted:0})
   return {deleted,kept}
  }))
  return Response.json(result)
 }
 if(phase==='notify'){
  const incoming=state()
  if(!incoming)return new Response(null,{status:409})
  const batch=incoming.emails.slice(0,10)
  const accepted:string[]=[]
  for(const address of batch){
   try{
    const status=await sendEmail(address,{subject:'Your SkillBridge account has been closed',
     body:'Your previous SkillBridge account and its profile have been removed. You can create a new account using the same email address.',
     href:'/register',action:'Create a new account'})
    if(status>=200&&status<300)accepted.push(address)
   }catch{}
  }
  const identity=incoming.identity.slice(0,10)
  const resumes=incoming.resumes.slice(0,10)
  const removedIdentity=await Promise.allSettled(identity.map(location=>discardIdentityEvidence([location])))
  const removedResumes=await Promise.allSettled(resumes.map(location=>deleteResumeObject(location)))
  return Response.json(await emailMutation(()=>transaction(()=>{
   const latest=state()!
   latest.accepted+=latest.emails.filter(address=>accepted.includes(address)).length
   latest.emails=latest.emails.filter(address=>!accepted.includes(address))
   latest.identity=latest.identity.filter(location=>!identity.some((item,i)=>item===location&&removedIdentity[i].status==='fulfilled'))
   latest.resumes=latest.resumes.filter(location=>!resumes.some((item,i)=>item===location&&removedResumes[i].status==='fulfilled'))
   save(latest)
   return {accepted:latest.accepted,pending:latest.emails.length,pendingFiles:latest.identity.length+latest.resumes.length}
  })))
 }
 return new Response(null,{status:400})
}
