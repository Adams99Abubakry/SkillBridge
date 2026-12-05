import { row } from './db'

export const identityDocuments={
 passport:'Passport',
 'national-id':'National ID card',
 'driver-license':'Driver’s licence',
} as const

export const IDENTITY_RETENTION_DAYS=14
export const identityParts=['document','front','pose'] as const
export type IdentityPart=typeof identityParts[number]

export function identityCheck(owner:string){
 return row('SELECT * FROM identity_checks WHERE owner=?',owner)
}

export function identityStatus(owner:string){
 const result=row(`SELECT COUNT(*) AS document,MAX(face_verified) AS face FROM (
  SELECT i.face_verified FROM identity_checks i JOIN profiles p ON p.id=i.owner
  WHERE i.owner=? AND i.status='verified' AND i.name=p.name
  UNION ALL SELECT s.face_verified FROM identity_provider_sessions s JOIN profiles p ON p.id=s.owner
  WHERE s.owner=? AND s.status='verified' AND s.name=p.name)`,owner,owner)
 return {document:Boolean(result?.document),face:Boolean(result?.face)}
}

export function hasReviewEvidence(checkId:string){
 return Boolean(row('SELECT 1 AS found FROM identity_evidence WHERE check_id=?',checkId))
}

export function awaitingIdentityReview(check:ReturnType<typeof identityCheck>,now:number){
 return Boolean(check&&Number(check.expires)>now&&(check.status==='pending'||(check.status==='verified'&&!check.face_verified&&hasReviewEvidence(check.id))))
}

export function reviewerAvailable(owner:string){
 return Boolean(row("SELECT 1 AS found FROM users WHERE role='admin' AND id<>? LIMIT 1",owner))
}

export const identityReasons={
 document:'The ID could not be verified. Use a clear image of a valid government-issued photo ID.',
 name:'The name on the ID does not match the profile name.',
 face:'The camera selfies did not clearly match the ID photo.',
 pose:'The camera captures did not show the requested head turn clearly.',
} as const
