import Link from 'next/link'
import { ArrowUpRight,BriefcaseBusiness,Zap } from 'lucide-react'
import { Header,Footer,Card,money } from '@/components/ui'
import { Landing } from '@/components/landing'
import { current } from '@/lib/auth'
import { row,rows,serverTime } from '@/lib/db'
import { externalGigs,gigSource } from '@/lib/gigs'
import { scheduleJobRefresh } from '@/lib/job-feeds'
import { RefreshOnFocus } from '@/components/forms'

export default async function Home(){
 const user=await current()
 scheduleJobRefresh()
 const official=Number(row('SELECT COUNT(*) AS n FROM jobs WHERE source IS NOT NULL AND source<>? AND active=1',gigSource)?.n||0)
 const jobs=rows("SELECT id,title,organization,location FROM jobs WHERE active=1 AND (source IS NULL OR source<>?) AND (expires IS NULL OR expires>?) ORDER BY created DESC LIMIT 3",gigSource,serverTime())
 const gigs=externalGigs('','',3)
 return <><Header signed={Boolean(user)}/><main id="main"><RefreshOnFocus/><Landing signed={Boolean(user)} official={official} opportunities={<>
  <section className="wrap landing-section"><div className="landing-heading"><p className="eyebrow">LIVE OPPORTUNITIES</p><h2>See who’s hiring.</h2></div>
   <div className="catalog-grid">{jobs.map(job=><Card icon={BriefcaseBusiness} key={job.id} title={job.title} description={job.organization+' · '+job.location}><Link className="text-link" href={'/jobs?id='+job.id}>{user?'View role':'Join to view role'} <ArrowUpRight size={16}/></Link></Card>)}</div>
   <Link className="text-link" href="/jobs">Browse job previews <ArrowUpRight size={16}/></Link>
  </section>
  <section className="landing-divider"><div className="wrap landing-section"><div className="landing-heading"><p className="eyebrow">SHORT GIGS</p><h2>Small jobs. Clear rates.</h2><p>Browse small fixed-price projects and limited-hours work from Freelancer.com.</p></div>
   {gigs.length>0&&<div className="catalog-grid">{gigs.map(gig=><Card key={gig.id} icon={Zap} title={gig.title} description={gig.organization}><p>{money(gig.min,gig.currency)}–{money(gig.max,gig.currency)}{gig.kind==='Hourly gig'?'/hr':' budget'}</p><Link className="text-link" href={'/jobs?id='+gig.id}>{user?'View gig':'Join to view gig'} <ArrowUpRight size={16}/></Link></Card>)}</div>}
   <Link className="btn outline" href="/marketplace?gigs=1">Explore short gigs <ArrowUpRight size={16}/></Link>
  </div></section>
 </>}/></main><Footer/></>
}
