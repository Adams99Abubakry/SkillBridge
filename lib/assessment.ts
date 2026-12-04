import { id, notify, run, type RecordRow } from './db'

export function issue(attempt:RecordRow,name:string,value:number){
  if(value<80) return
  const credential=id()
  const result=run('INSERT OR IGNORE INTO credentials(id,owner,attempt,name,skill,level,score,issued) VALUES(?,?,?,?,?,?,?,?)',credential,attempt.owner,attempt.id,name,attempt.skill,attempt.level,value,Date.now())
  if(result.changes) notify(attempt.owner,'You earned a '+attempt.skill+' credential.','/verify/'+credential)
}
