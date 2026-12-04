import { careers } from './careers'

type Criterion = {question:string; evidence:string; probe:string}
const criterion=(question:string,evidence:string,probe:string):Criterion=>({question,evidence,probe})

const rubrics:Record<string,Criterion[]> = {
 operations:[
  criterion('What would you do first to find out why the team is missing deadlines?','The candidate reviews recent delayed work to identify where handoffs or bottlenecks happen.','Walk me through one late task. How would you find where it got stuck?'),
  criterion('How would you make ownership and deadlines clear across the team?','The candidate assigns each task an owner and records its due date and status in a shared tracker.','What information would a teammate need to tell whether a task is on track?'),
  criterion('How would you know the changes improved delivery?','The candidate compares on-time delivery before and after the process changes.','Which result would you track over the next few weeks?'),
 ],
 sales:[
  criterion('What would you say to the customer first?','The candidate acknowledges the customer’s concern and asks for information to verify the charge.','What would you say before you knew whether the charge was correct?'),
  criterion('What would you check before offering a resolution?','The candidate checks the billing records and policy before promising a refund or making a change.','How would you verify what happened and what you are allowed to offer?'),
  criterion('If you could not resolve it on that call, what would happen next?','The candidate escalates with relevant details and tells the customer when to expect an update.','How would you make sure the customer knows who is handling the issue and when they will hear back?'),
 ],
 finance:[
  criterion('How would you investigate the difference?','The candidate compares the ledger transactions against bank statements or original supporting documents.','Could you walk me through one transaction and explain what you would compare it against?'),
  criterion('What would you do before correcting the records?','The candidate documents the evidence and obtains approval before posting an adjustment.','How would someone reviewing your adjustment later know it was justified and approved?'),
  criterion('How would you prevent this type of discrepancy from recurring?','The candidate introduces regular reconciliations or an independent review to detect discrepancies early.','What repeatable control would catch a similar difference next month?'),
 ],
 marketing:[
  criterion('How would you find out why awareness is high but signups are low?','The candidate examines where people drop out between seeing the campaign and completing signup.','Which step in the signup journey would you investigate and why?'),
  criterion('What change would you try first?','The candidate proposes a targeted change based on audience feedback or signup friction.','Which specific change would you test for one audience segment?'),
  criterion('What would tell you your change worked?','The candidate compares signup conversion rates between the original and changed campaign.','What outcome would you compare, and what would be your baseline?'),
 ],
 education:[
  criterion('How would you find out what is holding learners back?','The candidate uses short formative assessments or learner feedback to identify gaps in understanding.','Give me an example of something you would ask learners to do before changing the lesson.'),
  criterion('How would you adapt the next lesson for different levels?','The candidate provides differentiated support or activities for learners at different levels.','What would learners who need more support do while the others continue learning?'),
  criterion('How would you check whether your changes helped?','The candidate assesses the same learning objective after the changes and compares the results.','What would learners be able to demonstrate if the change was effective?'),
 ],
 health:[
  criterion('How would you find out where booking and follow-up delays occur?','The candidate maps the scheduling process and reviews missed appointments or wait times to locate bottlenecks.','Pick one missed appointment and explain how you would trace what happened.'),
  criterion('What practical change would you suggest to improve attendance?','The candidate improves appointment reminders or helps patients reschedule through accessible channels.','How would your change help a patient who cannot make their assigned time?'),
  criterion('How would you make sure the change respects patient privacy?','The candidate limits the patient information shared and uses approved secure channels.','What information would you include in an appointment reminder, and why?'),
 ],
 trades:[
  criterion('What would you do when you first identify the recurring fault?','The candidate assesses immediate safety risks and isolates unsafe equipment before further work.','What would you check before allowing the equipment to stay in service?'),
  criterion('How would you investigate the underlying cause?','The candidate reviews fault history and checks the conditions that reproduce the failure.','Which records or measurements would help you distinguish a cause from a symptom?'),
  criterion('How would you confirm the fix and hand it over?','The candidate tests the repair under agreed conditions and documents the outcome for the next shift.','What would you record so another technician can verify the repair later?'),
 ],
 design:[
  criterion('How would you find out why people abandon the form?','The candidate combines form drop-off data with user research to identify barriers.','What would you ask a user to do, and what would you observe?'),
  criterion('What would you change first, and why?','The candidate prioritizes a specific barrier supported by research and considers accessibility.','Describe one change you would prototype and who it would help.'),
  criterion('How would you know your design worked better?','The candidate tests the revised form and measures completion or error rates against the original.','Which result would tell you the new form is easier to use?'),
 ],
 data:[
  criterion('How would you investigate why the teams report different results?','The candidate compares metric definitions, data sources, filters or time periods.','Give me one check you would run before choosing which number to use.'),
  criterion('How would you agree on a consistent version of the metric?','The candidate aligns stakeholders on a shared definition and documents the source and calculation.','What should the shared definition include so someone else can reproduce it?'),
  criterion('How would you spot the problem early next time?','The candidate adds validation checks or monitoring to detect mismatches in the reporting pipeline.','What specific check would fail when the two reports start to diverge?'),
 ],
 software:[
  criterion('How would you triage the issue after the release?','The candidate uses logs, metrics or error reports to reproduce the errors and identify affected requests.','How would you narrow down which requests fail and under what conditions?'),
  criterion('How would you reduce the impact while investigating?','The candidate uses a rollback or feature flag to limit exposure while diagnosing the issue.','If the failures were affecting customers right now, what could you safely change immediately?'),
  criterion('How would you check the fix before rolling it out?','The candidate adds a regression test and verifies the fix in a limited rollout or staging environment.','Describe one test input and the result you would expect after the fix.'),
 ],
}

