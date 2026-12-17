'use client'

import { useEffect,useRef,useState } from 'react'
import { ActionForm } from './forms'

const initial={copy:0,paste:0,focus:0,screenshotKey:0}

export function QuizAttempt({id,questions,technical,timeLeft}:{
 id:string;questions:{prompt:string;options:string[]}[];technical:boolean;timeLeft:number|null
}){
 const [activity,setActivity]=useState(initial)
 const section=useRef<HTMLElement>(null)
 const code=useRef<HTMLTextAreaElement>(null)
 const sample=useRef<HTMLInputElement>(null)
 const [seconds,setSeconds]=useState(timeLeft===null?null:Math.ceil(timeLeft/1000))
 const [running,setRunning]=useState(false)
 const [preview,setPreview]=useState<{output?:string[];value?:string;error?:string}>()
 const submittedOnTimeout=useRef(false)

 useEffect(()=>{
  if(timeLeft===null)return
  const deadline=performance.now()+timeLeft
  const tick=()=>{
   const left=Math.max(0,Math.ceil((deadline-performance.now())/1000))
   setSeconds(left)
   if(left||submittedOnTimeout.current)return
   const form=section.current?.querySelector('form')
   if(!form)return
   submittedOnTimeout.current=true
   form.noValidate=true
   try{form.requestSubmit()}finally{form.noValidate=false}
  }
  tick()
  const interval=setInterval(tick,200)
  return ()=>clearInterval(interval)
 },[timeLeft])

 async function runCode(){
  const source=code.current?.value.trim()
  if(!source){setPreview({error:'Write your JavaScript solution first.'});code.current?.focus();return}
  setRunning(true)
  setPreview(undefined)
  try{
   const result=await fetch('/api/action',{method:'POST',body:new URLSearchParams({
    _action:'preview-assessment-code',id,code:source,input:sample.current?.value??'[-4, 2, 0, 5]',
   })})
   const data=await result.json()
   setPreview(result.ok?data:{error:data.message||'Could not run the code.'})
  }catch{setPreview({error:'Could not run the code. Try again.'})}
  finally{setRunning(false)}
 }
 useEffect(()=>{
  const record=(type:keyof typeof initial)=>setActivity(values=>({...values,[type]:values[type]+1}))
  let away=false
  const checkFocus=()=>{
   const unfocused=document.hidden||!document.hasFocus()
   if(unfocused&&!away)record('focus')
   away=unfocused
  }
  const screenshot=(event:KeyboardEvent)=>{if(event.key==='PrintScreen')record('screenshotKey')}
  const copy=(event:Event)=>{event.preventDefault();record('copy')}
  const paste=(event:Event)=>{event.preventDefault();record('paste')}
  const drop=(event:Event)=>event.preventDefault()
  const beforeInput=(event:InputEvent)=>{
   if(['insertFromPaste','insertFromPasteAsQuotation','insertFromDrop','deleteByCut'].includes(event.inputType))event.preventDefault()
  }
  window.addEventListener('blur',checkFocus)
  window.addEventListener('focus',checkFocus)
  document.addEventListener('visibilitychange',checkFocus)
  document.addEventListener('keyup',screenshot)
  document.addEventListener('copy',copy,true)
  document.addEventListener('paste',paste,true)
  document.addEventListener('cut',copy,true)
  document.addEventListener('dragover',drop,true)
  document.addEventListener('drop',drop,true)
  document.addEventListener('beforeinput',beforeInput,true)
  return ()=>{
   window.removeEventListener('blur',checkFocus)
   window.removeEventListener('focus',checkFocus)
   document.removeEventListener('visibilitychange',checkFocus)
   document.removeEventListener('keyup',screenshot)
   document.removeEventListener('copy',copy,true)
   document.removeEventListener('paste',paste,true)
   document.removeEventListener('cut',copy,true)
   document.removeEventListener('dragover',drop,true)
   document.removeEventListener('drop',drop,true)
   document.removeEventListener('beforeinput',beforeInput,true)
  }
 },[])
 return <section className="card quiz-card" ref={section}>
  {seconds!==null&&<div className="quiz-clock" data-urgent={seconds<=60}>
   <span>{seconds===0?'Time is up. Submitting your answers…':'Time remaining'}</span>
   <strong role="timer" aria-live="off">{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</strong>
  </div>}
  <ActionForm action="submit-assessment" id={id} button="Submit for instant grade">
   {Object.entries(activity).map(([key,value])=><input key={key} type="hidden" name={'activity_'+key} value={value}/>)}
   {questions.map((question,index)=><fieldset className="question" key={index}>
    <legend>{index+1}. {question.prompt}</legend>
    {question.options.map((option,choice)=><label className="choice" key={choice}>
     <input type="radio" name={'q'+index} value={choice} required/> {option}
    </label>)}
   </fieldset>)}
   {technical&&<fieldset className="question">
    <legend>JavaScript challenge</legend>
    <p>Write <code>sumPositive(values)</code> to return the sum of strictly positive numbers in the array. Return zero when there are none. For example, <code>[-4, 2, 0, 5]</code> returns <code>7</code>.</p>
    <label>JavaScript code<textarea ref={code} name="code" className="submitted-code" rows={8} spellCheck={false} maxLength={12000} required placeholder="function sumPositive(values) {\n  // Write your solution\n}"/></label>
    <div className="quiz-code-run">
     <label>Example input<input ref={sample} type="text" defaultValue="[-4, 2, 0, 5]" maxLength={600} spellCheck={false}/></label>
     <button type="button" className="btn outline" onClick={runCode} disabled={running||seconds===0}>{running?'Running…':'Run code'}</button>
    </div>
    {preview&&<div className="quiz-output" role={preview.error?'alert':'status'}>
     <strong>{preview.error?'Run error':'Output'}</strong>
     <pre>{[...(preview.output??[]),preview.error??('Returned: '+preview.value)].join('\n')}</pre>
    </div>}
    <p className="muted">Your solution must pass all code tests to unlock applications.</p>
   </fieldset>}
  </ActionForm>
 </section>
}
