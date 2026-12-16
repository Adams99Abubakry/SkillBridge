import { gigSource } from '@/lib/gigs'
import Link from 'next/link'
import { ArrowRight, ClipboardList, BadgeCheck, BriefcaseBusiness, CheckCircle2, FolderOpen, Gauge, GraduationCap, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { AdminInvitation } from './admin-invitation'
import { PasswordField } from './password-field'
import { Logo } from './ui'
import { EmailCodeField } from './email-code-field'
import { emailSettings } from '@/lib/brevo'
import { ActionForm } from './forms'
import { Area, Card, date, Empty, Field, money, Select, Title } from './ui'
import { serverTime, row, rows, score,type RecordRow } from '@/lib/db'
import { catalogOnly } from '@/lib/hosting'
import { paystackEnabled } from '@/lib/paystack'
import { oauthProviders } from '@/lib/oauth'
import { assignedTemplates,careers,relevance,roleOptions } from '@/lib/careers'
import { skillGroups } from '@/lib/catalog'

export function AuthPage({mode,oauthFailed=false}:{mode:string;oauthFailed?:boolean}){
 const signup=mode==='register',recover=mode==='recover'
 const providers=process.env.PUBLIC_APP_URL?oauthProviders():[]
 const emailEnabled=Boolean(emailSettings())
 if(catalogOnly)return <section className="wrap public-content"><Title title="Explore the SkillBridge preview" description="Account registration and sign-in are unavailable in this catalog preview."/><div className="button-row"><Link className="btn primary" href="/assessments">Browse assessments <ArrowRight size={16}/></Link><Link className="btn outline" href="/jobs">Browse official jobs</Link></div></section>
 return <div className="auth-layout wrap">
  <aside className="auth-story">
   <Logo/>
   <div className="auth-story-copy"><h2>{signup?'Your skills deserve to be seen.':'Pick up where you left off.'}</h2>
   <p>{signup?'Show what you can do, build a verified profile, and find work that fits.':'Your profile, skills assessments, and applications are all in your workspace.'}</p></div>
   <div className="auth-trust"><ShieldCheck size={18}/> Skill credentials and identity verification</div>
  </aside>
  <section className="auth-panel">
   <Title title={signup?'Create your account':recover?'Reset your password':'Welcome back'}
    description={signup?'Start with your name and email.':recover?'Enter your account email address and choose a new password. We’ll email you a one-time code.':'Sign in to your SkillBridge workspace.'}/>
   {oauthFailed&&<p className="notice error" role="alert">Could not sign in with that provider. Try again or sign in with your password.</p>}
   {recover&&!emailEnabled?<p className="notice">Email password reset is temporarily unavailable.</p>:<ActionForm action={mode}
    button={signup?'Create account':recover?'Send reset code':'Log in'} emailVerification={emailEnabled?signup?'register':recover?'recover':'login':undefined} arrow>
    {!recover&&<AdminInvitation/>}
    {signup&&<label>Full name<input name="name" autoComplete="name" maxLength={80} required/></label>}
    <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required/></label>
    <PasswordField label={recover?'New password':'Password'} fresh={signup||recover}/>
    {(signup||recover)&&<small className="muted">Use 12 characters or more.</small>}
    {emailEnabled&&signup&&<EmailPreferencesFields/>}
   </ActionForm>}
   {!recover&&providers.length>0&&<div className="auth-providers button-row">{providers.map(provider=>
    <a key={provider.key} className="btn outline" href={'/api/oauth/'+provider.key}>Continue with {provider.name}</a>)}</div>}
   <div className="auth-links">{mode!=='login'&&<Link href="/login">Log in</Link>}{!signup&&<Link href="/register">Create an account</Link>}{mode==='login'&&<Link href="/recover">Forgot password?</Link>}</div>
  </section>
 </div>
}

export function Dashboard({user}:{user:RecordRow}){
 const count=(query:string)=>Number(row(query,user.id)?.n||0)
 const completion=Math.round(100*[user.name,user.headline,user.bio,user.location,user.skills,count('SELECT COUNT(*) n FROM portfolio WHERE owner=?')].filter(Boolean).length/6)
 const credentialCount=count('SELECT COUNT(*) n FROM credentials WHERE owner=? AND revoked IS NULL')
 const active=count("SELECT COUNT(*) n FROM attempts WHERE owner=? AND (status='Awaiting review' OR (status='In progress' AND template LIKE 'quiz-%'))")
 const applications=count('SELECT COUNT(*) n FROM applications WHERE owner=?')
 const result=score(user.id)
 const latest=rows('SELECT a.id,a.status,a.score,t.title FROM attempts a JOIN templates t ON t.id=a.template WHERE a.owner=? ORDER BY a.created DESC LIMIT 5',user.id)
 const opportunities=rows('SELECT id,title,organization,location,industry,skills,work,source FROM jobs WHERE active=1 AND (expires IS NULL OR expires>?) ORDER BY created DESC LIMIT 500',serverTime())
 .map(job=>({job,rank:relevance({title:job.title,industry:job.industry,skills:job.skills,work:job.work,location:job.location},
 {role:user.career_role,headline:user.headline,skills:user.skills,location:user.location,country:user.country,work:user.work})}))
 .sort((a,b)=>b.rank-a.rank).slice(0,3).map(item=>item.job)
 return <><Title eyebrow="YOUR WORKSPACE" title={'Welcome, '+user.name.split(' ')[0]+'.'} description="Build your proof of skill and find work that fits." action={<Link className="btn primary" href="/assessments">Explore assessments <ArrowRight size={17}/></Link>}/>
 <div className="workspace-banner"><div><span className="eyebrow"><Sparkles size={15}/> PROFESSIONAL IDENTITY</span><h2>Get your profile ready.</h2><p>Add your headline, bio, location, skills and a portfolio project.</p><Link className="btn primary" href="/workspace-profile">Edit your profile <ArrowRight size={17}/></Link></div><div className="progress-disc" style={{background:'conic-gradient(var(--green) '+completion+'%, var(--line) 0)'}}><strong>{completion}%</strong></div></div>
 <div className="stats-grid">{[[Gauge,'SkillBridge Score',result??'—','credentials'],[ShieldCheck,'Active credentials',credentialCount,'credentials'],[GraduationCap,'Pending assessments',active,'assessments'],[BriefcaseBusiness,'Applications',applications,'applications']].map(([Icon,title,value,href])=>{const Symbol=Icon as typeof Gauge;return <Link className="stat" href={'/'+href} key={String(title)}><span className="tile-icon"><Symbol size={19}/></span><strong>{String(value)}</strong><span>{String(title)}</span></Link>})}</div>
 <div className="columns"><Card title="Recent assessments">{latest.length?latest.map(item=><Link className="list-row" href={'/assessment/'+item.id} key={item.id}><strong>{item.title}</strong><span>{item.score===null?item.status:item.score+'%'}</span></Link>):<Empty title="No assessments yet"><Link className="text-link" href="/assessments">View assessments <ArrowRight size={16}/></Link></Empty>}</Card>
 <Card title={user.career_role?'Recommended jobs':'Latest opportunities'}>{opportunities.length?opportunities.map(item=><Link className="list-row" href={'/jobs?id='+item.id} key={item.id}><strong>{item.title}</strong><span>{item.source===gigSource?item.industry:item.organization}</span></Link>):<Empty title="No active job listings"/>}</Card></div>
 <div className="columns"><Card title="Portfolio projects" icon={FolderOpen} description={count('SELECT COUNT(*) n FROM portfolio WHERE owner=?')+' projects'}><Link className="text-link" href="/workspace-profile#portfolio">Manage portfolio <ArrowRight size={16}/></Link></Card><Card title="Career assistant" icon={Sparkles} description="Get guidance based on your profile and assessment history."><Link className="text-link" href="/career">Get career guidance <ArrowRight size={16}/></Link></Card></div></>
}

export function ProfileEditor({user}:{user:RecordRow}){
 const portfolio=rows('SELECT * FROM portfolio WHERE owner=?',user.id)
 const resumes=rows('SELECT id,name,created FROM resumes WHERE owner=? ORDER BY created DESC',user.id)
 return <><Title eyebrow="PROFESSIONAL IDENTITY" title="My profile" description="Set up your profile, choose what to publish and add evidence of your work." action={user.public?<Link className="btn outline" href={'/profile/'+user.slug}>View public profile <ArrowRight size={16}/></Link>:undefined}/>
 <div className="columns"><Card title="Profile details" icon={UserRound}><ActionForm action="profile" button="Save profile"><div className="form-grid">
 <Field label="Full name" name="name" value={user.name} required/><Field label="Public URL username" name="slug" value={user.slug} required/><Select name="career_role" label="Target role or career field" value={user.career_role} options={[['','Choose your target field'],...roleOptions]} required/><Field label="Professional headline" name="headline" value={user.headline}/><Field label="City or state" name="location" value={user.location} placeholder="Lagos"/><Field label="Country" name="country" value={user.country} required/><Field label="Industry" name="industry" value={user.industry}/><Select label="Work arrangement" name="work" value={user.work} options={['Remote','Hybrid','Onsite']}/><Select label="Career level" name="level" value={user.level} options={['Entry level','Intermediate','Senior','Lead']}/><Field label="Years of experience" name="years" type="number" min={0} max={80} value={user.years} required/><Select label="Availability" name="availability" value={user.availability} options={['Open to work','Available for freelance','Unavailable']}/><Field label="Employment status or preference" name="employment" value={user.employment}/><Field label="Professional interests" name="interests" value={user.interests}/><Field label="Contact or social link" name="contact" type="url" value={user.contact}/><Field label="Profile picture URL" name="avatar" type="url" value={user.avatar}/></div>
 <Area label="Bio" name="bio" value={user.bio}/><Field label="Skills (comma-separated)" name="skills" value={user.skills} placeholder="JavaScript, SQL, Project Management"/><details><summary>Browse skill categories</summary><div className="skill-list">{Object.entries(skillGroups).map(([group,skills])=><p key={group}><strong>{group}</strong><br/>{skills.join(' · ')}</p>)}</div></details>
 <label className="checkbox"><input type="checkbox" name="public" defaultChecked={Boolean(user.public)}/> Publish my profile and make its professional details discoverable.</label></ActionForm></Card>
 <div className="stack"><Card title="Resumes" description="Private files. Recruiters can access a resume you attach to their job application.">
 {resumes.map(item=><div className="list-row" key={item.id}><a href={'/api/resume/'+item.id}>{item.name}</a><Remove id={item.id} table="resumes"/></div>)}
 {resumes.filter(item=>item.name.toLowerCase().endsWith('.pdf')).map(item=><details key={item.id}><summary>Review extracted information · {item.name}</summary><p>Review suggestions before adding them to your profile.</p><ActionForm action="resume-review" id={item.id} button="Extract resume information" kind="outline small"/></details>)}
 <ActionForm action="resume" button="Upload resume" reset><label>PDF, DOC, or DOCX · up to 5 MB<input type="file" name="file" required accept=".pdf,.doc,.docx"/></label></ActionForm></Card>
 <div id="portfolio"><Card title="Portfolio projects"><ActionForm action="portfolio" button="Add project" reset><Field label="Project name" name="title" required/><Area label="Description" name="detail" required/><Field label="Skills or technologies" name="skills"/><div className="form-grid"><Field label="Your role" name="role"/><Field label="Completed on" name="completed" type="date"/><Field label="Live project URL" name="url" type="url"/><Field label="Repository URL" name="repo" type="url"/></div><Field label="Project image URL" name="image" type="url"/></ActionForm>
 {portfolio.map(item=><div className="list-row" key={item.id}><strong>{item.title}</strong><Remove id={item.id} table="portfolio"/></div>)}</Card></div></div></div>
 <div className="columns">{(['education','experience'] as const).map(table=><Card key={table} title={table==='education'?'Education':'Work experience'}>
 {rows('SELECT * FROM '+table+' WHERE owner=?',user.id).map(item=><div className="list-row" key={item.id}><div><strong>{item.title}</strong><p className="muted">{item.org} · {item.dates}</p></div><Remove id={item.id} table={table}/></div>)}
 <ActionForm action={table} button="Add entry" reset><Field label={table==='education'?'Qualification or course':'Job title'} name="title" required/><Field label={table==='education'?'Institution':'Company'} name="org" required/><Field label="Dates" name="dates" placeholder="2022 – 2025"/><Area label={table==='education'?'Certificates and details':'Responsibilities and achievements'} name="detail"/></ActionForm></Card>)}</div></>
}
function Remove({id,table}:{id:string;table:string}){return <ActionForm action="remove-profile-item" id={id} button="Remove" kind="outline small" inline><input type="hidden" name="table" value={table}/></ActionForm>}

export function Assessments({user}:{user?:RecordRow}){
 const match=careers.find(career=>career.id===user?.career_role)
 const assigned=assignedTemplates(user?.career_role||'')
 const template=assigned[0]?row('SELECT id,skill,level,title,detail FROM templates WHERE id=?',assigned[0]):undefined
 const history=user?rows("SELECT a.id,a.template,a.status,a.score,t.title FROM attempts a JOIN templates t ON t.id=a.template WHERE a.owner=? AND (a.status<>'In progress' OR a.template LIKE 'quiz-%') ORDER BY a.created DESC LIMIT 30",user.id):[]
 const ongoing=history.find(item=>item.template===template?.id&&item.status==='In progress')
 return <><Title eyebrow="DEMONSTRATE YOUR SKILLS" title="Skills assessments" description={match?'Your assessment for '+match.label+'.':'Choose a target role to get an assessment tailored to your work.'} action={<Link href="/workspace-profile" className="btn outline">{match?'Change target role':'Set target role'}</Link>}/>
 {template?<Card icon={ClipboardList} title={template.title} description={template.detail}>
  <div className="tags"><span>Multiple choice</span><span>Instant grade</span>{template.id==='quiz-software'&&<span>JavaScript exercise</span>}</div>
  {ongoing?<Link className="btn primary" href={'/assessment/'+ongoing.id}>Resume assessment <ArrowRight size={16}/></Link>:<ActionForm action="start-assessment" id={template.id} button="View instructions" arrow/>}
 </Card>:<Card><Empty title="Tell us what you want to do"><Link className="text-link" href="/workspace-profile">Update your profile <ArrowRight size={16}/></Link></Empty></Card>}
 <Card title="Assessment history">{history.length?history.map(item=><Link className="list-row" key={item.id} href={'/assessment/'+item.id}><strong>{item.title}</strong><span>{item.status}{item.score!==null?' · '+item.score+'%':''}</span></Link>):<Empty title="No attempts yet"/>}</Card></>
}
export function Credentials({user}:{user:RecordRow}){
 const credentials=rows('SELECT * FROM credentials WHERE owner=? ORDER BY issued DESC',user.id)
 const result=score(user.id)
 return <><Title title="Credentials" description="Share earned credentials and verify them by link or QR code." action={<Link href="/verify" className="btn outline">Verify a credential</Link>}/><Card icon={Gauge} title={'SkillBridge Score · '+(result??'Not yet available')} description="The score averages your most recent valid credential per skill. Credentials issued in the past year have weight 1. Older credentials have weight 0.75."/>
 {credentials.length?<div className="catalog-grid">{credentials.map(item=><Card title={item.skill} key={item.id} icon={BadgeCheck}><p>{item.level} · {item.score}% · {date(item.issued)}</p><Link className="text-link" href={'/verify/'+item.id}>{item.revoked?'View revoked credential':'View credential'} <ArrowRight size={16}/></Link></Card>)}</div>:<Card><Empty title="You haven’t earned any credentials yet"><Link href="/assessments" className="text-link">Find an assessment <ArrowRight size={16}/></Link></Empty></Card>}</>
}
export function Security({user}:{user:RecordRow}){
 const sessions=rows('SELECT token,created,device FROM sessions WHERE user_id=? AND expiry>? ORDER BY created DESC',user.id,serverTime())
 const events=rows('SELECT action,created FROM audit WHERE actor=? AND action IN (?,?,?,?,?,?) ORDER BY created DESC LIMIT 15',user.id,'Successful sign-in','Registration','Password reset by email','Password changed','Email confirmed','Session revoked')
 return <><Title title="Account security" description="Manage your password and active sessions."/>
 <Card title="Change password"><ActionForm action="password" button="Update password" reset><PasswordField name="current" label="Current password"/><PasswordField label="New password" fresh/></ActionForm>
 <Link className="text-link" href="/notifications">Verify your email for password reset</Link></Card>
 <Card title="Active sessions">{sessions.map(item=><div className="list-row" key={item.token}><div><strong>{item.token===user.session?'This device':item.device}</strong><p className="muted">{date(item.created)}</p></div>{item.token!==user.session&&<ActionForm action="revoke-session" inline id={item.token} button="Sign out" kind="outline small"/>}</div>)}<ActionForm action="logout-all" button="Sign out of all devices" kind="outline"/></Card>
 <Card title="Close your account"><details><summary>Delete my account</summary><p>This permanently removes your profile, authentication data and assessment history. Company, contract or payment records may require a support review.</p><ActionForm action="close-account" button="Permanently delete account" kind="danger"><Field name="current" label="Current password" type="password" required/><Field name="confirmation" label="Type DELETE to confirm" required/></ActionForm></details></Card>
 <Card title="Recent security events">{events.map((event,index)=><div className="list-row" key={index}><span>{event.action}</span><span>{date(event.created)}</span></div>)}</Card></>
}
function EmailPreferencesFields({preferences}:{preferences?:RecordRow}){
 return <>
  <label className="checkbox"><input name="alerts" type="checkbox" defaultChecked={Boolean(preferences?.alerts)}/> Email me account activity and workspace alerts</label>
  <label className="checkbox"><input name="reminders" type="checkbox" defaultChecked={Boolean(preferences?.reminders)}/> Email me upcoming milestone reminders</label>
 </>
}
export function Notifications({user}:{user:RecordRow}){
 const list=rows('SELECT * FROM notifications WHERE owner=? ORDER BY created DESC LIMIT 60',user.id)
 const preferences=emailSettings()?row('SELECT * FROM email_preferences WHERE owner=?',user.id):undefined
 return <>
  <Title title="Notifications" description="Updates from your assessments, jobs, projects and messages." action={list.some(item=>!item.read)?<ActionForm action="read-notifications" button="Mark all as read" inline kind="outline"/>:undefined}/>
  {emailSettings()&&<Card title="Email preferences" description={preferences?.verified?'Choose optional email alerts and reminders. Important security notices still go to your verified address.':'Confirm your email to enable account recovery and choose which updates you receive.'}>
   <ActionForm action="email-preferences" button="Save email preferences">
    {!preferences?.verified&&<><p className="muted">{user.email}</p><EmailCodeField purpose="verify" address={user.email}/></>}
    <EmailPreferencesFields preferences={preferences}/>
   </ActionForm>
  </Card>}
  {emailSettings()&&<Card title="Friday reminder" description="A weekly email to check jobs, gigs, and assessments.">
   <ActionForm action="weekly-email" button="Save Friday reminder preference">
    <label className="checkbox"><input name="weekly" type="checkbox" defaultChecked={!row('SELECT owner FROM weekly_email_opt_out WHERE owner=?',user.id)}/> Email me on Fridays</label>
   </ActionForm>
  </Card>}
  {emailSettings()&&<Card title="Daily job digest" description="Get an email when new jobs are available.">
   <ActionForm action="job-digest-preference" button="Save daily digest preference">
    <label className="checkbox"><input name="digest" type="checkbox" defaultChecked={!row('SELECT owner FROM job_digest_opt_out WHERE owner=?',user.id)}/> Email me new jobs daily</label>
   </ActionForm>
  </Card>}
  <Card>{list.length?list.map(item=><Link href={item.href} key={item.id} className={'list-row '+(!item.read?'unread':'')}><strong>{item.body}</strong><span>{date(item.created)}</span></Link>):<Empty title="You’re all caught up"/>}</Card>
 </>
}
export function Career(){return <><Title title="Career assistant" description="Use your profile and assessment history to plan your next career move."/><Card title="Ask for guidance" icon={Sparkles}><ActionForm action="career" button="Get guidance" arrow><Area name="prompt" label="What would you like help with?" placeholder="What should I build for my next portfolio project?" required/></ActionForm></Card></>}
export function Plans({user}:{user:RecordRow}){
 const list=rows('SELECT * FROM plans ORDER BY price')
 const subscription=row("SELECT plan FROM subscriptions WHERE owner=? AND status='Active'",user.id)
 const payments=rows('SELECT * FROM transactions WHERE owner=? ORDER BY created DESC LIMIT 30',user.id)
 return <><Title title="Plans" description="Compare plans published by SkillBridge."/>
 <div className="catalog-grid">{list.map(plan=><Card key={plan.id} icon={CheckCircle2} title={plan.name} description={plan.detail}><p>{money(plan.price,plan.currency)} · {plan.assessment_limit} assessments</p>{subscription?.plan===plan.id?<span className="status">Active plan</span>:paystackEnabled()&&plan.currency==='NGN'&&Number(plan.price)>0?<ActionForm action="plan-checkout" id={plan.id} button="Pay with Paystack"/>:null}</Card>)}</div>
 {!list.length&&<Card><Empty title="No paid plans are available"/></Card>}
 {payments.length>0&&<Card title="Transaction history">{payments.map(item=><div className="list-row" key={item.id}><div><strong>{money(Number(item.amount)/100,item.currency)}</strong><p className="muted">{item.status} · {date(item.created)}</p></div>{item.status==='Pending'&&<ActionForm action="verify-payment" id={item.id} kind="outline small" inline button="Check payment"/>}</div>)}</Card>}</>
}
