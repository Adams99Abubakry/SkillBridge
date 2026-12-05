'use client'
import { useState,type ReactNode } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion,useReducedMotion } from 'framer-motion'
import { ArrowDown, ArrowRight, ArrowUpRight, BadgeCheck, BriefcaseBusiness, Check, Crosshair, FolderKanban, Search, SlidersHorizontal, UserRound } from 'lucide-react'

const modes=[
 {label:'Profile',icon:UserRound,title:'Set your direction',copy:'Choose a target role and add the skills and work you want employers to see.',properties:[['Role family','Finance & Accounting'],['Work preference','Remote or hybrid'],['Profile visibility','Private until published']],href:'/workspace-profile',action:'Set up a profile'},
 {label:'Assessment',icon:Crosshair,title:'Work a real scenario',copy:'Talk through a case matched to your field. The interviewer follows up based on what you say.',properties:[['Assessment','Reconcile a discrepancy'],['Format','Voice conversation'],['Review criteria','Accuracy, controls, communication']],href:'/assessments',action:'Open my assessments'},
 {label:'Opportunities',icon:BriefcaseBusiness,title:'Find work in your field',copy:'Browse official job listings, filter by career field, or see jobs ordered by your profile.',properties:[['Career field','Finance & Accounting'],['Location','Nigeria'],['Source','Official employer board']],href:'/jobs?role=finance',action:'Explore matching jobs'},
]
const paths=[
 {label:'Candidates',title:'Make your experience visible.',copy:'Build a profile that shows what you know and where you have applied it.',href:'/register',action:'Create a profile',icon:UserRound},
 {label:'Freelancers',title:'Take on a project you can deliver.',copy:'Browse briefs, submit proposals, and manage delivery through milestones.',href:'/marketplace',action:'Browse freelance work',icon:FolderKanban},
 {label:'Employers',title:'See the evidence behind an application.',copy:'Review portfolios and credentials, shortlist talent, and track your pipeline.',href:'/employer',action:'Explore employer tools',icon:Search},
]
export function Landing({signed,official,opportunities}:{signed:boolean;official:number;opportunities?:ReactNode}){
 const reduce=useReducedMotion()
 const [selected,select]=useState(0)
 const panel=modes[selected]
 const action=signed?'/dashboard':'/register'
 return <>
 <section className="intro-band"><div className="wrap intro-layout">
  <div className="intro-main"><div className="intro-top"><span className="pin-dot"/> The career workspace</div>
   <h1>Show the work.<br/><i>Get the role.</i></h1>
   <p>Take assessments for the work you want, build a record of what you can do, and find jobs or freelance projects that fit.</p>
   <div className="button-row intro-buttons"><Link href={action} className="btn intro-primary">{signed?'Open my workspace':'Create an account'} <ArrowRight size={19}/></Link><Link href="/jobs" className="btn intro-outline">Browse jobs <ArrowUpRight size={17}/></Link></div>
   <div className="intro-footnote"><span className="signal"/> Built for Nigeria. Open to opportunities worldwide.</div>
  </div>
  <div className="intro-panel">
   <div className="panel-top"><span className="logo-mark compact" aria-hidden="true"><b/><b/><b/></span><strong>Workspace preview</strong><span className="panel-signal" aria-hidden="true"><i/><i/><i/></span></div>
   <div className="panel-tabs" aria-label="Workspace preview">
    {modes.map(({label,icon:Icon},index)=><button key={label} type="button" aria-pressed={selected===index} onClick={()=>select(index)}><Icon size={16}/>{label}{index===selected&&<motion.span className="panel-indicator" layoutId="workspace-tab" transition={reduce?{duration:0}:{type:'spring',stiffness:430,damping:34}}/>}</button>)}
   </div>
   <AnimatePresence mode="wait" initial={false}><motion.div className="panel-content" key={panel.label} initial={{opacity:reduce?1:.86,y:reduce?0:5}} animate={{opacity:1,y:0}} exit={{opacity:reduce?1:.84,y:reduce?0:-4}} transition={{duration:.17}}>
    <div className="panel-heading"><span className="panel-kicker">Example workflow</span><h2>{panel.title}</h2><p>{panel.copy}</p></div>
    <dl className="panel-fields">{panel.properties.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    <Link href={panel.href} className="panel-link">{panel.action} <ArrowUpRight size={17}/></Link>
   </motion.div></AnimatePresence>
  </div>
 </div></section>
 <div className="intro-strip"><div className="wrap intro-strip-inner">
  <span><BadgeCheck size={17}/> Verifiable credentials</span>
  <span><SlidersHorizontal size={17}/> Assessments by role</span>
  <Link href="/jobs"><span className="pin-dot"/>{official?official.toLocaleString('en-NG')+' official job listings':'Official job listings'}</Link>
  <Link className="intro-scroll" href="#how">How it works <ArrowDown size={15}/></Link>
 </div></div>
 {opportunities}
 <section id="how" className="wrap landing-section">
  <div className="landing-heading"><p className="eyebrow">WORKFLOWS</p><h2>Find your way in.</h2></div>
  <div className="step-grid">{paths.map(({title,label,copy,icon:Icon,href,action},index)=><motion.article key={label} initial={reduce?false:{opacity:.88,y:8}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:.25}} transition={{duration:.33,delay:reduce?0:index*.06}}><div><Icon size={22}/><span>{label}</span></div><h3>{title}</h3><p>{copy}</p><Link className="text-link" href={href}>{action} <ArrowUpRight size={16}/></Link></motion.article>)}</div>
 </section>
 <section className="landing-divider"><div className="wrap landing-section proof-section">
  <div className="landing-heading"><p className="eyebrow">CREDENTIAL VERIFICATION</p><h2>Evidence people can check.</h2><p>Earn a credential by meeting the standard for an assessment. Share the verification link or QR code.</p><Link href="/verify" className="text-link">Verify a credential <ArrowUpRight size={17}/></Link></div>
  <ul className="proof-list"><li><Check size={18}/> Public credential status and ID</li><li><Check size={18}/> Backed by a completed assessment</li><li><Check size={18}/> You control when your profile is published</li></ul>
 </div></section>
 <section className="wrap landing-section faq"><div><p className="eyebrow">FAQs</p><h2>Before you start.</h2></div><div>{[
  ['What do I do after creating an account?','Select a target field in your profile. SkillBridge uses it to assign assessments and rank relevant jobs.'],
  ['Can I find work outside software?','Yes. Search by title, organization, location, or career field. The catalog includes finance, operations, education, agriculture, healthcare, and more.'],
  ['Do I need a microphone for assessments?','Yes. A supported browser uses your microphone to transcribe spoken answers with your consent.'],
  ['How are external jobs checked?','Listings come from official employer feeds and link back to the original application page. We refresh connected feeds automatically.'],
 ].map(([question,answer])=><details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div></section>
 <section className="landing-divider"><div className="wrap cta"><div><h2>Start with the work you want.</h2><p>Choose a role to personalize your SkillBridge workspace.</p></div><Link className="btn primary" href={action}>{signed?'Open my workspace':'Create an account'} <ArrowRight size={17}/></Link></div></section>
 </>
}
