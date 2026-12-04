import { mkdirSync,writeFileSync } from 'node:fs'
import { row, rows, run, transaction, id } from '../lib/db'
const sources=[
  {board:'wikimedia',name:'Wikimedia Foundation',industry:'Nonprofit technology'},
  {board:'gitlab',name:'GitLab',industry:'Software'},
  {board:'cloudflare',name:'Cloudflare',industry:'Cloud infrastructure'},
]
function plain(value:string){
  return value.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/<[^>]*>/g,' ').replace(/&(?:nbsp|amp|quot|#39|#x27|rsquo|ndash|mdash);/g,' ').replace(/\s+/g,' ').trim()
}
export async function sync(){
  for(const source of sources){
    const endpoint='https://boards-api.greenhouse.io/v1/boards/'+source.board+'/jobs?content=true'
    try{
      const result=await fetch(endpoint,{signal:AbortSignal.timeout(20000)})
      if(!result.ok)throw new Error('HTTP '+result.status)
      const data=await result.json()
      if(!Array.isArray(data.jobs)||data.jobs.length>1500)throw new Error('Unexpected board response')
      const now=Date.now()
      const active=new Set<string>()
      transaction(()=>{
        for(const item of data.jobs){
          if(!Number.isSafeInteger(item.id)||typeof item.title!=='string'||typeof item.absolute_url!=='string'||typeof item.updated_at!=='string')continue
          const apply=new URL(item.absolute_url)
          if(apply.protocol!=='https:'||!['boards.greenhouse.io','job-boards.greenhouse.io'].includes(apply.hostname)||!apply.pathname.startsWith('/'+source.board+'/jobs/'))continue
          const location=typeof item.location?.name==='string'?item.location.name:'See original listing'
          const key=source.board+'-'+item.id
          active.add(key)
          const details=plain(String(item.content||'')).slice(0,1800)||'Read the complete role description on the official employer listing.'
          const work=/hybrid/i.test(location)?'Hybrid':/remote/i.test(location)?'Remote':'See source'
          const kind=/contract/i.test(item.title)?'Contract':/internship/i.test(item.title)?'Internship':'See source'
          const level=/senior|staff|principal/i.test(item.title)?'Senior':/junior|intern/i.test(item.title)?'Entry level':'See source'
          const skills=['JavaScript','TypeScript','React','Python','SQL','Data Analysis','Product Management','Engineering','Design','Cybersecurity'].filter(skill=>(item.title+' '+details).toLowerCase().includes(skill.toLowerCase())).join(', ')
          if(row('SELECT job FROM job_moderation WHERE job=?',key))continue
          const existing=row('SELECT active FROM jobs WHERE id=?',key)
          run(`INSERT INTO jobs(id,organization,title,detail,location,work,kind,level,skills,industry,source,url,checked,created)
            VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,detail=excluded.detail,
            location=excluded.location,work=excluded.work,kind=excluded.kind,level=excluded.level,skills=excluded.skills,url=excluded.url,checked=excluded.checked,active=1`,
          key,source.name,item.title,details,location,work,kind,level,skills,source.industry,endpoint,apply.href,now,Date.parse(item.first_published)||Date.parse(item.updated_at)||now)
          if(!existing?.active)run('INSERT INTO verification_logs VALUES(?,?,?,?)',id(),key,'Present on employer board',now)
        }
        const existing=run('UPDATE jobs SET active=0 WHERE source=? AND checked<? AND active=1',endpoint,now)
        if(existing.changes)console.log(source.name,existing.changes,'removed listings marked inactive')
      })
      console.log(source.name,active.size,'active listings')
    }catch(error){console.error(source.name,error instanceof Error?error.message:'Sync failed')}
  }
}
sync().then(()=>{
  if(!process.argv.includes('--snapshot'))return
  const listings=rows('SELECT id,organization,title,location,work,kind,level,skills,industry,source,url,checked,created FROM jobs WHERE active=1 AND source IS NOT NULL AND company IS NULL ORDER BY created DESC,id')
  if(!listings.length)throw new Error('No official listings to snapshot')
  mkdirSync('content',{recursive:true})
  writeFileSync('content/official-jobs.json',JSON.stringify(listings.map(job=>({...job,detail:'Read the complete role description and eligibility requirements on the official employer listing.'})),null,2)+'\n')
})
