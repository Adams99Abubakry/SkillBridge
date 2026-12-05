import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowUpRight,BadgeCheck,MapPin } from 'lucide-react'
import { Card, Footer,Header,Title } from '@/components/ui'
import { VerificationBadges } from '@/components/identity'
import { current } from '@/lib/auth'
import { row,rows,score } from '@/lib/db'
export default async function Profile({params}:{params:Promise<{id:string}>}){
 const [{id},user]=await Promise.all([params,current()])
 const profile=row('SELECT * FROM profiles WHERE slug=? AND public=1',id)
 if(!profile)notFound()
 const result=score(profile.id)
 const credentials=rows('SELECT id,skill,score,level FROM credentials WHERE owner=? AND revoked IS NULL ORDER BY issued DESC',profile.id)
 const projects=rows('SELECT * FROM portfolio WHERE owner=?',profile.id)
 return <><Header signed={Boolean(user)}/><main id="main" className="wrap public-content">
 <section className="profile-hero">{profile.avatar?<div role="img" aria-label={profile.name} className="avatar large" style={{backgroundImage:'url('+JSON.stringify(profile.avatar)+')'}}/>:<span className="avatar large">{profile.name.slice(0,1).toUpperCase()}</span>}<div><Title eyebrow="PROFESSIONAL PROFILE" title={profile.name} description={profile.headline}/><div className="button-row"><VerificationBadges owner={profile.id}/></div><p className="muted"><MapPin size={16}/> {[profile.location,profile.country,profile.availability].filter(Boolean).join(' · ')}</p><div className="button-row">{user&&user.id!==profile.id&&<Link className="btn primary" href={'/messages?with='+profile.id}>Message</Link>}{profile.contact&&<a className="btn outline" href={profile.contact} target="_blank" rel="noreferrer">Contact <ArrowUpRight size={16}/></a>}</div></div></section>
 <div className="columns"><Card title="About"><p>{profile.bio||profile.headline}</p><p className="muted">{profile.level} · {profile.years} years of experience · {profile.work}</p><h3>Self-declared skills</h3><div className="tags">{profile.skills.split(',').map(s=>s.trim()).filter(Boolean).map((skill,index)=><span key={index}>{skill}</span>)}</div></Card><Card title={'SkillBridge Score · '+(result??'—')} icon={BadgeCheck}>{credentials.map(credential=><Link className="list-row" href={'/verify/'+credential.id} key={credential.id}><strong>{credential.skill}</strong><span>{credential.level} · {credential.score}%</span></Link>)}</Card></div>
 {projects.length>0&&<><h2>Portfolio</h2><div className="catalog-grid">{projects.map(project=><Card key={project.id} title={project.title} description={project.detail}>{project.image&&<div className="project-media" aria-hidden="true" style={{backgroundImage:'url('+JSON.stringify(project.image)+')'}}/>}<p className="muted">{[project.skills,project.role,project.completed].filter(Boolean).join(' · ')}</p><div className="button-row">{project.url&&<a href={project.url} className="text-link" target="_blank" rel="noreferrer">Live project <ArrowUpRight size={16}/></a>}{project.repo&&<a href={project.repo} className="text-link" target="_blank" rel="noreferrer">Repository <ArrowUpRight size={16}/></a>}</div></Card>)}</div></>}
 <div className="columns">{(['education','experience'] as const).map(table=>{const items=rows('SELECT * FROM '+table+' WHERE owner=?',profile.id);return items.length>0&&<Card key={table} title={table==='education'?'Education':'Experience'}>{items.map(item=><div className="hiring-item" key={item.id}><strong>{item.title}</strong><p>{item.org} · {item.dates}</p><p className="muted">{item.detail}</p></div>)}</Card>})}</div>
 </main><Footer/></>
}
