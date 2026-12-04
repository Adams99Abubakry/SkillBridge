import { createHmac,timingSafeEqual } from 'node:crypto'
import { id,notify,row,run,transaction } from './db'
const api='https://api.paystack.co'
export const paystackEnabled=()=>Boolean(process.env.PAYSTACK_SECRET_KEY&&process.env.PUBLIC_APP_URL)
async function request(path:string,body?:object){
 const secret=process.env.PAYSTACK_SECRET_KEY
 if(!secret)throw new Error('Paystack unavailable')
 const response=await fetch(api+path,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(12000)})
 const result=await response.json()
 if(!response.ok||result.status!==true)throw new Error('Paystack request failed')
 return result.data
}
export async function checkout(email:string,amount:number,reference:string){
 const callback=new URL('/billing?payment=returned',process.env.PUBLIC_APP_URL)
 const data=await request('/transaction/initialize',{email,amount,currency:'NGN',reference,callback_url:callback.href})
 const url=new URL(data.authorization_url)
 if(url.protocol!=='https:'||url.hostname!=='checkout.paystack.com')throw new Error('Unexpected checkout redirect')
 return url.href
}
export function signed(raw:string,signature:string){
 const secret=process.env.PAYSTACK_SECRET_KEY
 if(!secret||!/^([0-9a-f]{128})$/i.test(signature))return false
 const hash=createHmac('sha512',secret).update(raw).digest()
 return timingSafeEqual(hash,Buffer.from(signature,'hex'))
}
export async function settle(reference:string){
 const payment=row('SELECT t.*,o.plan FROM transactions t JOIN plan_orders o ON t.id=o.transaction_id WHERE t.reference=? AND t.provider=?',reference,'paystack')
 if(!payment||payment.status==='Paid')return Boolean(payment)
 const data=await request('/transaction/verify/'+encodeURIComponent(reference))
 if(data.status!=='success'||data.reference!==reference||data.amount!==payment.amount||data.currency!==payment.currency)return false
 transaction(()=>{
  if(!run("UPDATE transactions SET status='Paid' WHERE id=? AND status='Pending'",payment.id).changes)return
  run("INSERT INTO subscriptions VALUES(?,?,?,'Active') ON CONFLICT(owner) DO UPDATE SET plan=excluded.plan,status='Active'",id(),payment.owner,payment.plan)
  notify(payment.owner,'Your plan payment is confirmed.','/billing')
 })
 return true
}
