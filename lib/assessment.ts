import { id, notify, row, run, type RecordRow } from './db'

export const PASSING_SCORE=80

export function hasPassedAssessment(owner:string){
 return Boolean(row("SELECT 1 AS found FROM attempts WHERE owner=? AND status='Complete' AND score>=? LIMIT 1",owner,PASSING_SCORE))
}

export function issue(attempt:RecordRow,name:string,value:number){
  if(value<PASSING_SCORE) return
  const credential=id()
  const result=run('INSERT OR IGNORE INTO credentials(id,owner,attempt,name,skill,level,score,issued) VALUES(?,?,?,?,?,?,?,?)',credential,attempt.owner,attempt.id,name,attempt.skill,attempt.level,value,Date.now())
  if(result.changes) notify(attempt.owner,'You earned a '+attempt.skill+' credential.','/verify/'+credential)
}
