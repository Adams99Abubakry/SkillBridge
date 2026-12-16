'use client'

import { useEffect,useRef,useState,type ChangeEvent,type MouseEvent } from 'react'
import type { EmailPurpose } from '@/lib/email-delivery'

export async function requestEmailCode(email:string,purpose:EmailPurpose,password=''){
 const response=await fetch('/api/action',{method:'POST',body:new URLSearchParams({_action:'email-code',email,purpose,...(purpose==='login'?{password}:{})})})
 const {message}=await response.json() as {message:string}
 return {ok:response.ok,status:response.status,message}
}

function RegistrationCode({verifying,invalid}:{verifying:boolean;invalid:boolean}){
 const input=useRef<HTMLInputElement>(null)
 const [code,setCode]=useState('')
 useEffect(()=>{input.current?.focus()},[])
 useEffect(()=>{
  if(invalid){
   input.current?.focus()
   input.current?.select()
  }
 },[invalid])

 function enterCode(event:ChangeEvent<HTMLInputElement>){
  const field=event.currentTarget
  const digits=field.value.replace(/[^0-9]/g,'').slice(0,6)
  if(field.value!==digits)field.value=digits
  setCode(digits)
  if(digits.length===6&&digits!==code)field.form?.requestSubmit()
 }

 return <label className="registration-code">
  <span className="registration-code-label">6-digit verification code</span>
  <span className="code-entry">
   <input ref={input} className="code-entry-input" name="email_code" type="text" inputMode="numeric"
    autoComplete="one-time-code" pattern="[0-9]{6}" required readOnly={verifying} aria-invalid={invalid||undefined}
    value={code} onChange={enterCode} onKeyDown={event=>{
     if(event.key==='Enter'&&code.length===6){
      event.preventDefault()
      event.currentTarget.form?.requestSubmit()
     }
    }}/>
   <span className="code-digits" aria-hidden="true">
    {Array.from({length:6},(_,i)=><span key={i} data-active={i===Math.min(code.length,5)}>{code[i]}</span>)}
   </span>
  </span>
 </label>
}

export function EmailCodeField({purpose,address,verifying=false,invalid=false,automatic=false}:{purpose:EmailPurpose;address?:string;verifying?:boolean;invalid?:boolean;automatic?:boolean}){
 const [busy,setBusy]=useState(false)
 const [cooldown,setCooldown]=useState(automatic?60:0)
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
   const result=await requestEmailCode(email,purpose,String(event.currentTarget.form?.querySelector<HTMLInputElement>('input[name=password]')?.value??''))
   setFeedback({error:!result.ok,text:result.message})
   if(result.ok||result.status===429)setCooldown(60)
  }catch{
   setFeedback({error:true,text:'Could not request an email code. Try again.'})
  }finally{setBusy(false)}
 }

 return <div className="email-code-field">
  {automatic&&<RegistrationCode verifying={verifying} invalid={invalid}/>}
  {!automatic&&purpose==='verify'&&<label>Email verification code
   <input name="email_code" type="text" inputMode="numeric" autoComplete="one-time-code"
    pattern="[0-9]{6}" maxLength={6} placeholder="Six-digit code" required/>
  </label>}
  <button type="button" className="btn outline" onClick={send} disabled={busy||verifying||cooldown>0}>
   {busy?'Sending…':cooldown?('Resend in '+cooldown+'s'):automatic?'Resend code':'Send email code'}
  </button>
  {feedback&&<p className={'notice '+(feedback.error?'error':'success')} role={feedback.error?'alert':'status'}>{feedback.text}</p>}
 </div>
}
