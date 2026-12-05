'use client'
import { useState, useEffect, useRef, type ReactNode, type FormEvent } from 'react'
import { EmailCodeField, requestEmailCode } from './email-code-field'
import { inviteStorageKey } from './admin-invitation'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, Copy, Download, LoaderCircle, Moon, Sun } from 'lucide-react'

export function Theme(){
  const [dark,setDark]=useState(true)
  return <button className="icon-button" type="button" aria-label="Toggle colour theme" onClick={()=>{
    const next=document.documentElement.dataset.theme!=='dark'
    document.documentElement.dataset.theme=next?'dark':'light'
    localStorage.setItem('skillbridge-theme',next?'dark':'light')
    setDark(next)
  }}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button>
}

type Result={message:string;href?:string;recovery?:string;answer?:string;mode?:string;external?:string;adminClaimed?:boolean}
export function ActionForm({action,id,children,button='Save',kind='primary',inline=false,reset=false,arrow=false,verifyRegistrationEmail=false}:{
  action:string;id?:string;children?:ReactNode;button?:string;kind?:string;inline?:boolean;reset?:boolean;arrow?:boolean;verifyRegistrationEmail?:boolean
}){
  const router=useRouter()
  const submitting=useRef(false)
  const [busy,setBusy]=useState(false)
  const [result,setResult]=useState<Result>()
  const [failed,setFailed]=useState(false)
  const [copied,setCopied]=useState(false)
  const [registrationEmail,setRegistrationEmail]=useState('')
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(submitting.current)return
    submitting.current=true
    const form=event.currentTarget
    setBusy(true)
    setFailed(false)
    setResult(undefined)
    try{
      const data=new FormData(form)
      if(verifyRegistrationEmail&&!registrationEmail){
        const email=String(data.get('email')??'').trim()
        const codeRequest=await requestEmailCode(email,'register')
        if(codeRequest.ok)setRegistrationEmail(email)
        else{
          setFailed(true)
          setResult({message:codeRequest.message})
        }
        return
      }
      if(registrationEmail)data.set('email',registrationEmail)
      data.set('_action',action)
      if(id)data.set('id',id)
      const response=await fetch('/api/action',{method:'POST',body:data})
      const next:Result=await response.json()
      setFailed(!response.ok)
      setResult(next)
      if(response.ok&&next.adminClaimed){try{sessionStorage.removeItem(inviteStorageKey)}catch{}}
      if(response.ok&&next.external){window.location.assign(next.external);return}
      if(response.ok&&!next.recovery&&!next.answer){
        if(reset)form.reset()
        if(next.href){router.push(next.href);router.refresh()}
        else router.refresh()
      }
    }catch{setFailed(true);setResult({message:'Could not connect. Try again.'})}
    finally{submitting.current=false;setBusy(false)}
  }
  return <form className={inline?'action-inline':'action-form'} onSubmit={submit}>
    {result?.recovery ? <section className="recovery-box" aria-label="Account recovery code">
      <h2>Save your recovery code</h2><p>Store this code in a password manager or another private place. This is your only chance to save it, and it works once.</p>
      <code>{result.recovery}</code>
      <div className="button-row">
        <button type="button" className="btn outline" onClick={async()=>{try{await navigator.clipboard.writeText(result.recovery!);setCopied(true)}catch{setCopied(false)}}}>{copied?<Check size={16}/>:<Copy size={16}/>} {copied?'Copied':'Copy'}</button>
        <button type="button" className="btn outline" onClick={()=>{const href=URL.createObjectURL(new Blob([result.recovery+'\n'],{type:'text/plain'}));const a=document.createElement('a');a.href=href;a.download='skillbridge-recovery-code.txt';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000)}}><Download size={16}/> Download</button>
        <button type="button" className="btn primary" onClick={()=>{const to=result.href;setResult(undefined);setCopied(false);if(to){router.push(to);router.refresh()}}}>I’ve saved it <ArrowRight size={16}/></button>
      </div>
    </section>:<>
      {verifyRegistrationEmail?<div className="action-form" hidden={Boolean(registrationEmail)}>{children}</div>:children}
      {registrationEmail&&<section className="recovery-box" aria-label="Verify your email">
        <h2>Verify your email</h2>
        <p>Check <strong>{registrationEmail}</strong> for your 6-digit code.</p>
        <EmailCodeField purpose="register" address={registrationEmail} verifying={busy} invalid={failed}/>
        {busy&&<p className="code-progress" role="status"><LoaderCircle className="spin" size={16}/> Verifying code…</p>}
        <button type="button" className="text-link" disabled={busy} onClick={()=>{
          setRegistrationEmail('')
          setResult(undefined)
          setFailed(false)
        }}>Change email address</button>
      </section>}
      {!registrationEmail&&<div><button type="submit" className={'btn '+kind} disabled={busy}>{busy&&<LoaderCircle className="spin" size={16}/>} {busy?'Working…':button}{arrow&&!busy&&<ArrowRight size={16}/>}</button></div>}
      {result?.answer?<div className="notice guidance" role="status"><strong>{result.mode}</strong><p>{result.answer}</p></div>:result?.message&&(!inline||failed)&&<p className={failed?'notice error':'notice success'} role={failed?'alert':'status'}>{result.message}</p>}
    </>}
  </form>
}

export function RefreshOnFocus(){
 const router=useRouter()
 useEffect(()=>{
  const refresh=()=>{if(document.visibilityState==='visible')router.refresh()}
  const timer=setInterval(refresh,90000)
  window.addEventListener('focus',refresh)
  return ()=>{clearInterval(timer);window.removeEventListener('focus',refresh)}
 },[router])
 return null
}
