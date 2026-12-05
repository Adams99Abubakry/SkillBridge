import { createHmac,timingSafeEqual } from 'node:crypto'
import { audit,notify,row,run,transaction,withMutation } from './db'
import { catalogOnly } from './hosting'

const url='https://verification.didit.me/v3/session/'
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const approved=(value:unknown)=>typeof value==='string'&&value.toLowerCase()==='approved'
const nameKey=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase()
export const diditEnabled=()=>!catalogOnly&&Boolean(process.env.DIDIT_API_KEY&&process.env.DIDIT_WORKFLOW_ID&&process.env.PUBLIC_APP_URL)
export const providerSession=(owner:string)=>row('SELECT * FROM identity_provider_sessions WHERE owner=?',owner)

type Step={status?:string;full_name?:string}
type Decision={
 session_id?:string;vendor_data?:string;workflow_id?:string;session_kind?:string;status?:string;
 id_verifications?:Step[];liveness_checks?:Step[];face_matches?:Step[];
}
export function evaluateIdentity(decision:Decision,expected:{session:string;owner:string;workflow:string;name:string}){
 if(decision.session_id!==expected.session||decision.vendor_data!==expected.owner||decision.workflow_id!==expected.workflow||decision.session_kind!=='user')throw new Error('Identity decision does not match the application session')
 const status=decision.status?.toLowerCase()
 const finished=['declined','expired','abandoned','kyc expired','approved'].includes(status||'')
 const id=decision.id_verifications?.find(step=>approved(step.status)&&typeof step.full_name==='string'&&nameKey(step.full_name)===nameKey(expected.name))
 if(id&&status!=='kyc expired'){
  const faceVerified=Boolean(decision.liveness_checks?.some(step=>approved(step.status))&&decision.face_matches?.some(step=>approved(step.status)))
  return {status:'verified',reason:null,faceVerified}
 }
 return finished
  ?{status:'changes',reason:'The service did not approve a photo ID that matches the profile name.',faceVerified:false}
  :{status:'pending',reason:null,faceVerified:false}
}

async function request(path:string,body?:object){
 const key=process.env.DIDIT_API_KEY
 if(!key)throw new Error('Identity provider unavailable')
 const response=await fetch(url+path,{
  method:body?'POST':'GET',
  headers:{'x-api-key':key,...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),
  cache:'no-store',signal:AbortSignal.timeout(12000),
 })
 if(!response.ok)throw new Error('Identity service returned HTTP '+response.status)
 return response.json()
}

export async function startDidit(owner:string,name:string){
 const workflow=process.env.DIDIT_WORKFLOW_ID
 const callback=new URL('/identity',process.env.PUBLIC_APP_URL)
 const result=await request('',{workflow_id:workflow,vendor_data:owner,callback:callback.href})
 if(typeof result.session_id!=='string'||!uuid.test(result.session_id)||result.session_kind!=='user'||result.workflow_id!==workflow||result.vendor_data!==owner)throw new Error('Invalid identity session')
 const hosted=new URL(result.url)
 if(hosted.protocol!=='https:'||hosted.hostname!=='verify.didit.me'||hosted.username||hosted.password)throw new Error('Invalid identity session URL')
 run(`INSERT INTO identity_provider_sessions(owner,session_id,name,status,reason,changed) VALUES(?,?,?,'pending',NULL,?)
      ON CONFLICT(owner) DO UPDATE SET session_id=excluded.session_id,name=excluded.name,
      status=CASE WHEN identity_provider_sessions.name=excluded.name AND identity_provider_sessions.status='verified' THEN 'verified' ELSE 'pending' END,
      face_verified=0,reason=NULL,changed=excluded.changed`,
      owner,result.session_id,name,Date.now())
 audit(owner,'Automated identity check started',result.session_id)
 return hosted.href
}

export async function refreshDidit(sessionId:string){
 if(!uuid.test(sessionId))return
 const expected=row(`SELECT s.*,p.name AS profile_name FROM identity_provider_sessions s JOIN profiles p ON p.id=s.owner
  WHERE s.session_id=? AND s.status<>'withdrawn'`,sessionId)
 if(!expected||expected.name!==expected.profile_name)return
 const review=evaluateIdentity(await request(sessionId+'/decision/'),{
  session:sessionId,owner:expected.owner,workflow:process.env.DIDIT_WORKFLOW_ID||'',name:expected.name,
 })
 // Restarted checks and profile changes must invalidate in-flight decisions.
 transaction(()=>{
  const face=Number(review.faceVerified)
  const result=run(`UPDATE identity_provider_sessions SET status=?,face_verified=?,reason=?,changed=?
   WHERE session_id=? AND status<>'withdrawn' AND (status<>? OR face_verified<>?)
   AND NOT (status='verified' AND ?='pending') AND name=(SELECT name FROM profiles WHERE id=owner)`,
   review.status,face,review.reason,Date.now(),sessionId,review.status,face,review.status)
  if(result.changes){
   audit(null,'Automated identity result: '+review.status,sessionId)
   if(review.status==='verified'&&expected.status!=='verified')notify(expected.owner,'Your photo ID was approved. Your public profile can now show a Verified User badge.','/identity')
   else if(review.faceVerified&&!expected.face_verified)notify(expected.owner,'Your face verification is complete.','/identity')
  }
 })
 return review.status
}

export function verifyDiditWebhook(raw:Buffer,headers:Headers){
 const key=process.env.DIDIT_WEBHOOK_SECRET
 const signature=headers.get('x-signature')||''
 const timestamp=Number(headers.get('x-timestamp'))
 if(!key||!/^[a-f0-9]{64}$/i.test(signature)||!Number.isSafeInteger(timestamp)||Math.abs(Date.now()/1000-timestamp)>300)return false
 const digest=createHmac('sha256',key).update(raw).digest()
 return timingSafeEqual(digest,Buffer.from(signature,'hex'))
}

export async function applyDiditWebhook(sessionId:string) {
 return withMutation(()=>refreshDidit(sessionId))
}
