'use client'

import { useEffect,useRef,useState,type MouseEvent } from 'react'
import type { EmailPurpose } from '@/lib/email-delivery'

export async function requestEmailCode(email:string,purpose:EmailPurpose){
 const response=await fetch('/api/action',{method:'POST',body:new URLSearchParams({_action:'email-code',email,purpose})})
 const {message}=await response.json() as {message:string}
 return {ok:response.ok,status:response.status,message}
}

export function EmailCodeField({purpose,address}:{purpose:EmailPurpose;address?:string}){
 const [busy,setBusy]=useState(false)
 const [cooldown,setCooldown]=useState(purpose==='register'?60:0)
 const codeInput=useRef<HTMLInputElement>(null)
 useEffect(()=>{
  if(purpose==='register')codeInput.current?.focus()
 },[purpose])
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
   const result=await requestEmailCode(email,purpose)
   setFeedback({error:!result.ok,text:result.message})
   if(result.ok||result.status===429)setCooldown(60)
  }catch{
   setFeedback({error:true,text:'Could not request an email code. Try again.'})
  }finally{setBusy(false)}
 }

 return <div className="email-code-field">
  {purpose!=='recover'&&<label>{purpose==='register'?'6-digit verification code':'Email verification code'}
   <input ref={codeInput} name="email_code" type="text" inputMode="numeric" autoComplete="one-time-code"
    pattern="[0-9]{6}" maxLength={6} placeholder="Six-digit code" required/>
  </label>}
  <button type="button" className="btn outline" onClick={send} disabled={busy||cooldown>0}>
   {busy?'Sending…':cooldown?('Resend in '+cooldown+'s'):purpose==='recover'?'Email me a recovery code':purpose==='register'?'Resend code':'Send email code'}
  </button>
  {feedback&&<p className={'notice '+(feedback.error?'error':'success')} role={feedback.error?'alert':'status'}>{feedback.text}</p>}
 </div>
}
