import { timingSafeEqual } from 'node:crypto'
import { rows } from '@/lib/db'
import { deliverQueuedEmails } from '@/lib/email-delivery'
import { restoreAccidentallyRevokedCredentials } from '@/lib/restore-assessment-credentials'

export async function GET(request:Request){
 const secret=process.env.CRON_SECRET
 const actual=Buffer.from(request.headers.get('authorization')||'')
 const expected=Buffer.from('Bearer '+secret)
 if(!secret||actual.length!==expected.length||!timingSafeEqual(actual,expected))return new Response('Unauthorized',{status:401})
 const restored=await restoreAccidentallyRevokedCredentials()
 if(restored)await deliverQueuedEmails()
 else{
  const counts=rows(`SELECT a.score AS recorded_score,c.score AS certificate_score,a.status,COUNT(*) AS count,
   SUM(EXISTS(SELECT 1 FROM audit log WHERE log.action='admin-revoke' AND log.target=c.id)) AS manually_revoked
   FROM credentials c JOIN attempts a ON a.id=c.attempt WHERE c.revoked IS NOT NULL
   GROUP BY a.score,c.score,a.status ORDER BY count DESC LIMIT 20`)
  console.info('Credential restoration diagnostic counts',JSON.stringify(counts))
 }
 console.info('Credential restoration run completed',restored)
 return Response.json({restored})
}
