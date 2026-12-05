import Link from 'next/link'
import { ArrowUpRight,BriefcaseBusiness,Zap } from 'lucide-react'
import { Header,Footer,Card,money } from '@/components/ui'
import { Landing } from '@/components/landing'
import { current } from '@/lib/auth'
import { row,rows,serverTime } from '@/lib/db'
import { shortGigs } from '@/lib/gigs'

export default async function Home(){
 const user=await current()
 const official=Number(row('SELECT COUNT(*) AS n FROM jobs WHERE source IS NOT NULL AND active=1')?.n||0)
 const jobs=rows("SELECT id,title,organization,location FROM jobs WHERE active=1 AND (expires IS NULL OR expires>?) ORDER BY created DESC LIMIT 3",serverTime())
 const gigs=shortGigs().slice(0,3)
 return <><Header signed={Boolean(user)}/><main id="main"><Landing signed={Boolean(user)} official={official} opportunities={<>
  <section className="wrap landing-section"><div className="landing-heading"><p className="eyebrow">LIVE OPPORTUNITIES</p><h2>See who’s hiring.</h2></div>
   <div className="catalog-grid">{jobs.map(job=><Card icon={BriefcaseBusiness} key={job.id} title={job.title} description={job.organization+' · '+job.location}><Link className="text-link" href={'/jobs?id='+job.id}>{user?'View role':'Join to view role'} <ArrowUpRight size={16}/></Link></Card>)}</div>
   <Link className="text-link" href="/jobs">Browse job previews <ArrowUpRight size={16}/></Link>
  </section>
  <section className="landing-divider"><div className="wrap landing-section"><div className="landing-heading"><p className="eyebrow">SHORT GIGS</p><h2>Small jobs. Clear rates.</h2><p>Find one-time tasks of up to 12 hours from clients with an approved government ID.</p></div>
   {gigs.length>0&&<div className="catalog-grid">{gigs.map(gig=><Card key={gig.id} icon={Zap} title={gig.title} description={gig.category}><p>{money(gig.hourly_rate,gig.currency)}/hr · {gig.hours} hr</p><Link className="text-link" href={'/marketplace?id='+gig.id}>View short gig <ArrowUpRight size={16}/></Link></Card>)}</div>}
   <Link className="btn outline" href="/marketplace?gigs=1">Explore short gigs <ArrowUpRight size={16}/></Link>
  </div></section>
 </>}/></main><Footer/></>
}
