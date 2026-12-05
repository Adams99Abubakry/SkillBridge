import { shortGigs } from '@/lib/gigs'
import { identityStatus } from '@/lib/identity'
import Link from 'next/link'
import { ArrowRight, BriefcaseBusiness, FolderKanban, MessageSquare, Search } from 'lucide-react'
import { RefreshOnFocus,ActionForm } from './forms'
import { Area, Card, date, Empty, Field, money, Select, Title } from './ui'
import { currency,param,type Query } from './opportunities'
import { serverTime, row, rows,type RecordRow } from '@/lib/db'

export function Marketplace({user,query}:{user?:RecordRow;query:Query}){
 const projectId=param(query,'id')
 if(projectId){
  const project=row("SELECT * FROM projects WHERE id=? AND (status='Open' OR owner=? OR EXISTS(SELECT 1 FROM proposals WHERE project=? AND owner=?))",projectId,user?.id||'',projectId,user?.id||'')
  const gig=row('SELECT hours,hourly_rate FROM short_gigs WHERE project=?',projectId)
  if(!project||(gig&&!identityStatus(project.owner).document&&user?.id!==project.owner))return <><Title title="Project unavailable"/><Card><Link href="/marketplace" className="text-link">Browse projects</Link></Card></>
  const portfolio=user?rows('SELECT id,title FROM portfolio WHERE owner=?',user.id):[]
  const proposal=user?row('SELECT id,status FROM proposals WHERE project=? AND owner=?',project.id,user.id):undefined
  return <><Title eyebrow="FREELANCE PROJECT" title={project.title} description={project.category} action={<Link className="btn outline" href="/marketplace">Back to marketplace</Link>}/><Card icon={FolderKanban}><div className="tags"><span>{project.status}</span><span>{project.skills}</span></div><p>{project.detail}</p>{gig&&identityStatus(project.owner).document&&<span className="status">ID-verified client · {money(gig.hourly_rate,project.currency)}/hr · {gig.hours} hr</span>}<p>{money(project.budget,project.currency)} budget · Deadline {project.deadline}</p>
  {proposal?<Link href="/contracts" className="btn outline">View your proposal · {proposal.status}</Link>:user?.id===project.owner?<Link className="btn outline" href="/contracts">Review proposals</Link>:project.status==='Open'&&Date.parse(project.deadline+'T23:59:59+01:00')>serverTime()?(user?<ActionForm action="proposal" id={project.id} button="Send proposal"><Area label="Proposal" name="detail" required/><Field label={'Proposed fee ('+project.currency+')'} name="rate" type="number" min={1} required/><Select label="Portfolio project" name="portfolio" options={[['','No attachment'],...portfolio.map(item=>[item.id,item.title] as [string,string])]}/></ActionForm>:<Link href="/login" className="btn primary">Sign in to submit a proposal</Link>):null}</Card></>
 }
 const q=param(query,'q')
 const category=param(query,'category')
 const gigsOnly=param(query,'gigs')==='1'
 const gigs=shortGigs(q)
 const verifiedClient=Boolean(user&&identityStatus(user.id).document)
 const list=rows("SELECT * FROM projects WHERE status='Open' AND deadline>=? AND (title LIKE ? OR skills LIKE ?) AND category LIKE ? ORDER BY created DESC LIMIT 50",new Intl.DateTimeFormat('en-CA',{timeZone:'Africa/Lagos'}).format(new Date()),'%'+q+'%','%'+q+'%','%'+category+'%')
 const external=rows("SELECT id,title,organization,location,kind FROM jobs WHERE active=1 AND source IS NOT NULL AND kind IN ('Contract','Freelance') AND (title LIKE ? OR skills LIKE ?) AND industry LIKE ? ORDER BY created DESC LIMIT 9",'%'+q+'%','%'+q+'%','%'+category+'%')
 return <><RefreshOnFocus/><Title eyebrow="INDEPENDENT WORK" title={gigsOnly?'Short gigs':'Freelance marketplace'} description="Find a project, share a proposal and collaborate through milestones." action={user&&<Link className="btn primary" href="/marketplace?create=1">Post a project <ArrowRight size={16}/></Link>}/>
 {user&&param(query,'create')==='1'&&<Card title="Post a project"><ActionForm action="project" button="Publish project" reset><Field name="title" label="Project title" required/><Area name="detail" label="Project requirements" required/><div className="form-grid"><Field name="category" label="Category" required/><Field name="skills" label="Required skills" required/><Field name="budget" label="Total budget for a standard project" type="number" min={1}/>{currency}<Field name="deadline" label="Deadline" type="date" required/></div>{verifiedClient?<details><summary>Post as a short gig</summary><label className="checkbox"><input type="checkbox" name="short_gig" value="yes"/> List as an hourly one-time service</label><Field name="gig_hours" label="Estimated hours (1–12)" type="number" min={1} max={12}/><Field name="gig_rate" label="Hourly rate in the selected currency" type="number" min={1}/></details>:<Link className="text-link" href="/identity">Verify your ID to post a short gig</Link>}</ActionForm></Card>}
 <Card><form method="get" className="search-line">{gigsOnly&&<input type="hidden" name="gigs" value="1"/>}<Field name="q" label="Search projects" value={q} placeholder="Project title or skill"/><Field name="category" label="Category" value={category}/><button className="btn primary"><Search size={16}/> Search</button></form></Card>
 <div className="button-row"><Link className="btn outline" href="/marketplace">All projects</Link><Link className="btn outline" href="/marketplace?gigs=1">Short gigs</Link></div>
 <h2>Gigs from ID-verified clients</h2>{gigs.length?<div className="catalog-grid">{gigs.map(gig=><Card key={gig.id} title={gig.title} description={gig.category}><p>{money(gig.hourly_rate,gig.currency)}/hr · {gig.hours} hr</p><Link className="text-link" href={'/marketplace?id='+gig.id}>View short gig <ArrowRight size={16}/></Link></Card>)}</div>:<Card><Empty title="No verified short gigs are open"/></Card>}
 {!gigsOnly&&<><h2>Projects posted on SkillBridge</h2>{list.length?<div className="catalog-grid">{list.filter(project=>!row('SELECT project FROM short_gigs WHERE project=?',project.id)).map(project=><Card icon={BriefcaseBusiness} key={project.id} title={project.title} description={project.category}><p>{money(project.budget,project.currency)} · {project.skills}</p><Link href={'/marketplace?id='+project.id} className="text-link">View project <ArrowRight size={16}/></Link></Card>)}</div>:<Card><Empty title="No open projects match your search"/></Card>}
 <h2>External contract opportunities</h2>{external.length?<div className="catalog-grid">{external.map(item=><Card title={item.title} description={item.organization+' · '+item.location} key={item.id}><span className="status">{item.kind} · Official source</span><Link href={'/jobs?id='+item.id} className="text-link">View opportunity <ArrowRight size={16}/></Link></Card>)}</div>:<Card><Empty title="No external contract listings match your search"/></Card>}</>}</>
}
export function Contracts({user}:{user:RecordRow}){
 const projects=rows('SELECT * FROM projects WHERE owner=? ORDER BY created DESC',user.id)
 const incoming=rows(`SELECT p.*,pr.title,pr.status AS project_status,pr.currency,u.name,u.slug,u.public,f.title AS evidence,f.detail AS evidence_detail,f.url AS evidence_url
  FROM proposals p JOIN projects pr ON p.project=pr.id JOIN profiles u ON u.id=p.owner LEFT JOIN portfolio f ON f.id=p.portfolio WHERE pr.owner=? ORDER BY p.created DESC`,user.id)
 const outgoing=rows('SELECT p.*,pr.title,pr.owner AS client,pr.currency FROM proposals p JOIN projects pr ON p.project=pr.id WHERE p.owner=? ORDER BY p.created DESC',user.id)
 const contracts=rows('SELECT c.*,p.title,p.currency FROM contracts c JOIN projects p ON c.project=p.id WHERE c.client=? OR c.freelancer=? ORDER BY c.created DESC',user.id,user.id)
 return <><Title title="Projects & contracts" description="Manage proposals, deliver milestones and review completed work." action={<Link className="btn outline" href="/marketplace">Browse projects</Link>}/>
 <Card title="Your projects">{projects.length?projects.map(project=><Link className="list-row" href={'/marketplace?id='+project.id} key={project.id}><strong>{project.title}</strong><span>{project.status}</span></Link>):<Empty title="No projects posted"/>}</Card>
 <div className="columns"><Card title="Incoming proposals">{incoming.length?incoming.map(item=><div className="hiring-item" key={item.id}><strong>{item.title}</strong><p>{item.public?<Link className="text-link" href={'/profile/'+item.slug}>{item.name}</Link>:item.name} · {money(item.rate,item.currency)} · {item.status}</p><p>{item.detail}</p>{item.evidence&&<details><summary>Portfolio evidence · {item.evidence}</summary><p>{item.evidence_detail}</p>{item.evidence_url&&<a href={item.evidence_url} target="_blank" rel="noreferrer">Open project</a>}</details>}
 <div className="button-row"><Link className="btn outline small" href={'/messages?with='+item.owner}>Message</Link>{item.project_status==='Open'&&<ActionForm action="award" id={item.id} inline button="Accept proposal" kind="primary small"/>}</div></div>):<Empty title="No incoming proposals"/>}</Card>
 <Card title="Sent proposals">{outgoing.length?outgoing.map(item=><div className="list-row" key={item.id}><div><Link href={'/marketplace?id='+item.project}><strong>{item.title}</strong></Link><p>{money(item.rate,item.currency)} · {item.status}</p></div><Link href={'/messages?with='+item.client} className="btn outline small">Message</Link></div>):<Empty title="No proposals sent"/>}</Card></div>
 {contracts.length?contracts.map(contract=><Contract key={contract.id} contract={contract} user={user}/>):<Card title="Contracts"><Empty title="No contracts yet"/></Card>}</>
}
function Contract({contract,user}:{contract:RecordRow;user:RecordRow}){
 const client=contract.client===user.id
 const active=contract.status==='Active'
 const counterparty=client?contract.freelancer:contract.client
 const milestones=rows('SELECT * FROM milestones WHERE contract=? ORDER BY due',contract.id)
 const reviews=rows('SELECT r.*,p.name FROM reviews r JOIN profiles p ON r.owner=p.id WHERE contract=?',contract.id)
 const disputes=rows('SELECT status FROM disputes WHERE contract=? AND owner=?',contract.id,user.id)
 return <Card title={contract.title} description={contract.status+' · '+money(contract.rate,contract.currency)+' agreed fee. Payments are arranged separately.'}>
 <Link className="btn outline small" href={'/messages?with='+counterparty}>Message {client?'freelancer':'client'}</Link>
 <h3>Milestones</h3>{milestones.map(item=><div className="hiring-item" key={item.id}><div className="list-row"><strong>{item.title}</strong><span>{item.due} · {item.status}</span></div>{item.delivery&&<p>{item.delivery}</p>}{active&&!client&&item.status==='Pending'&&<ActionForm action="deliver" id={item.id} button="Deliver milestone"><Area label="Deliverable link and notes" name="detail" required/></ActionForm>}{active&&client&&item.status==='Delivered'&&<ActionForm action="approve" id={item.id} button="Approve milestone"/>}</div>)}
 {active&&client&&<><details><summary>Add a milestone</summary><ActionForm action="milestone" id={contract.id} button="Add milestone" reset><Field name="title" label="Milestone title" required/><Field name="due" label="Due date" type="date" required/></ActionForm></details>{milestones.length>0&&milestones.every(item=>item.status==='Approved')&&<ActionForm action="complete" id={contract.id} button="Complete contract"/>}</>}
 {!active&&<><h3>Reviews</h3>{reviews.map(review=><p key={review.id}>{review.name} · {review.rating}/5 · {review.detail}</p>)}{!reviews.some(review=>review.owner===user.id)&&<ActionForm action="review" id={contract.id} button="Submit review"><Field label="Rating (1–5)" name="rating" type="number" min={1} max={5} required/><Area label="Review" name="detail" required/></ActionForm>}</>}
 {disputes.length>0&&<p>Dispute status: {disputes[0].status}</p>}
 {!disputes.some(dispute=>dispute.status==='Open')&&<details><summary>Report a dispute</summary><ActionForm action="dispute" id={contract.id} button="Report dispute"><Area label="Describe the issue" name="detail" required/></ActionForm></details>}</Card>
}

