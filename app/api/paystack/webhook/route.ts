import { catalogOnly } from '@/lib/hosting'
import { withMutation } from '@/lib/db'
import { signed,settle } from '@/lib/paystack'
export async function POST(request:Request){
 if(catalogOnly)return new Response('Payments unavailable',{status:503})
 if(Number(request.headers.get('content-length'))>262144)return new Response('Too large',{status:413})
 const raw=await request.text()
 if(raw.length>262144)return new Response('Too large',{status:413})
 if(!signed(raw,request.headers.get('x-paystack-signature')||''))return new Response('Invalid signature',{status:401})
 try{
  const event=JSON.parse(raw)
  if(event.event==='charge.success'&&typeof event.data?.reference==='string')await withMutation(()=>settle(event.data.reference))
  return new Response('OK')
 }catch{return new Response('Retry later',{status:503})}
}
