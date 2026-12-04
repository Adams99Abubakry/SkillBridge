import { randomInt } from 'node:crypto'
import type { Question } from './catalog'
import { id, notify, run, type RecordRow } from './db'

export function shuffle<T>(input:T[]){
  const values=[...input]
  for(let i=values.length-1;i>0;i--){
    const j=randomInt(i+1)
    ;[values[i],values[j]]=[values[j],values[i]]
  }
  return values
}
export function snapshot(questions:Question[]){
  return shuffle(questions.map(question=>{
    if(!question.options) return question
    const options=shuffle(question.options)
    return {...question,options,answer:options.indexOf(question.options[question.answer!])}
  }))
}
export function grade(questions:Question[],answers:string[]){
  const feedback=questions.map((question,index)=>({
    prompt:question.prompt,
    correct:answers[index]===String(question.answer),
    explanation:question.explanation
  }))
  return {score:Math.round(100*feedback.filter(item=>item.correct).length/questions.length),feedback}
}
export function issue(attempt:RecordRow,name:string,value:number){
  if(value<80) return
  const credential=id()
  const result=run('INSERT OR IGNORE INTO credentials(id,owner,attempt,name,skill,level,score,issued) VALUES(?,?,?,?,?,?,?,?)',credential,attempt.owner,attempt.id,name,attempt.skill,attempt.level,value,Date.now())
  if(result.changes) notify(attempt.owner,'You earned a '+attempt.skill+' credential.','/verify/'+credential)
}
export function followUp(answer:string,index:number,previous:string){
  if(/\b(repeat|say it again)\b/i.test(answer)) return previous
  if(index===2){
    if(/allsettled/i.test(answer)) return 'You mentioned Promise.allSettled. How would you display a successful response alongside a failed one, and what should the retry button retry?'
    if(/promise\.all/i.test(answer)) return 'What happens when one request rejects inside Promise.all? How would you preserve results that already succeeded?'
    return 'Let’s make that concrete. If the profile request succeeds and the notifications request fails, what would the user see?'
  }
  if(/retry/i.test(answer)) return 'How would you prevent a retry from overwriting newer data or triggering a duplicate update?'
  return 'What test would you write to show that a partial failure is handled correctly? Describe the inputs and expected output.'
}
