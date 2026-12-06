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
 return <section className="card quiz-card">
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
