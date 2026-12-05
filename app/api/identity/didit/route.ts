import { BodyTooLarge,boundedBody } from '@/lib/request-body'
import { applyDiditWebhook,diditEnabled,verifyDiditWebhook } from '@/lib/didit'

export async function POST(request:Request){
 if(!diditEnabled())return new Response('Provider unavailable',{status:503})
 try{
  const raw=Buffer.from(await boundedBody(request,512_000))
  if(!verifyDiditWebhook(raw,request.headers))return new Response('Invalid webhook signature',{status:401})
  const event=JSON.parse(raw.toString())
  if(event.webhook_type==='status.updated'&&event.session_kind!=='business'&&typeof event.session_id==='string')await applyDiditWebhook(event.session_id)
  return new Response(null,{status:204})
 }catch(error){return error instanceof BodyTooLarge?new Response('Payload too large',{status:413}):new Response('Could not update identity status',{status:503})}
}
