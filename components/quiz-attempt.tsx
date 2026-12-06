'use client'

import { useEffect,useState } from 'react'
import { ActionForm } from './forms'

const initial={copy:0,paste:0,focus:0,screenshotKey:0}

export function QuizAttempt({id,questions,technical}:{
 id:string;questions:{prompt:string;options:string[]}[];technical:boolean
}){
 const [activity,setActivity]=useState(initial)
 useEffect(()=>{
  const record=(type:keyof typeof initial)=>setActivity(values=>({...values,[type]:values[type]+1}))
  let away=false
  const checkFocus=()=>{
   const unfocused=document.hidden||!document.hasFocus()
   if(unfocused&&!away)record('focus')
   away=unfocused
  }
  const screenshot=(event:KeyboardEvent)=>{if(event.key==='PrintScreen')record('screenshotKey')}
  const copy=()=>record('copy')
  const paste=()=>record('paste')
  window.addEventListener('blur',checkFocus)
  window.addEventListener('focus',checkFocus)
  document.addEventListener('visibilitychange',checkFocus)
  document.addEventListener('keyup',screenshot)
  document.addEventListener('copy',copy)
  document.addEventListener('paste',paste)
  return ()=>{
   window.removeEventListener('blur',checkFocus)
   window.removeEventListener('focus',checkFocus)
   document.removeEventListener('visibilitychange',checkFocus)
   document.removeEventListener('keyup',screenshot)
   document.removeEventListener('copy',copy)
   document.removeEventListener('paste',paste)
  }
 },[])
 const total=Object.values(activity).reduce((sum,value)=>sum+value,0)
 return <section className="card quiz-card">
  <div className="notice">
   <p>Copy, paste and leaving the assessment tab are recorded when the browser reports them. The browser can sometimes see the Print Screen key, but system screenshots and recording may be invisible.</p>
   {total>0&&<p role="status">Activity recorded · {activity.copy} copied · {activity.paste} pasted · {activity.focus} focus changes · {activity.screenshotKey} screenshot keys</p>}
  </div>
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
    <label>JavaScript code<textarea name="code" className="submitted-code" rows={8} spellCheck={false} maxLength={12000} required placeholder="function sumPositive(values) {\n  // Write your solution\n}"/></label>
    <p className="muted">Your solution must pass all code tests to unlock applications.</p>
   </fieldset>}
  </ActionForm>
 </section>
}
