'use client'

import { useEffect,useState,type MouseEvent } from 'react'
import type { EmailPurpose } from '@/lib/email-delivery'

export function EmailCodeField({purpose,address}:{purpose:EmailPurpose;address?:string}){
 const [busy,setBusy]=useState(false)
 const [cooldown,setCooldown]=useState(0)
 const [feedback,setFeedback]=useState<{error:boolean;text:string}>()
 useEffect(()=>{
  if(!cooldown)return
  const timer=setTimeout(()=>setCooldown(cooldown-1),1000)
  return ()=>clearTimeout(timer)
 },[cooldown])

 async function send(event:MouseEvent<HTMLButtonElement>){
  const field=event.currentTarget.form?.elements.namedItem('email')
  if(!address&&(!(field instanceof HTMLInputElement)||!field.reportValidity()))return
  const email=address||(field instanceof HTMLInputElement?field.value:'')
  setBusy(true)
  setFeedback(undefined)
  try{
   const response=await fetch('/api/action',{method:'POST',body:new URLSearchParams({_action:'email-code',email,purpose})})
   const result=await response.json()
   setFeedback({error:!response.ok,text:result.message})
   if(response.ok||response.status===429)setCooldown(60)
  }catch{
   setFeedback({error:true,text:'Could not request an email code. Try again.'})
  }finally{setBusy(false)}
 }

 return <div className="email-code-field">
  {purpose!=='recover'&&<label>Email verification code
   <input name="email_code" type="text" inputMode="numeric" autoComplete="one-time-code"
    pattern="[0-9]{6}" maxLength={6} placeholder="Six-digit code" required/>
  </label>}
  <button type="button" className="btn outline" onClick={send} disabled={busy||cooldown>0}>
   {busy?'Sending…':cooldown?('Resend in '+cooldown+'s'):purpose==='recover'?'Email me a recovery code':'Send email code'}
  </button>
  {feedback&&<p className={'notice '+(feedback.error?'error':'success')} role={feedback.error?'alert':'status'}>{feedback.text}</p>}
 </div>
}
