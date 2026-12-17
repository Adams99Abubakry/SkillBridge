import Link from 'next/link'
import { after } from 'next/server'
import { notFound,redirect } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import { scheduleJobRefresh } from '@/lib/job-feeds'
import { current } from '@/lib/auth'
import { Card, Footer, Header, Shell, Title } from '@/components/ui'
import { Assessments,AuthPage,Credentials,Dashboard,Notifications,Plans,ProfileEditor,Security } from '@/components/workspace'
import { Applications,Employer,Jobs,Talent,param,type Query } from '@/components/opportunities'
import { Contracts,Marketplace,Messages } from '@/components/marketplace'
import { Identity } from '@/components/identity'
import { Admin } from '@/components/admin'
import { deliverQueuedEmails } from '@/lib/email-delivery'
import { ready } from '@/lib/db'
import { restoreAccidentallyRevokedCredentials } from '@/lib/restore-assessment-credentials'

const sections=['login','register','recover','dashboard','workspace-profile','assessments','credentials','jobs','applications','marketplace','contracts','employer','talent','messages','notifications','billing','security','identity','admin','verify','privacy','terms','contact']
const open=['jobs','marketplace','employer','verify','privacy','terms','contact','login','register','recover']
export default async function Section({params,searchParams}:{params:Promise<{section:string}>;searchParams:Promise<Query>}){
 const [{section},query]=await Promise.all([params,searchParams])
 if(section==='career'||section==='bridgewise')redirect('/#bridgewise')
 const authPage=['login','register','recover'].includes(section)
 const user=await current({loadForGuest:!authPage})
 if(user&&authPage)redirect('/dashboard')
 if(!sections.includes(section))notFound()
 if(section==='verify'&&param(query,'id'))redirect('/verify/'+encodeURIComponent(param(query,'id')))
 if(!open.includes(section)&&!user)redirect('/login')
 let content
 switch(section){
  case 'login':case 'register':case 'recover':return <><Header signed={Boolean(user)}/><main id="main"><AuthPage mode={section} oauthFailed={param(query,'oauth')==='failed'}/></main><Footer/></>
  case 'dashboard':content=<Dashboard user={user!}/>;break
  case 'workspace-profile':content=<ProfileEditor user={user!}/>;break
  case 'assessments':content=<Assessments user={user}/>;break
  case 'credentials':content=<Credentials user={user!}/>;break
  case 'jobs':scheduleJobRefresh();content=<Jobs user={user} query={query}/>;break
  case 'applications':content=<Applications user={user!}/>;break
  case 'marketplace':scheduleJobRefresh();content=<Marketplace user={user} query={query}/>;break
  case 'contracts':content=<Contracts user={user!}/>;break
  case 'employer':content=<Employer user={user} query={query}/>;break
  case 'talent':content=<Talent user={user!} query={query}/>;break
  case 'messages':content=<Messages user={user!} query={query}/>;break
  case 'notifications':content=<Notifications user={user!}/>;break
  case 'billing':content=<Plans user={user!}/>;break
  case 'identity':content=<Identity user={user!} returnSession={param(query,'verificationSessionId')}/>;break
  case 'security':content=<Security user={user!}/>;break
  case 'admin':{
   if(user?.role==='admin'){
    const restored=await restoreAccidentallyRevokedCredentials().catch(()=>0)
    if(restored){
     await ready(true)
     after(()=>deliverQueuedEmails().catch(()=>console.error('Restored certificate email delivery deferred')))
    }
   }
   content=<Admin user={user!} query={query}/>
   break
  }
  case 'verify':content=<><Title title="Verify a credential" description="Enter the ID printed on a SkillBridge credential."/><Card><form method="get" className="search-line"><label>Credential ID<input name="id" required maxLength={75} placeholder="Paste a credential ID"/></label><button className="btn primary">Verify <ArrowRight size={16}/></button></form></Card></>;break
  case 'privacy':content=<><Title title="Privacy"/><Card title="Your professional data"><p>You control whether your profile is published. Public profiles display professional details you save, including portfolio and education entries. Issued credentials are publicly verifiable by ID and include the name and skill associated with the credential.</p><p>Resumes are private and available to a verified employer when you attach one to an application with that employer. Transcripts and assessment answers are accessible to you and authorized reviewers. SkillBridge stores assessment answers, submitted code, and browser-reported clipboard, focus, and Print Screen activity during assessments.</p><p>If you request an identity badge, your photo ID and camera selfies are private and used to check your identity. The instant identity service processes photos under its own privacy terms. For manual checks, only authorized reviewers can view active submissions, and SkillBridge removes images after a decision or when the review window expires.</p><Link className="text-link" href="/contact">Contact and data requests <ArrowRight size={16}/></Link></Card></>;break
  case 'terms':content=<><Title title="Terms of use"/><Card title="Using SkillBridge"><p>Submit accurate information and only upload material you have permission to share. Practice assessment scores reflect work submitted in a specific assessment. Confirm the terms and eligibility of external opportunities directly with the employer.</p><p>Marketplace payments are arranged separately from SkillBridge. Report contract issues from the contract page.</p></Card></>;break
  default:content=<><Title title="Contact" description="Find the right place to report an issue or request a review."/><div className="columns"><Card title="Assessment appeals"><Link className="text-link" href="/assessments">Open your assessment history <ArrowRight size={16}/></Link></Card><Card title="Marketplace disputes"><Link className="text-link" href="/contracts">Find your contract <ArrowRight size={16}/></Link></Card></div></>
 }
 if(user&&!['privacy','terms','contact','verify'].includes(section))return <Shell user={user} active={section}>{content}</Shell>
 return <><Header signed={Boolean(user)}/><main id="main" className="wrap public-content">{content}</main><Footer/></>
}
