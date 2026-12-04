import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, BadgeCheck, ClipboardCheck } from 'lucide-react'
import { ActionForm, VoiceAnswer } from '@/components/forms'
import { Area, Back, Card, date, Shell, Title } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { serverTime, row } from '@/lib/db'
import type { Question } from '@/lib/catalog'
export default async function Assessment({params}:{params:Promise<{id:string}>}){
 const [user,{id}]=await Promise.all([requireUser(),params])
 const attempt=row('SELECT a.*,t.title,t.skill,t.level,t.format,t.duration FROM attempts a JOIN templates t ON a.template=t.id WHERE a.id=? AND a.owner=?',id,user.id)
 if(!attempt)notFound()
 const questions=JSON.parse(attempt.snapshot) as Question[]
 const transcript=attempt.format==='Interview'?JSON.parse(attempt.answers) as {prompt:string;answer:string}[]:[]
 const credential=row('SELECT id FROM credentials WHERE attempt=? AND revoked IS NULL',id)
 const elapsed=Number(attempt.duration)>0&&serverTime()>Number(attempt.created)+Number(attempt.duration)*1000
 const currentQuestion=questions.at(-1)!
 return <Shell user={user} active="assessments"><Back href="/assessments" label="Back to assessments"/><Title eyebrow={attempt.skill.toUpperCase()} title={attempt.title} description={attempt.format+' · '+attempt.level+' · '+attempt.status}/>
 {attempt.status==='In progress'?<Card icon={ClipboardCheck} title={attempt.format==='Interview'?'Interview':'Your assessment'}>
 {Number(attempt.duration)>0&&<p className="notice">Submit by {new Intl.DateTimeFormat('en-NG',{timeStyle:'medium',timeZone:'Africa/Lagos'}).format(new Date(Number(attempt.created)+Number(attempt.duration)*1000))} WAT.</p>}
 {elapsed?<ActionForm action="submit-assessment" id={id} button="Close expired attempt"/>:attempt.format==='Interview'?<>
 {transcript.length?<div className="transcript">{transcript.map((turn,index)=><div key={index}><strong>{turn.prompt}</strong><p>{turn.answer}</p></div>)}</div>:<p>Hello, {user.name.split(' ')[0]}. I’ll ask a scenario question and two follow-ups. You can type, use your microphone or return later to finish.</p>}
 <strong>{currentQuestion.prompt}</strong><ActionForm key={transcript.length} action="interview" id={id} button={transcript.length===2?'Finish interview':'Send answer'} arrow><VoiceAnswer prompt={currentQuestion.prompt}/></ActionForm></>:<ActionForm action="submit-assessment" id={id} button="Submit assessment" arrow>
 {questions.map((question,index)=>question.options?<fieldset key={index} className="question"><legend>{index+1}. {question.prompt}</legend>{question.options.map((option,optionIndex)=><label className="choice" key={option}><input type="radio" name={'q'+index} value={optionIndex} required/>{option}</label>)}</fieldset>:<Area key={index} label={question.prompt} name={'q'+index} required/>)}</ActionForm>}
 </Card>:<>
 <Card icon={BadgeCheck} title={attempt.score!==null?'Score · '+attempt.score+'%':attempt.status} description={attempt.finished?'Submitted '+date(attempt.finished):undefined}>
 {attempt.status==='Awaiting review'&&<p>Your submission is ready for a human reviewer. We’ll notify you when feedback is available.</p>}
 {credential&&<Link className="btn primary" href={'/verify/'+credential.id}>View your credential <ArrowRight size={16}/></Link>}
 {attempt.feedback&&(JSON.parse(attempt.feedback) as {prompt:string;correct?:boolean;explanation?:string}[]).map((item,index)=><div className="hiring-item" key={index}><strong>{item.prompt}</strong>{item.correct!==undefined&&<p>{item.correct?'Correct':'Needs improvement'}</p>}<p className="muted">{item.explanation}</p></div>)}
 {attempt.skill==='JavaScript'&&<a className="text-link" href="https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide" target="_blank" rel="noreferrer">Review the MDN JavaScript guide <ArrowRight size={16}/></a>}
 </Card>
 {transcript.length>0&&<Card title="Your transcript">{transcript.map((answer,index)=><div className="hiring-item" key={index}><strong>{answer.prompt}</strong><p>{answer.answer}</p></div>)}</Card>}
 {attempt.status==='Complete'&&<Card title="Request human review">{attempt.review?<p>{attempt.review.startsWith('Resolved: ')?'Your appeal has been reviewed.':'Your appeal is awaiting review.'}</p>:<ActionForm action="appeal" id={id} button="Submit an appeal"><Area label="What should the reviewer check?" name="detail" required/></ActionForm>}</Card>}</>}
 </Shell>
}
