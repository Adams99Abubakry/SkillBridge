import { createHmac,timingSafeEqual } from 'node:crypto'
import { audit,notify,ready,row,run,StateConflict,transaction,withMutation } from './db'
import { catalogOnly } from './hosting'

const api='https://verification.didit.me/v3/'

export class DiditError extends Error {
 constructor(readonly code:string,readonly publicMessage:string){super(publicMessage)}
}

export function diditRequestError(status:number,body:unknown){
 const data=body&&typeof body==='object'?body as Record<string,unknown>:{}
 const detail=typeof data.detail==='string'?data.detail:''
 if(status===401)return new DiditError('invalid_key','Didit rejected the Live API key. Check the Production key in Vercel.')
 if(status===403)return new DiditError('permission_denied','Didit denied access. Confirm the key and workflow belong to the same Live application and the key can create sessions.')
 if(status===429)return new DiditError('rate_limited','Didit is receiving too many requests. Wait a moment and try again.')
 if(status===400){
  if(data.workflow_id)return new DiditError('invalid_workflow','Didit could not find this workflow. Use the ID of the published Live Basic KYC workflow.')
  if(data.callback)return new DiditError('invalid_callback','Didit rejected the return URL. Allow the SkillBridge production domain in the Didit application settings.')
  if(/credit|balance|top up/i.test(detail))return new DiditError('credits','Didit reported insufficient live credit.')
  if(data.portrait_image)return new DiditError('missing_portrait','This Didit workflow expects a stored face photo. Use Live Basic KYC with ID Verification before Face Match.')
  if(data.vendor_data)return new DiditError('session_rejected','Didit could not start a verification for this account.')
 }
 return new DiditError('http_'+status,'The identity service could not start verification. Try again later.')
}
const uuid=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const approved=(value:unknown)=>typeof value==='string'&&value.toLowerCase()==='approved'
// Require every name component, while allowing document surname-first ordering.
const nameKey=(value:string)=>value.normalize('NFKC').toLowerCase()
 .replace(/[‘’]/g,"'").replace(/[‐‑]/g,'-').trim().split(/[\s,]+/).sort().join(' ')
export const diditEnabled=()=>!catalogOnly&&Boolean(process.env.DIDIT_API_KEY&&process.env.DIDIT_WORKFLOW_ID&&process.env.PUBLIC_APP_URL)
export const providerSession=(owner:string)=>row('SELECT * FROM identity_provider_sessions WHERE owner=?',owner)

type Step={status?:string;full_name?:string;first_name?:string;last_name?:string}
type Decision={
 session_id?:string;vendor_data?:string;workflow_id?:string;session_kind?:string;status?:string;
 id_verifications?:Step[];liveness_checks?:Step[];face_matches?:Step[];
}
export function evaluateIdentity(decision:Decision,expected:{session:string;owner:string;workflow:string;name:string}){
 if(decision.session_id!==expected.session||decision.vendor_data!==expected.owner||decision.workflow_id!==expected.workflow||decision.session_kind!=='user')throw new Error('Identity decision does not match the application session')
 const status=decision.status?.toLowerCase()
 const finished=['declined','expired','abandoned','kyc expired','approved'].includes(status||'')
 const approvedIDs=decision.id_verifications?.filter(step=>approved(step.status))??[]
 const expectedName=nameKey(expected.name)
 const id=expectedName&&approvedIDs.find(step=>{
  const name=step.full_name?.trim()||
   (step.first_name?.trim()&&step.last_name?.trim()?step.first_name+' '+step.last_name:'')
  return name&&nameKey(name)===expectedName
 })
 if(id&&!['declined','expired','abandoned','kyc expired'].includes(status||'')){
  const faceVerified=Boolean(decision.liveness_checks?.some(step=>approved(step.status))&&decision.face_matches?.some(step=>approved(step.status)))
  return {status:'verified',reason:null,faceVerified}
 }
 return finished
  ?{status:'changes',reason:approvedIDs.length&&!id?'Enter your full name as it appears on your government ID.':'Didit did not approve this verification. Check your result or start a new check.',faceVerified:false}
  :{status:'pending',reason:null,faceVerified:false}
}

