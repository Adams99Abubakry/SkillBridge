import { randomInt } from 'node:crypto'
import { extraRoleQuestions,extraSharedQuestions,additionalRoleQuestions,additionalSharedQuestions } from './quiz-question-bank'
import { careers } from './careers'
import { catalog,type Question } from './catalog'

const roles:Record<string,string[][]>={
 operations:[
  ['Two teams keep missing the same handoff. What should you change first?','Define an owner, due time, and acceptance criteria for the handoff.','Add a second weekly meeting.','Increase the overall project deadline.'],
  ['A request has no clear priority. What information should you collect?','The impact, deadline, and dependencies.','The requester’s job title only.','The number of people copied on the request.'],
  ['How would you tell if a new checklist helped?','Compare missed steps before and after a pilot.','Count how many pages the checklist has.','Estimate based only on the first day.'],
 ],
 sales:[
  ['A customer disputes an unexpected charge. What is the best first step?','Acknowledge the concern and verify the account and transaction.','Promise a refund before checking the record.','Refer them to a public discussion thread.'],
  ['A customer asks for a delivery date you cannot confirm. What should you do?','Give a time for your next update and check with the owner.','Guess the most likely date.','Wait until the customer follows up.'],
  ['What belongs in a handover for an unresolved case?','The issue, actions taken, next owner, and follow-up time.','The original subject line alone.','A copy of unrelated customer records.'],
 ],
 finance:[
  ['A bank reconciliation has an unexplained difference. What should you do first?','Trace unmatched entries to source records and check timing.','Post an adjustment to force a match.','Remove the largest unmatched item.'],
  ['Which practice strengthens control over vendor payments?','Have a different person approve payments and verify bank-detail changes.','Let the requester create and approve each payment.','Use one shared account for all approvals.'],
  ['Which item makes a correction auditable?','The original entry, source evidence, reason, and reviewer.','A new total without the original entry.','A verbal explanation with no record.'],
 ],
 marketing:[
  ['An event campaign gets clicks but few registrations. What should you inspect first?','The signup funnel, audience match, and mobile form friction.','The size of the company logo.','The number of posts published last year.'],
  ['How do you compare two email subject lines fairly?','Split a comparable audience randomly and keep other variables fixed.','Send the new subject to repeat customers only.','Compare each version using a different success metric.'],
  ['Which metric best measures an event signup campaign?','Completed registrations from the intended audience.','The number of creative drafts.','Total followers across unrelated channels.'],
 ],
 education:[
  ['A group struggles with a new topic. What is the most useful next step?','Run a brief check to identify which prerequisite is missing.','Repeat the lesson unchanged.','Skip the topic for everyone.'],
  ['Which is a measurable learning objective?','Learners can identify three common sources of sampling bias.','Learners will appreciate the topic.','The trainer will cover the material.'],
  ['How can you make instructional material more accessible?','Provide captions and text alternatives and test keyboard navigation.','Use color alone to indicate correct answers.','Share every instruction as a photograph.'],
 ],
 health:[
  ['A service user requests a copy of a sensitive record. What should staff do first?','Verify identity and use the authorized records procedure.','Send it to the first email in the message.','Post it in the scheduling group.'],
  ['A clinic has recurring missed appointments. What should the scheduling team examine?','Booking and reminder records plus barriers reported by patients.','Only the busiest appointment slot.','Personal details unrelated to attendance.'],
  ['A concern exceeds your authority. What is the appropriate action?','Escalate it to the designated professional and document the handover.','Handle it alone to save time.','Leave it undocumented until the next meeting.'],
 ],
 trades:[
  ['An inspection finds a recurring equipment fault. What comes first?','Follow the site’s safety procedure and report the fault.','Restart equipment repeatedly to find the pattern.','Remove safety controls to inspect more quickly.'],
  ['Which handover helps the next maintenance shift?','Equipment ID, observed symptoms, controls applied, and next actions.','The shift end time by itself.','A guess recorded as a confirmed cause.'],
  ['How should you test a proposed remedy?','Use the approved procedure and compare documented results against acceptance criteria.','Declare success after one unrecorded observation.','Change several variables without recording them.'],
 ],
 design:[
  ['People abandon a public service form. Where should research start?','Observe representative users completing the form and review where they leave.','Redesign the color palette first.','Survey only colleagues who built it.'],
  ['How should a form present an invalid answer?','Identify the field and explain the fix in text near it.','Show a red outline with no description.','Clear the entire form.'],
  ['What is the best way to compare two prototypes?','Use the same realistic tasks and compare completion and recurring friction.','Ask which version looks newer.','Use different tasks and compare raw completion times.'],
 ],
}
const shared=[
 ['Two reports disagree about the same metric. What should you confirm first?','Definitions, input data, and reporting periods.','Which author has more seniority.','Which report has the most recent filename.'],
 ['A decision must be handed to another team. What record makes it actionable?','The decision, rationale, owner, and next deadline.','A list of meeting attendees only.','An informal note with no next action.'],
 ['How can you assess a process change before expanding it?','Run a limited pilot with a baseline and a defined success measure.','Apply it everywhere and measure last.','Ask only advocates if it succeeded.'],
]
function shuffle<T>(items:T[]){
 const copy=[...items]
 for(let i=copy.length-1;i>0;i--){
  const j=randomInt(i+1)
  ;[copy[i],copy[j]]=[copy[j],copy[i]]
 }
 return copy
}
function makeQuestion([prompt,correct,...alternatives]:string[]):Question{
 return {prompt,options:[correct,...alternatives],answer:0,explanation:correct}
}
export const QUIZ_QUESTION_COUNT=30

export function roleQuizTemplates(){
 return careers.map(role=>({
  id:'quiz-'+role.id,skill:role.skill,level:'Foundation',format:'Quiz',
  title:role.label+' skills assessment',
  detail:role.id==='software'?`Answer ${QUIZ_QUESTION_COUNT} multiple-choice questions and complete a JavaScript challenge. Get your grade immediately.`:`Answer ${QUIZ_QUESTION_COUNT} multiple-choice questions and get your grade immediately.`,
  questions:[
   ...(role.id==='software'||role.id==='data'
    ?catalog.find(item=>item.id===(role.id==='software'?'javascript':'data'))!.questions
    :roles[role.id].map(makeQuestion)),
   ...extraRoleQuestions[role.id].map(question=>makeQuestion(question.split('|'))),
   ...additionalRoleQuestions[role.id].map(question=>makeQuestion(question.split('|'))),
   ...shared.map(makeQuestion),
   ...extraSharedQuestions.map(question=>makeQuestion(question.split('|'))),
   ...additionalSharedQuestions.map(question=>makeQuestion(question.split('|'))),
  ],
 }))
}
export function quizSnapshot(questions:Question[]){
 const commonCount=shared.length+extraSharedQuestions.length+additionalSharedQuestions.length
 const roleCount=questions.length-commonCount
 const selected=roleCount>=18?[...shuffle(questions.slice(0,roleCount)).slice(0,18),...shuffle(questions.slice(roleCount)).slice(0,12)]:questions
 return shuffle(selected).slice(0,QUIZ_QUESTION_COUNT).map(question=>{
  const correct=question.options![question.answer!]
  const options=shuffle(question.options!)
  return {...question,options,answer:options.indexOf(correct)}
 })
}
