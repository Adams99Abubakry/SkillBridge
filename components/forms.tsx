'use client'
import { useState, useRef, useEffect, type ReactNode, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Check, Copy, Download, LoaderCircle, Mic, Moon, Pause, Sun, Volume2 } from 'lucide-react'

export function Theme(){
  const [dark,setDark]=useState(false)
  return <button className="icon-button" type="button" aria-label="Toggle colour theme" onClick={()=>{
    const next=document.documentElement.dataset.theme!=='dark'
    document.documentElement.dataset.theme=next?'dark':'light'
    localStorage.setItem('skillbridge-theme',next?'dark':'light')
    setDark(next)
  }}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button>
}

type Result={message:string;href?:string;recovery?:string;answer?:string;mode?:string;external?:string}
export function ActionForm({action,id,children,button='Save',kind='primary',inline=false,reset=false,arrow=false}:{
  action:string;id?:string;children?:ReactNode;button?:string;kind?:string;inline?:boolean;reset?:boolean;arrow?:boolean
}){
  const router=useRouter()
  const [busy,setBusy]=useState(false)
  const [result,setResult]=useState<Result>()
  const [failed,setFailed]=useState(false)
  const [copied,setCopied]=useState(false)
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    if(busy)return
    const form=event.currentTarget
    setBusy(true)
    setFailed(false)
    setResult(undefined)
    try{
      const data=new FormData(form)
      data.set('_action',action)
      if(id)data.set('id',id)
      const response=await fetch('/api/action',{method:'POST',body:data})
      const next:Result=await response.json()
      setFailed(!response.ok)
      setResult(next)
      if(response.ok&&next.external){window.location.assign(next.external);return}
      if(response.ok&&!next.recovery&&!next.answer){
        if(reset)form.reset()
        if(next.href){router.push(next.href);router.refresh()}
        else router.refresh()
      }
    }catch{setFailed(true);setResult({message:'Could not connect. Try again.'})}
    finally{setBusy(false)}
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
      {children}
      <div><button type="submit" className={'btn '+kind} disabled={busy}>{busy&&<LoaderCircle className="spin" size={16}/>} {busy?'Working…':button}{arrow&&!busy&&<ArrowRight size={16}/>}</button></div>
      {result?.answer?<div className="notice guidance" role="status"><strong>{result.mode}</strong><p>{result.answer}</p></div>:result?.message&&(!inline||failed)&&<p className={failed?'notice error':'notice success'} role={failed?'alert':'status'}>{result.message}</p>}
    </>}
  </form>
}

export function VoiceAnswer({prompt}:{prompt:string}){
  const [recording,setRecording]=useState(false)
  const [consent,setConsent]=useState(false)
  const [message,setMessage]=useState('')
  const [answer,setAnswer]=useState('')
  type Recognition={start:()=>void;stop:()=>void;onresult:((event:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void)|null;onend:(()=>void)|null;onerror:((event:{error:string})=>void)|null;lang:string;continuous:boolean}
  const engine=useRef<Recognition|null>(null)
  function listen(){
    if(recording){engine.current?.stop();return}
    if(!consent){setMessage('Give recording consent to use the microphone.');return}
    const browser=window as unknown as {SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition}
    const Recognizer=browser.SpeechRecognition||browser.webkitSpeechRecognition
    if(!Recognizer){setMessage('Speech recognition is unavailable in this browser. You can type your answer below.');return}
    try{
      const recognition=new Recognizer()
      engine.current=recognition
      recognition.lang='en-NG'
      recognition.continuous=true
      recognition.onresult=event=>{setAnswer(Array.from(event.results).map(result=>result[0].transcript).join(' '))}
      recognition.onend=()=>setRecording(false)
      recognition.onerror=()=>{setRecording(false);setMessage('Speech recognition could not continue. Check microphone permissions or type your answer.')}
      recognition.start()
      setRecording(true)
      setMessage('')
    }catch{setMessage('Could not start the microphone. You can type below.')}
  }
  return <>
    <div className="button-row">
      <button className="btn outline" type="button" onClick={()=>{if('speechSynthesis' in window){speechSynthesis.cancel();const utterance=new SpeechSynthesisUtterance(prompt);utterance.lang='en-GB';speechSynthesis.speak(utterance)}}}><Volume2 size={17}/> Read question</button>
      <button className="btn outline" type="button" onClick={()=>window.speechSynthesis?.cancel()}>Mute</button>
      <button className={'btn '+(recording?'danger':'outline')} type="button" onClick={listen}>{recording?<Pause size={17}/>:<Mic size={17}/>} {recording?'Stop recording':'Use microphone'}</button>
    </div>
    <label className="checkbox"><input type="checkbox" checked={consent} onChange={e=>{setConsent(e.target.checked);if(!e.target.checked)engine.current?.stop()}}/> I consent to browser speech recognition. My browser may process audio with its speech service. SkillBridge saves the submitted transcript.</label>
    {message&&<p className="notice" role="status">{message}</p>}
    <label>Your answer or transcript<textarea name="answer" required rows={5} value={answer} onChange={e=>setAnswer(e.target.value)} maxLength={3000}/></label>
  </>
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
