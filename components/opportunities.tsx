import Link from 'next/link'
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, Building2, MapPin, Search, UsersRound } from 'lucide-react'
import { ActionForm, RefreshOnFocus } from './forms'
import { Area, Card, date, Empty, Field, money, Select, Title } from './ui'
import { serverTime, row, rows, score, type RecordRow } from '@/lib/db'
import { VerificationBadges } from './identity'
import { gigKinds,gigSource } from '@/lib/gigs'
import { hasPassedAssessment,PASSING_SCORE } from '@/lib/assessment'
import { careers,relevance,roleOptions } from "@/lib/careers"
export type Query=Record<string,string|string[]|undefined>
export const param=(query:Query,key:string)=>typeof query[key]==='string'?query[key].slice(0,150):''
const work=['Remote','Hybrid','Onsite']
const levels=['Entry level','Intermediate','Senior','Lead']
const kinds=['Full-time','Part-time','Contract','Internship','Freelance']
const currency=<Select label="Currency" name="currency" options={['NGN','USD','GHS','KES','ZAR','GBP','EUR']}/>
const publicJob='active=1 AND (expires IS NULL OR expires>?)'
export function Jobs({user,query}:{user?:RecordRow;query:Query}){
 const key=param(query,'id')
 if(key&&!user)return <><Title title="Create an account to view this job" description="Sign in or register to see the full job description and application requirements."/><div className="button-row"><Link className="btn primary" href="/register">Create an account</Link><Link className="btn outline" href="/login">Sign in</Link></div></>
 const selected=key?row('SELECT * FROM jobs WHERE id=? AND '+publicJob,key,serverTime()):undefined
 const externalGig=selected?.source===gigSource
 if(key)return <><Title eyebrow={externalGig?'EXTERNAL GIG':'JOB OPPORTUNITY'} title={selected?.title||'Listing unavailable'} description={externalGig?undefined:selected?.organization} action={<Link className="btn outline" href={externalGig?'/marketplace?gigs=1':'/jobs'}>{externalGig?'Back to gigs':'Back to jobs'}</Link>}/>
 {selected?<Card icon={BriefcaseBusiness}><JobMeta job={selected}/><p className="job-description">{externalGig?selected.detail.replace(/(?:https?:\/\/)?(?:www\.)?freelancer\.com(?:\/[^\s]*)?/gi,'the listing site'):selected.detail}</p>{selected.min!==null&&<p>{money(selected.min,selected.currency)} – {money(selected.max,selected.currency)}{selected.kind===gigKinds[1]?'/hr':''}</p>}
 {selected.expires&&!externalGig&&<p>Closes {date(selected.expires)}</p>}
 {selected.url&&<p className="muted">External listing · last checked {date(selected.checked)}. Confirm requirements on the original listing.</p>}
 {user?selected.url?hasPassedAssessment(user.id)?<a href={'/jobs/apply/'+encodeURIComponent(selected.id)} className="btn primary" target="_blank" rel="noopener noreferrer">{externalGig?'Apply on listing site':'Apply on employer site'} <ArrowUpRight size={17}/></a>:<ApplicationRequirement/>:<ApplicationForm job={selected} user={user}/>:<Link href="/login" className="btn primary">Sign in to apply</Link>}
 {user&&<div className="spaced"><SaveJob job={selected.id} user={user.id}/></div>}</Card>:<Card><Empty title="This listing is closed or unavailable"/></Card>}</>
 const saved=param(query,'saved')==='1'&&user
 const target=param(query,'role')
 const matching=Boolean(user?.career_role)&&param(query,'view')!=='all'&&!saved
 const q=param(query,'q')
 const filters:[string,string][]=[['location','location'],['skill','skills'],['industry','industry'],['work','work'],['kind','kind'],['level','level']]
 const where=[publicJob]
 const args:(string|number)[]=[serverTime()]
 if(!saved){where.push('(source IS NULL OR source<>?)');args.push(gigSource)}
 if(saved){where.push('id IN (SELECT job FROM saved_jobs WHERE owner=?)');args.push(user.id)}
 if(q){where.push('(title LIKE ? OR organization LIKE ? OR skills LIKE ?)');args.push('%'+q+'%','%'+q+'%','%'+q+'%')}
 for(const [key,column] of filters){const value=param(query,key);if(value){where.push(column+' LIKE ?');args.push('%'+value+'%')}}
 const minimum=Number(param(query,'salary'))
 if(minimum>0){where.push('max>=? AND currency=?');args.push(minimum,param(query,'currency')||'NGN')}
 const days=Number(param(query,'posted'))
 if(days>0){where.push('created>=?');args.push(serverTime()-days*86400000)}
 const page=Math.max(1,Math.min(500,Math.trunc(Number(param(query,'page'))||1)))
 const ranked=target||matching?rows('SELECT * FROM jobs WHERE '+where.join(' AND ')+' ORDER BY created DESC,id LIMIT 6000',...args)
   .map(job=>{
    const listing={title:job.title,industry:job.industry,skills:job.skills,work:job.work,location:job.location}
    return {job,rank:relevance(listing,{role:user?.career_role,headline:user?.headline,skills:user?.skills,work:user?.work,location:user?.location,country:user?.country},target||undefined),inField:!target||relevance(listing,{},target)>0}
   })
   .filter(item=>item.inField)
   .sort((a,b)=>b.rank-a.rank):null
 const total=ranked?.length??Number(row('SELECT COUNT(*) n FROM jobs WHERE '+where.join(' AND '),...args)?.n||0)
 const list=ranked?ranked.slice((page-1)*12,page*12).map(item=>item.job):rows('SELECT * FROM jobs WHERE '+where.join(' AND ')+' ORDER BY created DESC,id LIMIT 12 OFFSET ?',...args,(page-1)*12)
 const pageHref=(value:number)=>'/jobs?'+new URLSearchParams({...Object.fromEntries(Object.entries(query).filter(([,value])=>typeof value==='string')) as Record<string,string>,page:String(value)})
 return <><RefreshOnFocus/><Title eyebrow="DISCOVER OPPORTUNITIES" title={saved?'Saved jobs':matching?'Jobs for you':'Find your next role'} description="Browse verified employer postings and listings sourced from official career boards." action={user&&<Link className="btn outline" href={saved?'/jobs':'/jobs?saved=1'}>{saved?'Browse all jobs':'Saved jobs'}</Link>}/>
 {user?.career_role&&<nav className="filter-pills" aria-label="Job views"><Link className={matching?'active':''} href="/jobs">For you</Link><Link className={!matching&&!saved?'active':''} href="/jobs?view=all">Browse all</Link><Link className={saved?'active':''} href="/jobs?saved=1">Saved</Link></nav>}
 {matching&&<p className="muted">Ordered by your role, skills and work preferences. Review each listing’s location requirements before applying.</p>}
 <Card><form className="action-form" method="get">{param(query,'view')==='all'&&<input type="hidden" name="view" value="all"/>}{saved&&<input type="hidden" name="saved" value="1"/>}<div className="search-line"><Field label="Search jobs" name="q" value={q} placeholder="Job title, skill or company"/><Field label="Location" name="location" value={param(query,'location')} placeholder="Nigeria or Remote"/><button className="btn primary"><Search size={17}/> Search</button></div>
 <details open={Boolean(target)||undefined}><summary>More filters</summary><div className="form-grid"><Select label="Career field" name="role" value={target} options={[['','All fields'],...roleOptions]}/><Field label="Skill" name="skill" value={param(query,'skill')}/><Field label="Industry" name="industry" value={param(query,'industry')}/>
 <Select label="Work arrangement" name="work" value={param(query,'work')} options={[['','All'],...work]}/><Select label="Employment type" name="kind" value={param(query,'kind')} options={[['','All'],...kinds]}/><Select label="Experience" name="level" value={param(query,'level')} options={[['','All'],...levels]}/><Select label="Date posted" name="posted" value={param(query,'posted')} options={[[ '', 'Any time'],['7','Past 7 days'],['30','Past 30 days']]}/><Field label="Minimum listed pay" name="salary" type="number" min={0} value={param(query,'salary')}/><Select label="Pay currency" name="currency" value={param(query,'currency')||'NGN'} options={['NGN','USD','EUR','GBP','GHS','KES','ZAR']}/></div></details></form></Card>
 <p className="muted">{target&&<>{careers.find(career=>career.id===target)?.label} · </>}{total} {total===1?'listing':'listings'}</p>
 {list.length?<div className="catalog-grid">{list.map(job=><Card key={job.id} icon={BriefcaseBusiness}><p className="eyebrow">{job.source===gigSource?job.industry:job.organization}</p><h2>{job.title}</h2><JobMeta job={job}/><div className="button-row"><Link className="btn outline" href={'/jobs?id='+job.id}>View role <ArrowRight size={16}/></Link>{user&&<SaveJob job={job.id} user={user.id}/>}</div></Card>)}</div>:<Card><Empty title="No jobs match these filters"><Link href="/jobs" className="text-link">Clear filters <ArrowRight size={16}/></Link></Empty></Card>}
 {(page>1||page*12<total)&&<div className="button-row pagination">{page>1&&<Link className="btn outline" href={pageHref(page-1)}>Previous</Link>}<span>Page {page}</span>{page*12<total&&<Link className="btn outline" href={pageHref(page+1)}>Next <ArrowRight size={16}/></Link>}</div>}</>
}
function JobMeta({job}:{job:RecordRow}){return <div className="job-meta"><p><MapPin size={15}/> {job.location}</p><div className="tags"><span>{job.work}</span><span>{job.source===gigSource?'Listing checked':job.url?'Official source':'Verified employer'}</span>{job.kind!=='See source'&&<span>{job.kind}</span>}</div></div>}
function SaveJob({job,user}:{job:string;user:string}){const saved=row('SELECT 1 ok FROM saved_jobs WHERE owner=? AND job=?',user,job);return <ActionForm action="save-job" id={job} inline kind="outline small" button={saved?'Remove saved job':'Save'}/>}
export function ApplicationRequirement(){
 return <div className="notice"><p>Pass at least one assessment with a score of {PASSING_SCORE}% or higher to unlock applications.</p><Link className="text-link" href="/assessments">Go to assessments <ArrowRight size={16}/></Link></div>
}
function ApplicationForm({job,user}:{job:RecordRow;user:RecordRow}){
 if(row('SELECT id FROM applications WHERE owner=? AND job=?',user.id,job.id))return <Link href="/applications" className="btn outline">View application</Link>
 if(row('SELECT id FROM companies WHERE id=? AND owner=?',job.company,user.id))return <Link href="/employer" className="btn outline">Manage your job</Link>
 if(!hasPassedAssessment(user.id))return <ApplicationRequirement/>
 const resumes=rows('SELECT id,name FROM resumes WHERE owner=?',user.id)
 return <ActionForm action="apply" id={job.id} button="Submit application"><Select name="resume" label="Resume" options={[['','No attachment'],...resumes.map(item=>[item.id,item.name] as [string,string])]}/><Area name="cover" label="Cover letter (optional)"/></ActionForm>
}
export function Applications({user}:{user:RecordRow}){
 const list=rows('SELECT a.*,j.title,j.organization FROM applications a JOIN jobs j ON a.job=j.id WHERE a.owner=? ORDER BY a.created DESC',user.id)
 return <><Title title="Applications" description="Track applications you submitted through SkillBridge."/><Card>{list.length?list.map(item=><div className="list-row" key={item.id}><div><Link href={'/jobs?id='+item.job}><strong>{item.title}</strong></Link><p className="muted">{item.organization} · {date(item.created)}</p></div><span className="status">{item.status}</span></div>):<Empty title="No applications yet"><Link className="text-link" href="/jobs">Browse jobs <ArrowRight size={16}/></Link></Empty>}</Card></>
}
export function Employer({user,query}:{user?:RecordRow;query:Query}){
 if(!user)return <><Title eyebrow="FOR EMPLOYERS" title="Hire for demonstrated skills." description="Find professionals with verifiable credentials and work you can review." action={<Link className="btn primary" href="/register">Create an account <ArrowRight size={16}/></Link>}/><div className="catalog-grid"><Card icon={Building2} title="Post verified roles" description="Register your company and submit it for review before posting jobs."/><Card icon={UsersRound} title="Compare candidates" description="Use skills, credentials, portfolios and experience to shortlist talent."/><Card icon={BriefcaseBusiness} title="Manage applicants" description="Track applications, update hiring stages and reach out directly."/></div></>
 const company=row('SELECT * FROM companies WHERE owner=?',user.id)
 const verified=company?.status==='Verified'
 const jobs=company?rows('SELECT * FROM jobs WHERE company=? ORDER BY created DESC',company.id):[]
 const applications=verified?rows('SELECT a.*,j.title,p.name,p.slug,p.public FROM applications a JOIN jobs j ON a.job=j.id JOIN profiles p ON p.id=a.owner WHERE j.company=? ORDER BY a.created DESC',company.id):[]
 return <><Title eyebrow="HIRING WORKSPACE" title="Employer hub" description="Verify your company, post jobs and connect with candidates." action={verified&&<Link className="btn primary" href="/talent">Discover talent <ArrowRight size={16}/></Link>}/>
 <div className="columns"><Card icon={Building2} title={company?company.name:'Register your company'} description={company?'Verification status: '+company.status:'Submit your company details for administrative verification.'}><ActionForm action="company" button={company?'Save company':'Request verification'}><Field label="Company name" name="name" value={company?.name} required/><Field label="Official website" name="website" type="url" value={company?.website} required/><Field label="Location" name="location" value={company?.location} required/><Area label="Company description" name="detail" value={company?.detail} required/></ActionForm></Card>
 <Card title="Post a job">{verified?<ActionForm action="job" button="Publish job"><Field label="Job title" name="title" required/><Area label="Role description" name="detail" required/><div className="form-grid"><Field label="Location" name="location" required/><Field label="Industry" name="industry" required/><Select label="Work arrangement" name="work" options={work}/><Select label="Employment type" name="kind" options={kinds}/><Select label="Experience level" name="level" options={levels}/><Field label="Skills" name="skills" required/><Field label="Minimum pay" type="number" name="min" min={0} required/><Field label="Maximum pay" type="number" name="max" min={0} required/>{currency}<Field label="Closing date" name="expires" type="date" required/></div></ActionForm>:<Empty title="Company verification required"><p>Once approved, you can publish jobs and discover talent.</p></Empty>}</Card></div>
 <Card title="Company jobs">{jobs.length?jobs.map(job=><div className="list-row" key={job.id}><Link href={'/jobs?id='+job.id}>{job.title}</Link>{job.active?<ActionForm action="close-job" id={job.id} inline kind="outline small" button="Close listing"/>:<span className="status">Closed</span>}</div>):<Empty title="No company jobs yet"/>}</Card>
 <Card title="Hiring pipeline">{applications.length?applications.map(item=><div className="hiring-item" key={item.id}><div className="list-row"><div>{item.public?<Link href={'/profile/'+item.slug}><strong>{item.name}</strong></Link>:<strong>{item.name}</strong>}<p className="muted">{item.title} · {date(item.created)}</p></div><span className="status">{item.status}</span></div>{item.cover&&<p>{item.cover}</p>}<div className="button-row">{item.resume&&<a className="btn outline small" href={'/api/resume/'+item.resume}>Download resume</a>}<Link className="btn outline small" href={'/messages?with='+item.owner}>Message</Link></div><ActionForm action="application-status" id={item.id} inline kind="outline small" button="Update"><Select label="Hiring stage" name="status" options={['Submitted','Reviewing','Interview','Offer','Rejected']} value={item.status}/></ActionForm></div>):<Empty title="No applications to review"/>}</Card>
 {param(query,'show')==='talent'&&verified&&<Link href="/talent">Open talent discovery</Link>}</>
}
export function Talent({user,query}:{user:RecordRow;query:Query}){
 if(!row("SELECT id FROM companies WHERE owner=? AND status='Verified'",user.id))return <><Title title="Talent discovery"/><Card><Empty title="A verified company is required"><Link className="btn primary" href="/employer">Employer hub</Link></Empty></Card></>
 const skill=param(query,'skill'),location=param(query,'location'),level=param(query,'level'),work=param(query,'work'),available=param(query,'available'),assessment=param(query,'assessment')
 const shortlist=rows('SELECT candidate FROM shortlist WHERE owner=?',user.id).map(item=>item.candidate)
 const candidates=rows(`SELECT p.*,(SELECT COUNT(*) FROM portfolio f WHERE f.owner=p.id) AS evidence
  FROM profiles p WHERE p.public=1 AND p.id<>? AND (p.location LIKE ? OR p.country LIKE ?)
  AND p.level LIKE ? AND p.work LIKE ? AND p.availability LIKE ? ORDER BY p.name LIMIT 500`,user.id,'%'+location+'%','%'+location+'%','%'+level+'%','%'+work+'%','%'+available+'%')
 .map(candidate=>({candidate,value:score(candidate.id),credentials:rows('SELECT skill,level FROM credentials WHERE owner=? AND revoked IS NULL',candidate.id)}))
 .filter(({candidate,value,credentials})=>{
   if(param(query,'shortlist')==='1'&&!shortlist.includes(candidate.id))return false
   if(Number(param(query,'score'))>Number(value||0))return false
   if(Number(param(query,'years'))>Number(candidate.years))return false
   if(param(query,'evidence')==='1'&&!candidate.evidence)return false
   const verified=param(query,'verified')==='1'||assessment
   if(verified)return credentials.some(item=>item.skill.toLowerCase().includes(skill.toLowerCase())&&item.level.includes(assessment))
   return !skill||candidate.skills.toLowerCase().includes(skill.toLowerCase())||credentials.some(item=>item.skill.toLowerCase().includes(skill.toLowerCase()))
 }).slice(0,40)
 const comparison=param(query,'shortlist')==='1'
 return <><Title title={comparison?'Compare shortlisted candidates':'Talent discovery'} description="Search public profiles by skills, experience and verified evidence." action={<Link className="btn outline" href={comparison?'/talent':'/talent?shortlist=1'}>{comparison?'Discover talent':'Compare shortlist'}</Link>}/><Card><form className="action-form" method="get">
 {comparison&&<input type="hidden" name="shortlist" value="1"/>}<div className="form-grid"><Field label="Skill" name="skill" value={skill}/><Field label="Location" name="location" value={location}/><Field label="Minimum score" name="score" type="number" min={0} max={100} value={param(query,'score')}/><Field label="Minimum years" name="years" type="number" min={0} value={param(query,'years')}/><Select label="Career level" name="level" value={level} options={[['','All'],...levels]}/><Select label="Work preference" name="work" value={work} options={[['','All'],...['Remote','Hybrid','Onsite']]}/><Select label="Availability" name="available" value={available} options={[['','All'],'Open to work','Available for freelance','Unavailable']}/><Select label="Assessment level" name="assessment" value={assessment} options={[['','All'],'Foundation','Intermediate']}/></div>
 <label className="checkbox"><input type="checkbox" name="verified" value="1" defaultChecked={param(query,'verified')==='1'}/> Require a valid credential</label><label className="checkbox"><input type="checkbox" name="evidence" value="1" defaultChecked={param(query,'evidence')==='1'}/> Require a portfolio project</label><div><button className="btn primary"><Search size={16}/> Search talent</button></div></form></Card>
 {candidates.length?<div className="catalog-grid">{candidates.map(({candidate,value,credentials})=><Card title={candidate.name} description={candidate.headline} key={candidate.id}><div className="button-row"><VerificationBadges owner={candidate.id}/></div><p>{candidate.location||candidate.country} · {candidate.years} years · {candidate.work}</p><p>SkillBridge Score {value??'—'} · {candidate.evidence} portfolio projects</p><div className="tags">{[...new Set(credentials.map(item=>item.skill))].map(skill=><span key={skill}>{skill} ✓</span>)}</div><div className="button-row"><Link className="btn outline small" href={'/profile/'+candidate.slug}>View profile</Link><ActionForm action="shortlist" id={candidate.id} inline kind="outline small" button={shortlist.includes(candidate.id)?'Remove from shortlist':'Shortlist'}/></div></Card>)}</div>:<Card><Empty title="No candidates match these filters"/></Card>}</>
}
export {currency}
