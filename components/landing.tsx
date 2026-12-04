'use client'
import { useState } from 'react'
import Link from 'next/link'
import { motion,AnimatePresence,useReducedMotion } from 'framer-motion'
import { ArrowDown,ArrowRight,ArrowUpRight, BadgeCheck, BriefcaseBusiness, Check, Compass, MoveUpRight, Play, Search, UserRound } from 'lucide-react'
const audiences=[
 {id:'work',tab:'Looking for work',title:'Find work that fits your skills.',body:'Set your target role and see relevant opportunities. Show employers what you can do with a portfolio and verifiable credentials.',link:'/jobs',action:'Explore jobs',icon:BriefcaseBusiness},
 {id:'freelance',tab:'Working independently',title:'Take on a project you can deliver.',body:'Browse project briefs, send a proposal, agree on milestones, and keep the conversation in one workspace.',link:'/marketplace',action:'Explore freelance projects',icon:Compass},
 {id:'hire',tab:'Hiring talent',title:'See the work behind the application.',body:'Review portfolios and verifiable credentials, shortlist candidates, and track applicants through your hiring process.',link:'/employer',action:'Explore hiring tools',icon:Search},
]
const steps=[
 {title:'Choose a role',copy:'Tell SkillBridge what you do and the work you want next.',icon:UserRound},
 {title:'Demonstrate your skills',copy:'Complete an assessment matched to your role and get feedback you can use.',icon:BadgeCheck},
 {title:'Find your next opportunity',copy:'Apply for jobs or pitch freelance projects with evidence of your skills.',icon:MoveUpRight},
]
export function Landing({signed,official}:{signed:boolean;official:number}){
 const reduce=useReducedMotion()
 const [selected,select]=useState(0)
 const active=audiences[selected]
 const Scene=active.icon
 const enter={initial:reduce?false:{opacity:0,y:14},animate:{opacity:1,y:0},transition:{duration:0.48,ease:'easeOut' as const}}
 const action=signed?'/dashboard':'/register'
 return <>
 <section className="intro-band"><div className="wrap intro-layout">
  <motion.div className="intro-main" {...enter}><div className="intro-top"><span className="pin-dot"/> Careers, skills & independent work</div>
   <h1>Good work<br/>opens <i>doors.</i></h1>
   <p>Show what you can do. Get matched to assessments for your role, earn credentials, and find work that fits.</p>
   <div className="button-row intro-buttons"><Link href={action} className="btn intro-primary">{signed?'Open workspace':'Create an account'} <ArrowRight size={18}/></Link><Link href="/jobs" className="btn intro-outline">Find jobs <ArrowUpRight size={17}/></Link></div>
  </motion.div>
  <motion.div className="intro-panel" {...enter} transition={{delay:reduce?0:0.14,duration:0.5}}>
   <div className="panel-top"><strong>Find your next move</strong><div className="panel-dots"><i/><i/><i/></div></div>
   <div className="panel-window">
    <span className="panel-line"/>
    <Link href={action} className="panel-item"><span className="circle-step">01</span><div><strong>Set your career direction</strong><small>Choose a target role</small></div><ArrowUpRight size={19}/></Link>
    <Link href="/assessments" className="panel-item"><span className="circle-step">02</span><div><strong>Show your skills</strong><small>Role-based assessments</small></div><ArrowUpRight size={19}/></Link>
    <Link href="/jobs" className="panel-item"><span className="circle-step">03</span><div><strong>Discover work</strong><small>{official?official.toLocaleString('en-NG')+' official job listings':'Browse employer listings'}</small></div><ArrowUpRight size={19}/></Link>
   </div>
   <div className="panel-bottom"><span className="pin-dot"/> Nigeria-first · Worldwide opportunities</div>
  </motion.div>
 </div></section>
 <div className="intro-strip"><div className="wrap intro-strip-inner"><span>Your skills. Your proof. Your opportunity.</span><Link href="#how">How it works <ArrowDown size={15}/></Link></div></div>
 <section id="how" className="wrap landing-section">
  <div className="landing-heading"><p className="eyebrow">HOW IT WORKS</p><h2>From skills to a next step.</h2></div>
  <div className="step-grid">{steps.map(({title,copy,icon:Icon},index)=><motion.article key={title} initial={reduce?false:{opacity:0,y:10}} whileInView={{opacity:1,y:0}} viewport={{once:true,amount:0.25}} transition={{duration:0.33,delay:reduce?0:index*0.07}}><div><Icon size={23}/><span>0{index+1}</span></div><h3>{title}</h3><p>{copy}</p></motion.article>)}</div>
 </section>
 <section id="opportunities" className="landing-audiences"><div className="wrap landing-section">
  <div className="landing-heading"><p className="eyebrow">OPPORTUNITIES</p><h2>What are you looking for?</h2></div>
  <div className="audience-options" aria-label="Ways to use SkillBridge">{audiences.map((item,index)=><button key={item.id} type="button" className={selected===index?'active':''} aria-pressed={selected===index} onClick={()=>select(index)}>{item.tab}</button>)}</div>
  <AnimatePresence mode="wait" initial={false}><motion.div key={active.id} className="audience-content" initial={{opacity:reduce?1:0,x:reduce?0:5}} animate={{opacity:1,x:0}} exit={{opacity:reduce?1:0}} transition={{duration:0.18}}><div><h3>{active.title}</h3><p>{active.body}</p><Link href={active.link} className="btn primary">{active.action} <ArrowUpRight size={17}/></Link></div><span className="audience-art" aria-hidden="true"><Scene size={62} strokeWidth={1.15}/></span></motion.div></AnimatePresence>
 </div></section>
 <section className="wrap landing-section proof-section"><div className="landing-heading"><p className="eyebrow">VERIFIABLE CREDENTIALS</p><h2>Give people proof they can check.</h2><p>Earn a credential by meeting the standard for an assessment. Share it as a link or QR code.</p><Link href="/verify" className="text-link">Verify a credential <ArrowUpRight size={17}/></Link></div><ul className="proof-list"><li><Check size={18}/> Public status and credential ID</li><li><Check size={18}/> Linked to a completed assessment</li><li><Check size={18}/> Your profile stays private until you publish it</li></ul></section>
 <section className="landing-divider"><div className="wrap landing-section faq"><div><p className="eyebrow">FAQs</p><h2>Before you get started.</h2></div><div>{[
  ['What happens after I create an account?','Set up your profile and choose your target field. Your workspace shows the assessments available for that field and helps you find relevant jobs.'],
  ['Can I apply for work outside software?','Yes. You can search across fields including operations, finance, marketing, health, and education. Available listings depend on the employer sources we can verify.'],
  ['Can I take an assessment without a microphone?','Yes. You can type your interview answers. Browser transcription is optional and requires your consent.'],
  ['How are job listings verified?','We import listings from official employer boards that provide public feeds. External roles link back to their original application pages.'],
 ].map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div></div></section>
 <section className="wrap cta"><div><h2>Ready to make your next move?</h2><p>Start with a profile and a target role.</p></div><Link href={action} className="btn primary">{signed?'Open workspace':'Get started'} <Play size={15}/></Link></section>
 </>
}