export type InterviewJudgment = 'supported'|'contradicted'|'incomplete'|'unavailable'
export type InterviewTurn = {prompt:string;answer:string;judgment?:InterviewJudgment;skillCheck?:string;code?:string}
export type InterviewCue = {prompt:string;turn:number;done:boolean}

export function interviewTemplates(){
 return careers.map(role=>({
  id:'voice-'+role.id,skill:role.skill,level:'Foundation',format:'Interview',
  title:role.label+' voice assessment',
  detail:'Talk through a workplace scenario. Your interviewer listens, follows up, and moves on when it has enough evidence.',
  duration:0,questions:[{prompt:role.scenario}],
 }))
}
export function interviewRubric(template:string){
 return rubrics[template.replace(/^voice-/,'')]||rubrics.software
}
export function interviewPrompt(template:string,variant:number){
 const role=careers.find(item=>'voice-'+item.id===template)
 const scenario=role?.scenario||careers.at(-1)!.scenario
 const setting=[
  'You have one colleague available to help.',
  'You need to explain your plan in a short team meeting.',
  'The people affected work in two different locations.',
  'Several records are incomplete.',
  'The team wants one concrete next step by tomorrow.',
 ][variant%5]
 return {prompt:scenario+' '+setting+' '+interviewRubric(template)[0].question,criterion:0,retry:false}
}
export type InterviewPrompt = {prompt:string;criterion:number;retry:boolean}
export function nextInterviewPrompt(template:string,current:InterviewPrompt,judgment:InterviewJudgment):InterviewPrompt|null{
 const rubric=interviewRubric(template)
 if(judgment!=='supported'&&!current.retry){
  const transition=judgment==='contradicted'?'Let’s revisit that approach.':'Can we make that more specific?'
  return {...current,retry:true,prompt:transition+' '+rubric[current.criterion].probe}
 }
 const nextIndex=current.criterion+1
 return nextIndex<rubric.length?{criterion:nextIndex,retry:false,prompt:'Thanks. '+rubric[nextIndex].question}:null
}
export const closingPrompt='That completes the voice assessment. Your answers have been saved for review.'
