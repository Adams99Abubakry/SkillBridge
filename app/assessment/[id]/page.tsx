import Link from 'next/link'
import { notFound,redirect } from 'next/navigation'
import { ArrowRight, BadgeCheck } from 'lucide-react'
import { ActionForm } from '@/components/forms'
import { VoiceInterview } from '@/components/voice-interview'
import { Area, Back, Card, date, Shell, Title } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { row } from '@/lib/db'
import type { InterviewPrompt,InterviewTurn } from '@/lib/interview'

const reviewText={
 supported:'Supports the skill check',
 contradicted:'Potential conflict with the skill check',
 incomplete:'More evidence needed',
 unavailable:'Awaiting review',
}

export default async function Assessment({params}:{params:Promise<{id:string}>}){
 const [user,{id}]=await Promise.all([requireUser(),params])
 const attempt=row('SELECT a.*,t.title,t.skill,t.level,t.format FROM attempts a JOIN templates t ON a.template=t.id WHERE a.id=? AND a.owner=?',id,user.id)
 if(!attempt)notFound()
 const voice=attempt.template.startsWith('voice-')
 const running=attempt.status==='In progress'
 if(running&&!voice)redirect('/assessments')
 const transcript=attempt.format==='Interview'?JSON.parse(attempt.answers) as InterviewTurn[]:[]
 const question=running?(JSON.parse(attempt.snapshot) as InterviewPrompt[]).at(-1):undefined
 const credential=row('SELECT id FROM credentials WHERE attempt=? AND revoked IS NULL',id)
 return <Shell user={user} active="assessments">
  <Back href="/assessments" label="Back to assessments"/>
  <Title eyebrow={voice?'VOICE ASSESSMENT':attempt.skill.toUpperCase()} title={attempt.title} description={running?'Take turns speaking with your interviewer.':attempt.status}/>
  {running&&question?<VoiceInterview id={id} initial={{prompt:question.prompt,turn:transcript.length,done:false}} name={user.name.split(' ')[0]} technical={attempt.template==='voice-software'}/>:<>
   <Card icon={BadgeCheck} title={attempt.score!==null?'Score · '+attempt.score+'%':attempt.status} description={attempt.finished?'Submitted '+date(attempt.finished):undefined}>
    {attempt.status==='Awaiting review'&&<p>Your submission is ready for a human reviewer. We’ll notify you when feedback is available.</p>}
    {credential&&<Link className="btn primary" href={'/verify/'+credential.id}>View your credential <ArrowRight size={16}/></Link>}
    {attempt.feedback&&(JSON.parse(attempt.feedback) as {prompt:string;correct?:boolean;explanation?:string}[]).map((item,index)=><div className="hiring-item" key={index}><strong>{item.prompt}</strong>{item.correct!==undefined&&<p>{item.correct?'Correct':'Needs improvement'}</p>}<p className="muted">{item.explanation}</p></div>)}
   </Card>
   {transcript.length>0&&<Card title="Your transcript">
    <p className="muted">Automated feedback reflects the transcript and can be imperfect. A reviewer makes the final assessment.</p>
    {transcript.map((answer,index)=><details key={index}><summary>Answer {index+1}{answer.judgment?' · '+reviewText[answer.judgment]:''}</summary><p><strong>{answer.prompt}</strong></p><p>{answer.answer}</p>{answer.code&&<pre className="submitted-code">{answer.code}</pre>}</details>)}
   </Card>}
   {attempt.status==='Complete'&&<Card title="Request human review">{attempt.review?<p>{attempt.review.startsWith('Resolved: ')?'Your appeal has been reviewed.':'Your appeal is awaiting review.'}</p>:<ActionForm action="appeal" id={id} button="Submit an appeal"><Area label="What should the reviewer check?" name="detail" required/></ActionForm>}</Card>}
  </>}
 </Shell>
}