async function request(path:string,body?:object){
 const key=process.env.DIDIT_API_KEY?.trim()
 if(!key)throw new Error('Identity provider unavailable')
 const response=await fetch(api+path,{
  method:body?'POST':'GET',
  headers:{'x-api-key':key,...(body?{'Content-Type':'application/json'}:{})},
  ...(body?{body:JSON.stringify(body)}:{}),
  cache:'no-store',signal:AbortSignal.timeout(12000),
 })
 if(!response.ok)throw diditRequestError(response.status,await response.json().catch(()=>null))
 return response.json()
}

export async function startDidit(owner:string,name:string){
 const workflow=process.env.DIDIT_WORKFLOW_ID?.trim()
 if(!workflow||!uuid.test(workflow))throw new DiditError('workflow_format','The Live workflow ID in Vercel must be a workflow UUID.')
 const callback=new URL('/identity',process.env.PUBLIC_APP_URL)
 const result=await request('session/',{workflow_id:workflow,vendor_data:owner,callback:callback.href,callback_method:'both'})
 if(typeof result.session_id!=='string'||!uuid.test(result.session_id)||(result.session_kind!=null&&result.session_kind!=='user')||(result.workflow_id!=null&&result.workflow_id!==workflow)||(result.vendor_data!=null&&result.vendor_data!==owner))throw new DiditError('invalid_session','Didit returned an unexpected session. Check that the workflow is for identity verification.')
 const hosted=new URL(result.url)
 if(hosted.protocol!=='https:'||hosted.hostname!=='verify.didit.me'||hosted.username||hosted.password)throw new DiditError('invalid_hosted_url','Didit returned an unsupported verification URL.')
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
 await ready(true)
 const expected=row(`SELECT s.*,p.name AS profile_name FROM identity_provider_sessions s JOIN profiles p ON p.id=s.owner
  WHERE s.session_id=? AND s.status<>'withdrawn'`,sessionId)
 if(!expected||expected.name!==expected.profile_name)return
 const review=evaluateIdentity(await request('session/'+sessionId+'/decision/'),{
  session:sessionId,owner:expected.owner,workflow:process.env.DIDIT_WORKFLOW_ID?.trim()||'',name:expected.name,
 })
 // Restarted checks and profile changes must invalidate in-flight decisions.
 await withMutation(async()=>transaction(()=>{
  const previous=providerSession(expected.owner)
  const face=Number(review.faceVerified)
  const result=run(`UPDATE identity_provider_sessions SET status=?,face_verified=?,reason=?,changed=?
   WHERE session_id=? AND status<>'withdrawn' AND (status<>? OR face_verified<>? OR reason IS NOT ?)
   AND NOT (status='verified' AND ?='pending') AND name=? AND name=(SELECT name FROM profiles WHERE id=owner)`,
   review.status,face,review.reason,Date.now(),sessionId,review.status,face,review.reason,review.status,expected.name)
  if(result.changes)recordDecision(expected.owner,sessionId,review,previous)

 }))
 return review.status
}

function recordDecision(owner:string,sessionId:string,review:ReturnType<typeof evaluateIdentity>,previous:ReturnType<typeof providerSession>){
 audit(null,'Automated identity result: '+review.status,sessionId)
 if(review.status==='verified'&&previous?.status!=='verified')notify(owner,'Your photo ID was approved. Your public profile can now show a Verified User badge.','/identity')
 if(review.faceVerified&&!previous?.face_verified)notify(owner,'Your face verification is complete.','/identity')
}

