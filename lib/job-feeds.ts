import { after } from 'next/server'
import { careers } from './careers'
import { id,ready,row,run,transaction,withMutation } from './db'
import { blobDatabase } from './hosting'
import { gigKinds,gigSource } from './gigs'

const sources=[
 ['moniepoint','Moniepoint','Financial services'],
 ['oneacrefund','One Acre Fund','Agriculture and nonprofit','oneacrefund.org'],
 ['givedirectly','GiveDirectly','Humanitarian services'],
 ['givewell','GiveWell','Nonprofit research'],
 ['khanacademy','Khan Academy','Education'],
 ['oscar','Oscar Health','Healthcare and insurance','oscarhealth.com'],
 ['modernhealth','Modern Health','Health and wellbeing'],
 ['sweetgreen','Sweetgreen','Food service','careers.sweetgreen.com'],
 ['airbnb','Airbnb','Travel and hospitality','careers.airbnb.com'],
 ['doordashusa','DoorDash','Logistics and delivery'],
 ['wikimedia','Wikimedia Foundation','Nonprofit technology'],
 ['gitlab','GitLab','Software'],
 ['cloudflare','Cloudflare','Cloud infrastructure'],
 ['alxafrica','ALX Africa','Education and professional training'],
 ['canonical','Canonical','Software','canonical.com'],
 ['stripe','Stripe','Financial services','stripe.com'],
 ['flexport','Flexport','Logistics and supply chain'],
 ['duolingo','Duolingo','Education','careers.duolingo.com'],
 ['datadog','Datadog','Cloud infrastructure','careers.datadoghq.com'],
] as const
const boardDomains=['boards.greenhouse.io','job-boards.greenhouse.io','job-boards.eu.greenhouse.io','boards.eu.greenhouse.io']
const interval=5*60*1000
type Posting={id:number;title:string;absolute_url:string;updated_at:string;first_published?:string;location?:{name?:string};content?:string}
function plain(value:string){
 return value.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|amp|quot|#39|#x27|rsquo|ndash|mdash);/g,' ').replace(/\s+/g,' ').trim()
}
function link(item:Posting,board:string,employerDomain?:string){
 try{
  const url=new URL(item.absolute_url)
  if(url.protocol!=='https:'||url.username||url.password)return null
  if(boardDomains.includes(url.hostname)&&url.pathname.startsWith('/'+board+'/jobs/'))return url.href
  if(url.hostname===employerDomain&&url.searchParams.get('gh_jid')===String(item.id))return url.href
 }catch{}
 return null
}
async function collect(){
 return Promise.all(sources.map(async([board,organization,industry,employerDomain])=>{
  const endpoint='https://boards-api.greenhouse.io/v1/boards/'+board+'/jobs?content=true'
  try{
   const result=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(15000)})
   if(!result.ok)throw new Error('HTTP '+result.status)
   const data=await result.json()
   if(!Array.isArray(data.jobs)||data.jobs.length>1500)throw new Error('Unexpected employer response')
   const postings=(data.jobs as Posting[]).flatMap(item=>{
    if(!Number.isSafeInteger(item.id)||typeof item.title!=='string'||typeof item.absolute_url!=='string'||typeof item.updated_at!=='string')return []
    const url=link(item,board,employerDomain)
    if(!url)return []
    const title=item.title.trim().slice(0,250)
    if(!title)return []
    const location=typeof item.location?.name==='string'?item.location.name.slice(0,300):'See official listing'
    const details=plain(String(item.content||'')).slice(0,850)
    const work=/hybrid/i.test(location)?'Hybrid':/remote/i.test(location+' '+title)?'Remote':'See source'
    const kind=/\bfreelanc(e|er)\b|\bindependent contractor\b/i.test(title)?'Freelance':/\bcontract\b|\bcontractor\b|\b1099\b/i.test(title)?'Contract':/\bintern(ship)?\b/i.test(title)?'Internship':/\bpart.time\b/i.test(title)?'Part-time':'See source'
    const level=/\bsenior\b|\bstaff\b|\bprincipal\b/i.test(title)?'Senior':/\bjunior\b|\bintern\b/i.test(title)?'Entry level':'See source'
    const keywords=[...new Set([...careers.flatMap(c=>c.keywords),'react','python','excel','sql','project management','java','nursing','account reconciliation','negotiation','customer success'])]
    const search=(title+' '+details).toLowerCase()
    const skills=keywords.filter(skill=>skill.length>2&&search.includes(skill)).join(', ').slice(0,400)
    return [{key:board+'-'+item.id,organization,title,details,location,work,kind,level,skills,industry,url,created:Date.parse(item.first_published||'')||Date.parse(item.updated_at)||Date.now()}]
   })
   if(data.jobs.length&&!postings.length)throw new Error('No validated application URLs')
   return {endpoint,postings,name:organization}
  }catch(error){
   console.error('Job source check failed:',organization,error instanceof Error?error.message:'Unknown')
   return null
  }
 }))
}
type GigPosting={
 id:number;status:string;title:string;type:string;seo_url:string;description?:string
 time_submitted:number;currency?:{code?:string;exchange_rate?:number}
 budget?:{minimum?:number;maximum?:number};jobs?:Array<{name?:string}>
 hourly_project_info?:{commitment?:{hours?:number}}
}

