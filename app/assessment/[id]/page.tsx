import Link from 'next/link'
import { notFound,redirect } from 'next/navigation'
import { ArrowRight, BadgeCheck } from 'lucide-react'
import { ActionForm } from '@/components/forms'
import { QuizAttempt } from '@/components/quiz-attempt'
import { assessmentMinutes } from '@/lib/assessment-timing'
import { PASSING_SCORE, restorePassedCredentials } from '@/lib/assessment'
import type { Question } from '@/lib/catalog'
import { Area, Back, Card, date, Shell, Title } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { row, serverTime } from '@/lib/db'
import type { InterviewTurn } from '@/lib/interview'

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
 const quiz=attempt.template.startsWith('quiz-')
 const running=attempt.status==='In progress'
 if(running&&!quiz)redirect('/assessments')
 const transcript=attempt.format==='Interview'?JSON.parse(attempt.answers) as InterviewTurn[]:[]
 const timeLeft=attempt.expires_at?Number(attempt.expires_at)-serverTime():null
 const expired=attempt.status==='Expired'||(running&&timeLeft!==null&&timeLeft<=0)
 const started=running&&!expired&&Boolean(attempt.agreed_at)
 const questions=started?(JSON.parse(attempt.snapshot) as Question[]).map(({prompt,options})=>({prompt,options:options!})):[]
 const graded=quiz&&!running?JSON.parse(attempt.answers) as {coding?:{passed:number;total:number}}:null
 const passed=attempt.status==='Complete'&&Number(attempt.score)>=PASSING_SCORE
 if(passed)await restorePassedCredentials(user.id)
 const credential=row('SELECT id FROM credentials WHERE attempt=? AND revoked IS NULL',id)
 return <Shell user={user} active="assessments">
  <Back href="/assessments" label="Back to assessments"/>
  <Title eyebrow={attempt.skill.toUpperCase()} title={attempt.title} description={expired?'Time is up for this attempt.':running?(started?'Your score appears on submission.':'Read the instructions before you begin.'):attempt.status}/>
  {expired?<Card title="Assessment time has ended"><Link className="btn primary" href="/assessments">Back to assessments</Link></Card>:running?(started?<QuizAttempt id={id} questions={questions} technical={attempt.template==='quiz-software'} timeLeft={timeLeft}/>:<Card title="Before you begin">
   <ol className="quiz-instructions">
    <li>You have {assessmentMinutes(attempt.template)} minutes once you start. Your answers are submitted when time runs out if you remain on this page.</li>
    <li>Choose one answer for each question.</li>
    <li>Work independently and stay on this page until you submit.</li>
    {attempt.template==='quiz-software'&&<li>Write your own JavaScript solution directly in the editor.</li>}
    <li>Submit when you’re ready. You’ll see your results immediately.</li>
   </ol>
   <ActionForm action="accept-assessment" id={id} button="Start assessment">
    <label className="checkbox"><input type="checkbox" name="agreement" required/> I’ve read the instructions and agree to follow them.</label>
   </ActionForm>
  </Card>):<>
   <Card icon={BadgeCheck} title={attempt.score!==null?'Score · '+attempt.score+'%':attempt.status} description={attempt.finished?'Submitted '+date(attempt.finished):undefined}>
    {attempt.status==='Awaiting review'&&<p>Your submission is ready for a human reviewer. We’ll notify you when feedback is available.</p>}
    {graded?.coding&&<p>Code tests passed · {graded.coding.passed} of {graded.coding.total}</p>}
    {passed&&<div className="button-row"><Link className="btn primary" href="/jobs">Browse jobs</Link><Link className="btn outline" href="/marketplace?gigs=1">Browse gigs</Link></div>}
    {credential&&<div className="button-row"><Link className="btn primary" href={'/credentials/'+credential.id}>Preview certificate</Link><Link className="btn outline" href={'/verify/'+credential.id}>Verify credential <ArrowRight size={16}/></Link></div>}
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
