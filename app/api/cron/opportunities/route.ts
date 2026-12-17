import { restoreAccidentallyRevokedCredentials } from '@/lib/restore-assessment-credentials'
import { timingSafeEqual } from 'node:crypto'
import { expireIdentityEvidence } from '@/lib/identity-retention'
import { syncJobs } from '@/lib/job-feeds'
import { deliverQueuedEmails,queueDailyJobsDigest,queueExistingAssessmentResults,queueFridayReminder,queueMilestoneReminders } from '@/lib/email-delivery'
export const maxDuration=120
export async function GET(request:Request){
 const secret=process.env.CRON_SECRET
 const actual=request.headers.get('authorization')||''
 const expected='Bearer '+secret
 if(!secret||Buffer.byteLength(actual)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(actual),Buffer.from(expected)))return new Response('Unauthorized',{status:401})

 const restoredCertificates=await restoreAccidentallyRevokedCredentials().catch(()=>{console.error('Credential restoration deferred');return null})
 const assessmentCatchUp=await queueExistingAssessmentResults().catch(()=>{console.error('Assessment result catch-up deferred');return null})
 await expireIdentityEvidence().catch(()=>console.error('Identity cleanup deferred'))
 const checked=await syncJobs().catch(()=>null)
 const queued=await queueDailyJobsDigest().catch(()=>{console.error('Daily jobs digest deferred');return null})
 await queueFridayReminder().catch(()=>console.error('Friday email queue deferred'))
 await queueMilestoneReminders().catch(()=>console.error('Milestone email queue deferred'))
 const delivered=await deliverQueuedEmails(170).catch(()=>{console.error('Email delivery deferred');return false})
 return Response.json({checked,queued,assessmentCatchUp,restoredCertificates},{status:checked===null||queued===null||assessmentCatchUp===null||restoredCertificates===null||delivered===false?503:200})
}