async function locateDidit(owner:string,workflow:string){
 const query=new URLSearchParams({session_kind:'user',vendor_data:owner,workflow_id:workflow,limit:'10'})
 const data=await request('sessions/?'+query)
 if(!Array.isArray(data.results))throw new DiditError('invalid_list','Didit returned an unexpected session list.')
 return (data.results as Array<Decision&{created_at?:string}>)
  .filter(item=>item?.session_kind==='user'&&item.vendor_data===owner&&typeof item.session_id==='string'&&uuid.test(item.session_id))
  .sort((a,b)=>Date.parse(b.created_at||'')-Date.parse(a.created_at||''))[0]?.session_id
}

// Only adopt sessions whose full Didit decision binds this exact SkillBridge account and workflow.
export async function recheckDidit(owner:string,name:string,returnedSession?:string){
 await ready(true)
 const active=providerSession(owner)
 const recheckName=active?.status==='withdrawn'&&active.reason==='profile-name-changed'
 if(active?.status==='withdrawn'&&!recheckName)return 'withdrawn'
 if(active&&active.name===name&&!recheckName)return syncDiditDecision(active.session_id)

 const workflow=process.env.DIDIT_WORKFLOW_ID?.trim()||''
 if(!uuid.test(workflow))throw new DiditError('workflow_format','SkillBridge needs the published Live Didit workflow ID.')
 const callbackId=returnedSession&&uuid.test(returnedSession)?returnedSession:undefined
 const sessionId=active?.session_id||callbackId||await locateDidit(owner,workflow)
 if(!sessionId)return 'missing'
 let decision:Decision
 try{decision=await request('session/'+sessionId+'/decision/')}
 catch(error){
  if(error instanceof DiditError&&error.code==='http_404')return 'missing'
  throw error
 }
 if(decision.session_id!==sessionId||decision.vendor_data!==owner||decision.workflow_id!==workflow||decision.session_kind!=='user')return 'missing'
 const review=evaluateIdentity(decision,{session:sessionId,owner,workflow,name})
 for(let attempt=0;;attempt++){
  try{
   const linked=await withMutation(async()=>transaction(()=>{
    const current=providerSession(owner)
    if(current?.session_id!==active?.session_id||current?.changed!==active?.changed||
      row('SELECT name FROM profiles WHERE id=?',owner)?.name!==name)return false
    if(current){
     run('UPDATE identity_provider_sessions SET name=?,status=?,reason=?,face_verified=?,changed=? WHERE owner=?',
      name,review.status,review.reason,Number(review.faceVerified),Date.now(),owner)
    }else{
     run('INSERT INTO identity_provider_sessions(owner,session_id,name,status,reason,face_verified,changed) VALUES(?,?,?,?,?,?,?)',
      owner,sessionId,name,review.status,review.reason,Number(review.faceVerified),Date.now())
    }
    recordDecision(owner,sessionId,review,current)
    return true
   }))
   return linked?review.status:'pending'
  }catch(error){
   if(!(error instanceof StateConflict)||attempt>=2)throw error
   await new Promise(resolve=>setTimeout(resolve,100*(attempt+1)))
  }
 }
}

export function verifyDiditWebhook(raw:Buffer,headers:Headers){
 const key=process.env.DIDIT_WEBHOOK_SECRET
 const signature=headers.get('x-signature')||''
 const timestamp=Number(headers.get('x-timestamp'))
 if(!key||!/^[a-f0-9]{64}$/i.test(signature)||!Number.isSafeInteger(timestamp)||Math.abs(Date.now()/1000-timestamp)>300)return false
 const digest=createHmac('sha256',key).update(raw).digest()
 return timingSafeEqual(digest,Buffer.from(signature,'hex'))
}

export async function syncDiditDecision(sessionId:string) {
 for(let attempt=0;;attempt++){
  try{return await refreshDidit(sessionId)}
  catch(error){
   if(!(error instanceof StateConflict)||attempt>=2)throw error
   await new Promise(resolve=>setTimeout(resolve,100*(attempt+1)))
  }
 }
}
