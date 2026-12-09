import { timingSafeEqual } from 'node:crypto'
import { expireIdentityEvidence } from '@/lib/identity-retention'
import { syncJobs } from '@/lib/job-feeds'
import { deliverQueuedEmails,queueFridayReminder,queueMilestoneReminders } from '@/lib/email-delivery'
export const maxDuration=60
export async function GET(request:Request){
 const secret=process.env.CRON_SECRET
 const actual=request.headers.get('authorization')||''
 const expected='Bearer '+secret
 if(!secret||actual.length!==expected.length||!timingSafeEqual(Buffer.from(actual),Buffer.from(expected)))return new Response('Unauthorized',{status:401})
 const email=queueFridayReminder().catch(()=>console.error('Friday email queue deferred')).then(()=>queueMilestoneReminders()).then(()=>deliverQueuedEmails(35)).catch(()=>console.error('Email delivery deferred'))
 try{
  await expireIdentityEvidence().catch(()=>console.error('Identity cleanup deferred'))
  const checked=await syncJobs()
  await email
  return Response.json({checked})
 }
 catch{await email;return new Response('Sync deferred',{status:503})}
}
