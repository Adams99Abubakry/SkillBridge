import { AdminUsers } from './admin-users'
import { param,type Query } from './opportunities'
import { IdentityReviewQueue } from './identity'
import { ActionForm } from './forms'
import { Area, Card, date, Empty, Field, money, Select, Title } from './ui'
import { row, rows,type RecordRow } from '@/lib/db'
import Link from 'next/link'
export function Admin({user,query}:{user:RecordRow;query:Query}){
 if(user.role!=='admin')return <><Title title="Administration"/><Card><Empty title="Administrator access is required"/></Card></>
 const selected=param(query,'tab')
 const tab=selected==='users'||selected==='activity'?selected:'overview'
 const header=<><Title eyebrow="PLATFORM OPERATIONS" title="Administration" description="Review submissions, verify employers and manage platform records."/>
  <nav className="filter-pills" aria-label="Administration sections">
   {(['overview','users','activity'] as const).map(item=><Link key={item} href={'/admin?tab='+item}
    className={tab===item?'active':''} aria-current={tab===item?'page':undefined}>
    {item==='overview'?'Overview':item==='users'?'Registered users':'Audit log'}
   </Link>)}
  </nav>
 </>
 if(tab==='users')return <>{header}<AdminUsers operator={user} query={query}/></>
 if(tab==='activity'){
  const search=param(query,'q').trim()
  const term='%'+search.replace(/[\\%_]/g,character=>'\\'+character)+'%'
  const events=rows(`SELECT a.id,a.action,a.created,a.target,p.name,t.name AS target_name FROM audit a
    LEFT JOIN profiles p ON a.actor=p.id LEFT JOIN profiles t ON a.target=t.id
    WHERE a.action LIKE ? ESCAPE '\\' OR coalesce(p.name,'') LIKE ? ESCAPE '\\'
      OR coalesce(t.name,'') LIKE ? ESCAPE '\\'
    ORDER BY a.created DESC,a.id LIMIT 70`,term,term,term)
  return <>{header}<Card title="Audit log" description="Up to 70 of the most recent matching events.">
   <form method="get" className="search-line"><input type="hidden" name="tab" value="activity"/>
    <Field label="Search by action or name" name="q" value={search}/><button type="submit" className="btn primary">Search</button>
    {search&&<Link href="/admin?tab=activity" className="btn outline">Clear search</Link>}
   </form>
   {events.length?events.map(event=><div className="list-row" key={event.id}><div><strong>{event.action}</strong><p className="muted">{event.name||'System'}{(event.target_name||event.target)?' · '+(event.target_name||event.target):''}</p></div><span>{date(event.created)}</span></div>):<Empty title="No matching events"/>}
  </Card></>
 }
 const counts=['users','companies','attempts','credentials','jobs','projects','transactions'].map(table=>[table,row('SELECT COUNT(*) n FROM '+table)?.n])
 const companies=rows('SELECT * FROM companies ORDER BY status,name LIMIT 50')
 const attempts=rows(`SELECT a.*,p.name,t.title,t.format FROM attempts a JOIN profiles p ON a.owner=p.id JOIN templates t ON a.template=t.id
  WHERE a.status='Awaiting review' OR (a.review IS NOT NULL AND a.review NOT LIKE 'Resolved: %') ORDER BY finished LIMIT 50`)
 const credentials=rows('SELECT * FROM credentials ORDER BY issued DESC LIMIT 30')
 const jobs=rows('SELECT id,title,organization,checked FROM jobs WHERE active=1 ORDER BY created DESC LIMIT 30')
 const disputes=rows('SELECT d.*,p.name,c.project,pr.title FROM disputes d JOIN profiles p ON d.owner=p.id JOIN contracts c ON d.contract=c.id JOIN projects pr ON c.project=pr.id ORDER BY d.status LIMIT 40')
 const plans=rows('SELECT * FROM plans ORDER BY price')
 return <>{header}
 <div className="stats-grid">{counts.map(([table,count])=><div className="stat" key={table}><strong>{count}</strong><span>{table}</span></div>)}</div>
 <Card title="Company verification">{companies.length?companies.map(company=><div className="hiring-item" key={company.id}><strong>{company.name} · {company.status}</strong><p>{company.location} · <a href={company.website} target="_blank" rel="noreferrer">{company.website}</a></p><p>{company.detail}</p><ActionForm action="admin-company" id={company.id} inline button="Update verification" kind="outline small"><Select name="status" label="Verification status" options={['Pending','Verified','Rejected']} value={company.status}/></ActionForm></div>):<Empty title="No companies awaiting review"/>}</Card>
 <IdentityReviewQueue reviewer={user.id}/>
 <Card title="Assessment review queue">{attempts.length?attempts.map(attempt=><div className="hiring-item" key={attempt.id}><strong>{attempt.title} · {attempt.name}</strong><p>{attempt.review||attempt.status}</p><details><summary>Review submitted answers</summary><pre>{JSON.stringify(JSON.parse(attempt.answers),null,2)}</pre></details><ActionForm action="admin-review" id={attempt.id} button="Save reviewed result"><p className="muted">Score accuracy, understanding, practical reasoning and clarity. A score of 80 or higher earns a credential on initial review.</p><Field label="Score (0–100)" name="score" type="number" min={0} max={100} value={attempt.score??undefined} required/><Area label="Rubric feedback" name="detail" required/></ActionForm></div>):<Empty title="No assessments awaiting review"/>}</Card>
 <Card title="Credentials">{credentials.length?credentials.map(item=><div className="list-row" key={item.id}><Link href={'/verify/'+item.id}>{item.name} · {item.skill}</Link>{item.revoked?<span>Revoked</span>:<ActionForm action="admin-revoke" id={item.id} inline button="Revoke" kind="outline small"/>}</div>):<Empty title="No credentials issued"/>}</Card>
 <Card title="Disputes">{disputes.length?disputes.map(item=><div className="hiring-item" key={item.id}><strong>{item.title} · {item.name}</strong><p>{item.detail}</p>{item.status==='Open'?<ActionForm action="admin-dispute" id={item.id} button="Resolve dispute" kind="outline small"/>:<span className="status">{item.status}</span>}</div>):<Empty title="No disputes reported"/>}</Card>
 <div className="columns"><Card title="Recent job listings">{jobs.length?jobs.map(job=><div className="list-row" key={job.id}><div><Link href={'/jobs?id='+job.id}>{job.title}</Link><p className="muted">{job.organization}{job.checked?' · Checked '+date(job.checked):''}</p></div><ActionForm action="admin-job" id={job.id} button="Remove" inline kind="outline small"/></div>):<Empty title="No jobs to review"/>}</Card>
 <Card title="Plans">{plans.map(plan=><details key={plan.id}><summary>{plan.name} · {money(plan.price,plan.currency)}</summary><PlanForm plan={plan}/></details>)}<h3>New plan</h3><PlanForm/></Card></div>
 </>
}
function PlanForm({plan}:{plan?:RecordRow}){return <ActionForm action="admin-plan" id={plan?.id} button={plan?'Update plan':'Create plan'} reset={!plan}><Field name="name" label="Plan name" value={plan?.name} required/><Area name="detail" label="Features and description" value={plan?.detail} required/><div className="form-grid"><Field name="price" label="Price" type="number" min={0} value={plan?.price} required/><Field name="currency" label="Currency" value={plan?.currency||'NGN'} required/><Field name="assessment_limit" label="Assessment limit" type="number" min={0} value={plan?.assessment_limit} required/></div></ActionForm>}
