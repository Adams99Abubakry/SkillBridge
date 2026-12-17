import { id, notify, ready, row, run, StateConflict, withMutation, type RecordRow } from './db'

export const PASSING_SCORE=80

export function hasPassedAssessment(owner:string){
 return Boolean(row("SELECT 1 AS found FROM attempts WHERE owner=? AND status='Complete' AND score>=? LIMIT 1",owner,PASSING_SCORE))
}

export function issue(attempt:RecordRow,name:string,value:number){
  if(value<PASSING_SCORE) return
  const credential=id()
  const result=run('INSERT OR IGNORE INTO credentials(id,owner,attempt,name,skill,level,score,issued) VALUES(?,?,?,?,?,?,?,?)',credential,attempt.owner,attempt.id,name,attempt.skill,attempt.level,value,Date.now())
  if(result.changes){
    notify(attempt.owner,'You earned a '+attempt.skill+' credential.','/verify/'+credential,'in-app')
    return credential
  }
}

export async function restorePassedCredentials(owner:string){
 const missing = `FROM attempts a
  JOIN templates t ON t.id=a.template JOIN profiles p ON p.id=a.owner
  WHERE a.owner=? AND a.status='Complete' AND a.score>=?
  AND NOT EXISTS(SELECT 1 FROM credentials c WHERE c.attempt=a.id)`
 if(!row('SELECT a.id '+missing+' LIMIT 1',owner,PASSING_SCORE))return
 for(let attempt=0;;attempt++){
  try{
   await withMutation(async()=>run(`INSERT OR IGNORE INTO credentials(id,owner,attempt,name,skill,level,score,issued)
    SELECT lower(hex(randomblob(16))),a.owner,a.id,p.name,t.skill,t.level,a.score,COALESCE(a.finished,a.created) ${missing}`,
   owner,PASSING_SCORE))
   await ready(true)
   return
  }catch(error){
   if(!(error instanceof StateConflict)||attempt>=2)throw error
  }
 }
}
