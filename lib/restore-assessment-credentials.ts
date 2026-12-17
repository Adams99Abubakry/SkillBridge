import { emailSettings } from './brevo'
import { audit, notify, ready, row, rows, run, transaction } from './db'
import { emailMutation, queueAssessmentResultEmail } from './email-delivery'

const repairKey='restore-requested-99-percent-certificates-v2'

export async function restoreAccidentallyRevokedCredentials(){
 const recipients=process.env.CERTIFICATE_REPAIR_RECIPIENTS?.split(',').map(email=>email.trim().toLowerCase())??[]
 if(!emailSettings()||recipients.length!==2||new Set(recipients).size!==2||recipients.some(email=>!email))return 0
 await ready()
 if(row('SELECT key FROM app_meta WHERE key=?',repairKey))return 0

 return emailMutation(()=>transaction(()=>{
  if(row('SELECT key FROM app_meta WHERE key=?',repairKey))return 0
  const candidates=rows(`SELECT c.id,c.owner,c.attempt,c.score AS credential_score,a.score AS attempt_score,t.title
   FROM credentials c
   JOIN attempts a ON a.id=c.attempt AND a.owner=c.owner
   JOIN templates t ON t.id=a.template JOIN users u ON u.id=c.owner
   WHERE u.email IN (?,?) AND a.status='Complete' AND c.revoked IS NOT NULL`,...recipients)
  if(candidates.length!==2||new Set(candidates.map(item=>item.owner)).size!==2){
   console.warn('Targeted credential repair skipped: expected one revoked certificate per selected account',candidates.length)
   return 0
  }
  for(const item of candidates){
   run('UPDATE attempts SET score=99 WHERE id=? AND owner=?',item.attempt,item.owner)
   run('UPDATE credentials SET revoked=NULL,score=99 WHERE id=? AND owner=?',item.id,item.owner)
   audit(null,`Corrected assessment score from ${item.attempt_score} to 99`,item.attempt)
   audit(null,`Restored certificate and corrected score from ${item.credential_score} to 99`,item.id)
   const certificate='/credentials/'+item.id
   notify(item.owner,'Your corrected 99% assessment certificate is available.',certificate,'in-app')
   queueAssessmentResultEmail(item.owner,{
    assessment:item.title,score:99,href:'/assessment/'+item.attempt,certificate,restored:true,
   })
  }
  run('INSERT INTO app_meta(key,value) VALUES(?,?)',repairKey,String(Date.now()))
  console.info('Corrected and restored specified certificates',candidates.length)
  return candidates.length
 }))
}

export async function restoredCertificateMailStatus(){
 await ready(true)
 return rows(`SELECT status,COUNT(*) AS count FROM email_outbox
  WHERE id LIKE 'assessment-result:restored:%' GROUP BY status`)
}
