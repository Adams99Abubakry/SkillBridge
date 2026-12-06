import Link from 'next/link'
import { BadgeCheck, ExternalLink, ScanFace } from 'lucide-react'
import { diditEnabled,providerSession } from '@/lib/didit'
import { identityStatus,awaitingIdentityReview,identityCheck,identityDocuments,identityReasons,IDENTITY_RETENTION_DAYS,reviewerAvailable } from '@/lib/identity'
import { rows,serverTime,type RecordRow } from '@/lib/db'
import { InstantIdentityStatus } from './instant-identity-status'
import { IdentityCapture } from './identity-capture'
import { ActionForm } from './forms'
import { Card,Select,Title } from './ui'

export function VerifiedUserBadge(){
 return <span className="identity-badge" title="Government photo ID approved"><BadgeCheck aria-hidden="true" size={17}/> Verified User</span>
}

export function VerificationBadges({owner}:{owner:string}){
 const status=identityStatus(owner)
 if(status.document&&status.face)return <span className="identity-badge identity-badge-blue" title="Photo ID and face verified">
  <BadgeCheck aria-hidden="true" size={20}/> Verified User
 </span>
 return status.document?<VerifiedUserBadge/>:null
}

export function Identity({user,returnSession}:{user:RecordRow;returnSession?:string}){
 const check=identityCheck(user.id)
 const provider=providerSession(user.id)
 const instant=diditEnabled()
 const status=identityStatus(user.id)
 const awaiting=awaitingIdentityReview(check,serverTime())
 const canCheck=Boolean(provider?.name===user.name&&provider.status!=='withdrawn'&&!provider.face_verified)
 const inProgress=canCheck&&provider?.status==='pending'
 const returning=Boolean(returnSession&&(!provider||returnSession===provider.session_id))
 return <>
  <Title eyebrow="ACCOUNT & TRUST" title="Identity verification" description="An approved government photo ID earns the Verified User badge. Face verification appears separately."/>
  <Card icon={ScanFace} title={status.document?'Government ID approved':awaiting?'ID review pending':'Verify your identity'}>
   {status.document&&<><div className="button-row"><VerificationBadges owner={user.id}/></div><p>Your verification status appears on your public profile. The blue check requires both ID and face approval.</p><Link className="text-link" href="/workspace-profile">Profile settings</Link></>}
   {awaiting&&<p>{status.document?'Your camera selfies are still awaiting review.':'A reviewer will check your photo ID and camera selfies. You’ll receive a notification when the ID is approved.'}</p>}
   {!awaiting&&!status.face&&<>
    {check?.reason&&<p className="notice">{identityReasons[check.reason as keyof typeof identityReasons]||'Please submit new evidence.'}</p>}
    {provider?.status==='changes'&&<p className="notice">{provider.reason}</p>}
    {instant?<>
     <p>Use the identity service to check your photo ID and verify your face with a live selfie.</p>
     {(inProgress||returning)&&<InstantIdentityStatus session={returnSession}/>}
     <div className="button-row">
      <ActionForm action="identity-instant-start" button={inProgress?'Continue secure verification':'Start instant verification'}/>
      <ActionForm action="identity-instant-refresh" button="Check verification status" kind="outline">{returning&&<input type="hidden" name="session" value={returnSession}/>}</ActionForm>
     </div>
    </>:<p className="notice">Instant verification is unavailable until the identity service is connected.</p>}
    {!instant&&reviewerAvailable(user.id)&&<details><summary>Request manual verification</summary>
     <p className="muted">Use a valid government photo ID with a name that matches your profile. Images are private, removed after review, and expire after {IDENTITY_RETENTION_DAYS} days.</p>
     <IdentityCapture/>
    </details>}
   </>}
   {(status.document||awaiting||inProgress)&&<details><summary>Withdraw identity verification</summary><p>This removes your pending submission and verification badges.</p><ActionForm action="identity-withdraw" button="Withdraw verification" kind="outline"/></details>}
  </Card>
 </>
}

export function IdentityReviewQueue({reviewer}:{reviewer:string}){
 const queue=rows(`SELECT i.*,p.name AS current_name FROM identity_checks i JOIN profiles p ON p.id=i.owner
  JOIN identity_evidence e ON e.check_id=i.id WHERE (i.status='pending' OR (i.status='verified' AND i.face_verified=0)) AND i.expires>? AND i.owner<>? ORDER BY i.created LIMIT 40`,serverTime(),reviewer)
 return <Card title="Identity review queue">
  {queue.length===0&&<p className="muted">There are no identity checks awaiting review.</p>}
  {queue.map(item=><div className="hiring-item" key={item.id}>
   <strong>{item.name}</strong><p>{identityDocuments[item.document as keyof typeof identityDocuments]} · Requested head turn {item.direction}</p>
   {item.current_name!==item.name&&<p className="notice error">The member changed their profile name. Request new evidence.</p>}
   <div className="button-row">{[['document','Open photo ID'],['front','Open first selfie'],['pose','Open head-turn selfie']].map(([kind,label])=>
    <a key={kind} target="_blank" rel="noopener noreferrer" className="btn outline small" href={'/api/identity/documents/'+item.id+'/'+kind}>{label}<ExternalLink size={13}/></a>
   )}</div>
   {item.current_name===item.name&&<ActionForm action="admin-identity" id={item.id} button={item.status==='verified'?'Approve face verification':'Approve photo ID'}>
    <input type="hidden" name="decision" value="verified"/>
    {item.status!=='verified'&&<label className="checkbox"><input type="checkbox" name="photo_id" value="yes" required/> I reviewed a legible, valid government photo ID and confirmed the name matches the profile.</label>}
    <label className="checkbox"><input type="checkbox" name="face_match" value="yes" required={item.status==='verified'}/> I compared the ID photo with both selfies and checked the requested head turn.</label>
   </ActionForm>}
   <details><summary>Request new evidence</summary><ActionForm action="admin-identity" id={item.id} button="Request new evidence" kind="outline">
    <input type="hidden" name="decision" value="changes"/>
    <Select label="Reason" name="reason" options={Object.entries(identityReasons).filter(([key])=>item.status!=='verified'||key==='face'||key==='pose')}/>
   </ActionForm></details>
  </div>)}
 </Card>
}
