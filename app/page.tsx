import Image from 'next/image'
import Link from 'next/link'
import { ArrowDown, ArrowRight, ArrowUpRight, AudioLines, BadgeCheck, BriefcaseBusiness, Check, CheckCircle2, ChevronDown, CircleUserRound, FolderOpen, Globe2, ShieldCheck, Sparkles, UsersRound } from 'lucide-react'
import { Header,Footer } from '@/components/ui'
import { current } from '@/lib/auth'

const pillars=[
  {icon:AudioLines,title:'Prove your skills',description:'Take practical, written or interactive assessments and get feedback you can build on.',href:'/assessments',link:'Explore assessments',color:'mint'},
  {icon:BadgeCheck,title:'Build your credibility',description:'Showcase your best work and earn digital credentials that anyone can verify.',href:'/workspace-profile',link:'Build your profile',color:'sand'},
  {icon:BriefcaseBusiness,title:'Find real opportunities',description:'Discover genuine jobs, freelance projects and employers looking for your skills.',href:'/jobs',link:'Browse opportunities',color:'lilac'},
]
export default async function Home(){
 const user=await current()
 return <><Header signed={Boolean(user)}/><main id="main">
  <section className="hero"><div className="wrap hero-grid">
    <div className="hero-copy"><span className="hero-label"><span/> BUILT FOR TALENT. BACKED BY PROOF.</span>
    <h1>Your skills deserve<br className="hero-break"/> more than <em>just<br className="hero-break"/> a CV.</em></h1>
    <p>Prove your abilities, earn verified credentials, build your professional portfolio, and connect with real opportunities.</p>
    <div className="button-row hero-actions"><Link className="btn primary" href={user?'/dashboard':'/register'}>{user?'Open dashboard':'Get started'} <ArrowRight size={19}/></Link><Link className="btn outline" href="#how">Explore SkillBridge <ArrowDown size={17}/></Link></div>
    <div className="hero-location"><Globe2 size={17}/> Nigeria-first. Open to the world.</div></div>
    <div className="hero-visual"><Image src="/professional.webp" alt="Nigerian professional working on a laptop in a sunlit office" fill priority sizes="(max-width: 850px) 100vw, 50vw" className="hero-image"/><div className="photo-soft"/>
      <div className="badge-float"><span className="badge-seal"><BadgeCheck size={27}/></span><div><strong>Verified skills</strong><small>Evidence employers can trust</small></div><CheckCircle2 className="float-check" size={18}/></div>
      <span className="image-caption"><span/> SKILLS IN ACTION</span>
    </div>
  </div></section>
  <div className="trust-strip"><div className="wrap trust-items"><span><ShieldCheck size={20}/> Verifiable credentials</span><span><FolderOpen size={20}/> Evidence-first profiles</span><span><BriefcaseBusiness size={20}/> Genuine opportunities</span><span><Globe2 size={20}/> Nigeria-first, globally open</span></div></div>
  <section className="section wrap" id="how">
    <div className="section-heading"><span className="eyebrow"><Sparkles size={15}/> HOW IT WORKS</span><h2>From what you know<br className="desktop-only"/> to where you can go.</h2><p>One place to demonstrate your abilities, build your professional identity, and find your next opportunity.</p></div>
    <div className="feature-grid">{pillars.map(({icon:Icon,title,description,href,link,color})=><article className="feature-card" key={title}><span className={'tile-icon '+color}><Icon size={24}/></span><h3>{title}</h3><p>{description}</p><Link className="text-link" href={href}>{link}<ArrowUpRight size={17}/></Link></article>)}</div>
  </section>
  <section className="section section-tint" id="opportunities"><div className="wrap split"><div><span className="eyebrow"><CircleUserRound size={16}/> YOUR PROFESSIONAL IDENTITY</span><h2>Make your work speak for you.</h2><p>Your public profile brings your portfolio, experience and earned credentials together. You choose when to publish.</p><ul className="checks"><li><Check size={18}/> Share proof of what you can do</li><li><Check size={18}/> Keep resumes and assessment answers private</li><li><Check size={18}/> Verify credentials through public links and QR codes</li></ul><Link className="btn primary" href="/workspace-profile">Build your profile <ArrowRight size={17}/></Link></div><div className="outcome-grid"><Link href="/jobs"><BriefcaseBusiness/><strong>Find a job</strong><span>Explore official employer listings.</span><ArrowUpRight size={17}/></Link><Link href="/marketplace"><FolderOpen/><strong>Find freelance work</strong><span>Browse projects and submit proposals.</span><ArrowUpRight size={17}/></Link><Link href="/employer"><UsersRound/><strong>Discover talent</strong><span>Find candidates with evidence-backed skills.</span><ArrowUpRight size={17}/></Link><Link href="/verify"><ShieldCheck/><strong>Verify a credential</strong><span>Check an achievement by its credential ID.</span><ArrowUpRight size={17}/></Link></div></div></section>
  <section className="section wrap testimonials"><div className="section-heading"><span className="eyebrow">SAMPLE TESTIMONIALS</span><h2>What proof can change.</h2></div><div className="feature-grid"><blockquote>“Having a portfolio beside my assessment result would let me show how I solve problems.”<footer>Illustrative example · Early-career developer</footer></blockquote><blockquote>“Being able to verify a skill before an interview would help me spend more time on the work that matters.”<footer>Illustrative example · Hiring manager</footer></blockquote><blockquote>“I’d use a credential link to give my clients a clearer picture of what I bring to a project.”<footer>Illustrative example · Freelancer</footer></blockquote></div></section>
  <section className="section section-tint" id="faq"><div className="wrap faq"><div><span className="eyebrow">FAQs</span><h2>Good to know.</h2></div><div>
    {[
      ['How do I earn a credential?','Complete an eligible SkillBridge assessment and meet its passing standard. Each credential is linked to a completed assessment and has a public verification page.'],
      ['Do I need experience to join?','You can join as a student, a career changer or an established professional. The assessment catalog identifies the level for each assessment.'],
      ['Where do job listings come from?','SkillBridge links to official employer careers listings and supports direct postings from verified companies. Check each employer’s location and eligibility requirements before applying.'],
      ['Can I keep my profile private?','Yes. Professional profiles start private. You choose when to publish your profile. Resumes and assessment transcripts stay private.'],
      ['Is a microphone required?','You can type instead. Where your browser supports speech recognition, you can consent and use a microphone to draft your response.'],
    ].map(([q,a])=><details key={q}><summary>{q}<ChevronDown size={19}/></summary><p>{a}</p></details>)}
  </div></div></section>
  <section className="wrap cta"><div><h2>What can you do?</h2><p>Build the proof. Find your next opportunity.</p></div><Link className="btn primary" href="/register">Get started <ArrowRight size={18}/></Link></section>
 </main><Footer/></>
}