export function Messages({user,query}:{user:RecordRow;query:Query}){
 const selected=param(query,'with')
 const members=rows(`SELECT p.id,p.name,MAX(m.created) latest,SUM(CASE WHEN m.recipient=? AND m.read=0 THEN 1 ELSE 0 END) unread
  FROM messages m JOIN profiles p ON p.id=CASE WHEN m.sender=? THEN m.recipient ELSE m.sender END
  WHERE m.sender=? OR m.recipient=? GROUP BY p.id ORDER BY latest DESC LIMIT 50`,user.id,user.id,user.id,user.id)
 const other=selected&&selected!==user.id?row(`SELECT p.id,p.name FROM profiles p WHERE p.id=? AND (p.public=1 OR
  EXISTS(SELECT 1 FROM messages WHERE (sender=p.id AND recipient=?) OR (recipient=p.id AND sender=?)) OR
  EXISTS(SELECT 1 FROM contracts WHERE (client=p.id AND freelancer=?) OR (freelancer=p.id AND client=?)) OR
  EXISTS(SELECT 1 FROM applications a JOIN jobs j ON a.job=j.id JOIN companies c ON j.company=c.id WHERE (a.owner=p.id AND c.owner=?) OR (c.owner=p.id AND a.owner=?)) OR
  EXISTS(SELECT 1 FROM proposals a JOIN projects j ON a.project=j.id WHERE (a.owner=p.id AND j.owner=?) OR (j.owner=p.id AND a.owner=?)))`,selected,user.id,user.id,user.id,user.id,user.id,user.id,user.id,user.id):undefined
 const history=other?rows('SELECT * FROM messages WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?) ORDER BY created DESC LIMIT 100',user.id,other.id,other.id,user.id).reverse():[]
 return <><Title title="Messages" description="Talk to employers, candidates and project collaborators."/><div className="inbox"><Card title="Conversations" icon={MessageSquare}>{members.length?members.map(member=><Link className={'list-row '+(member.id===selected?'unread':'')} key={member.id} href={'/messages?with='+member.id}><strong>{member.name}</strong>{Number(member.unread)>0&&<span className="status">{member.unread}</span>}</Link>):<Empty title="No conversations yet"/>}</Card><Card title={other?.name||'Inbox'}>{other?<>{history.length?<div className="chat-log">{history.map(message=><div key={message.id} className={'bubble '+(message.sender===user.id?'mine':'')}><p>{message.body}</p><small>{date(message.created)} · {new Intl.DateTimeFormat('en-NG',{timeStyle:'short',timeZone:'Africa/Lagos'}).format(new Date(Number(message.created)))}</small></div>)}</div>:<p className="muted">Start a conversation with {other.name}.</p>}{history.some(message=>message.recipient===user.id&&!message.read)&&<ActionForm action="read-messages" id={other.id} button="Mark as read" kind="outline small"/>}<ActionForm key={other.id} action="message" id={other.id} button="Send message" reset arrow><Area label="Your message" name="body" required/></ActionForm></>:<Empty title="Select a conversation"/>}</Card></div></>
}