async function collectGigs(){
 try{
  const batches=await Promise.all([0,100,200].map(async offset=>{
   const response=await fetch(gigSource+'?limit=100&offset='+offset+'&job_details=true&full_description=true',{
    cache:'no-store',signal:AbortSignal.timeout(12000),
   })
   if(!response.ok)throw new Error('HTTP '+response.status)
   const payload=await response.json()
   const projects=payload.result?.projects
   if(payload.status!=='success'||!Array.isArray(projects)||projects.length>100)throw new Error('Unexpected gig response')
   return projects as GigPosting[]
  }))
  const projects=[...new Map(batches.flat().filter(Boolean).map(project=>[project.id,project])).values()]
  return projects.flatMap(project=>{
   if(!project||project.status!=='active'||!Number.isSafeInteger(project.id)||project.id<1||
    typeof project.title!=='string'||!project.title.trim()||!Number.isSafeInteger(project.time_submitted)||
    typeof project.seo_url!=='string'||!/^[a-z0-9-]+\/[a-z0-9-]+\/?$/i.test(project.seo_url))return []
   const currency=project.currency?.code
   const exchange=project.currency?.exchange_rate
   const min=project.budget?.minimum
   const max=project.budget?.maximum
   if(!currency||!/^[A-Z]{3}$/.test(currency)||typeof exchange!=='number'||!Number.isFinite(exchange)||exchange<=0||
    typeof min!=='number'||typeof max!=='number'||!Number.isFinite(min)||!Number.isFinite(max)||min<=0||max<min)return []
   const hourly=project.type==='hourly'
   const hours=project.hourly_project_info?.commitment?.hours
   if(hourly?(max*exchange>45||!hours||hours>20):(project.type!=='fixed'||max*exchange>250))return []
   const skills=Array.isArray(project.jobs)?project.jobs.flatMap(job=>typeof job?.name==='string'?[job.name]:[]):[]
   return [{
    key:'freelancer-'+project.id,title:project.title.trim().slice(0,250),
    details:plain(typeof project.description==='string'?project.description:'').slice(0,850),
    category:skills[0]?.slice(0,100)||'General',skills:skills.join(', ').slice(0,400),
    kind:gigKinds[hourly?1:0],min,max,currency,
    url:'https://www.freelancer.com/projects/'+project.seo_url.replace(/\/$/,''),
    created:project.time_submitted*1000,
   }]
  })
 }catch(error){
  console.error('Gig source check failed:',error instanceof Error?error.message:'Unknown')
  return null
 }
}

let inflight:Promise<number>|undefined
async function refresh(force:boolean){
 await ready()
 const last=Number(row('SELECT value FROM app_meta WHERE key=?','job_sync')?.value||0)
 if(!force&&Date.now()-last<interval)return 0
 const [boards,gigs]=await Promise.all([collect(),collectGigs()])
 if(!boards.some(Boolean)&&!gigs)throw new Error('Opportunity sources unavailable')
 return withMutation(async()=>{
  const last=Number(row('SELECT value FROM app_meta WHERE key=?','job_sync')?.value||0)
  if(!force&&Date.now()-last<interval)return 0
  let count=0
  transaction(()=>{
   for(const board of boards){
    if(!board)continue
    const {endpoint,postings}=board
    const now=Date.now()
    for(const job of postings){
     if(row('SELECT job FROM job_moderation WHERE job=?',job.key))continue
     const existing=row('SELECT active FROM jobs WHERE id=?',job.key)
     run(`INSERT INTO jobs(id,organization,title,detail,location,work,kind,level,skills,industry,source,url,checked,created)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,detail=excluded.detail,
      location=excluded.location,work=excluded.work,kind=excluded.kind,level=excluded.level,skills=excluded.skills,
      url=excluded.url,checked=excluded.checked,active=1`,job.key,job.organization,job.title,
     job.details||'Read the complete role description on the official employer listing.',job.location,job.work,
     job.kind,job.level,job.skills,job.industry,endpoint,job.url,now,job.created)
     if(!existing?.active)run('INSERT INTO verification_logs VALUES(?,?,?,?)',id(),job.key,'Present on official board',now)
     count++
    }
    const removed=Number(run('UPDATE jobs SET active=0 WHERE source=? AND checked<? AND active=1',endpoint,now).changes)
    if(removed)console.log(board.name,removed,'closed listings')
   }
   if(gigs){
    const now=Date.now()
    run('UPDATE jobs SET active=0 WHERE source=? AND active=1',gigSource)
    for(const gig of gigs){
     if(row('SELECT job FROM job_moderation WHERE job=?',gig.key))continue
     run(`INSERT INTO jobs(id,organization,title,detail,location,work,kind,level,skills,industry,source,url,min,max,currency,checked,expires,created)
      VALUES(?,'Freelancer.com',?,?,'See source','See source',?,'See source',?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(id) DO UPDATE SET title=excluded.title,detail=excluded.detail,kind=excluded.kind,skills=excluded.skills,
      industry=excluded.industry,url=excluded.url,min=excluded.min,max=excluded.max,currency=excluded.currency,
      checked=excluded.checked,expires=excluded.expires,active=1`,
      gig.key,gig.title,gig.details||'Read the requirements on Freelancer.com.',gig.kind,gig.skills,gig.category,
      gigSource,gig.url,gig.min,gig.max,gig.currency,now,now+30*60*1000,gig.created)
     count++
    }
   }
   run('INSERT OR REPLACE INTO app_meta VALUES(?,?)','job_sync',String(Date.now()))
  })
  return count
 })
}
export function syncJobs(force=false){
 if(!inflight)inflight=refresh(force).finally(()=>{inflight=undefined})
 return inflight
}
export function scheduleJobRefresh(){
 if(!blobDatabase)return
 const last=Number(row('SELECT value FROM app_meta WHERE key=?','job_sync')?.value||0)
 if(Date.now()-last<interval||inflight)return
 after(()=>syncJobs().catch(()=>console.error('Opportunity refresh deferred')))
}
