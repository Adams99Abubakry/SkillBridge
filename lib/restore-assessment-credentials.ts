import { emailSettings } from './brevo'
import { audit, notify, ready, row, rows, run, transaction } from './db'
import { emailMutation, queueAssessmentResultEmail } from './email-delivery'

const repairKey='restore-accidentally-revoked-99-percent-certificates-v1'

export async function restoreAccidentallyRevokedCredentials(){
 if(!emailSettings())return 0
 await ready()
 if(row('SELECT key FROM app_meta WHERE key=?',repairKey))return 0

 return emailMutation(()=>transaction(()=>{
  if(row('SELECT key FROM app_meta WHERE key=?',repairKey))return 0
  const candidates=rows(`SELECT c.id,c.owner,c.attempt,t.title,u.email,
    (SELECT log.actor FROM audit log WHERE log.action='admin-revoke' AND log.target=c.id
     AND log.created BETWEEN c.revoked AND c.revoked+1000 ORDER BY log.created DESC LIMIT 1) AS actor
   FROM credentials c
   JOIN attempts a ON a.id=c.attempt AND a.owner=c.owner
   JOIN templates t ON t.id=a.template JOIN users u ON u.id=c.owner
   WHERE c.revoked IS NOT NULL AND c.score=99 AND a.score=99 AND a.status='Complete'
   AND EXISTS(SELECT 1 FROM audit log WHERE log.action='admin-revoke' AND log.target=c.id
    AND log.created BETWEEN c.revoked AND c.revoked+1000)`)
  if(candidates.length!==2||new Set(candidates.map(item=>item.owner)).size!==2||
   new Set(candidates.map(item=>item.email)).size!==2||!candidates[0].actor||candidates[0].actor!==candidates[1].actor){
   console.warn('99 percent credential repair skipped: expected two distinct users in the same administrator audit trail',candidates.length)
   return 0
  }
  for(const item of candidates){
   run('UPDATE credentials SET revoked=NULL WHERE id=?',item.id)
   audit(null,'Restored accidentally revoked credential',item.id)
   const certificate='/credentials/'+item.id
   notify(item.owner,'Your 99% assessment certificate is available again.',certificate,'in-app')
   queueAssessmentResultEmail(item.owner,{
    assessment:item.title,score:99,href:'/assessment/'+item.attempt,certificate,restored:true,
   })
  }
  run('INSERT INTO app_meta(key,value) VALUES(?,?)',repairKey,String(Date.now()))
  console.info('Restored accidentally revoked 99 percent certificates',candidates.length)
  return candidates.length
 }))
}
