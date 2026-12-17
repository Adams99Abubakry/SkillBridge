import { timingSafeEqual } from 'node:crypto'
import { deliverQueuedEmails } from '@/lib/email-delivery'
import { restoreAccidentallyRevokedCredentials, restoredCertificateMailStatus } from '@/lib/restore-assessment-credentials'

export async function GET(request:Request){
 const secret=process.env.CRON_SECRET
 const actual=Buffer.from(request.headers.get('authorization')||'')
 const expected=Buffer.from('Bearer '+secret)
 if(!secret||actual.length!==expected.length||!timingSafeEqual(actual,expected))return new Response('Unauthorized',{status:401})

 const restored=await restoreAccidentallyRevokedCredentials()
 let status=await restoredCertificateMailStatus()
 if(status.some(item=>item.status==='pending')){
  await deliverQueuedEmails()
  status=await restoredCertificateMailStatus()
 }
 console.info('Targeted credential restoration status',JSON.stringify({restored,status}))
 return Response.json({restored,status})
}
