'use client'

import { useEffect,useRef,useState } from 'react'
import { useRouter } from 'next/navigation'
import { AudioLines, Captions, Mic, MicOff, Pause, RotateCcw, Volume2 } from 'lucide-react'
import { AssessmentCode } from './assessment-code'
import type { InterviewCue } from '@/lib/interview'

type Phase='ready'|'speaking'|'listening'|'thinking'|'paused'|'retry'|'done'
type SpeechResult={isFinal:boolean;0:{transcript:string}}
type Recognition={
  lang:string;continuous:boolean;interimResults:boolean;
  onresult:((event:{results:ArrayLike<SpeechResult>})=>void)|null;
  onend:(()=>void)|null;
  onerror:((event:{error:string})=>void)|null;
  start:()=>void;stop:()=>void;abort:()=>void;
}
type SpeechWindow=Window&{SpeechRecognition?:new()=>Recognition;webkitSpeechRecognition?:new()=>Recognition}

const statusText:Record<Phase,string>={
 ready:'Ready to begin',speaking:'Interviewer is speaking',listening:'Listening to your answer',
 thinking:'Considering your answer',paused:'Microphone off',retry:'Answer ready to resend',done:'Interview complete',
}

export function VoiceInterview({id,initial,name,technical}:{
 id:string;initial:InterviewCue;name:string;technical:boolean
}){
 const router=useRouter()
 const [consent,setConsent]=useState(false)
 const [captions,setCaptions]=useState(false)
 const [phase,setPhase]=useState<Phase>('ready')
 const [cue,setCue]=useState(initial)
 const [draft,setDraft]=useState('')
 const [error,setError]=useState('')
 const [code,setCode]=useState('')
 const [attach,setAttach]=useState(false)
 const recognitionLocale=useRef('en-NG')
 const codeDraft=useRef({code:'',attach:false})
 const recognition=useRef<Recognition|null>(null)
 const active=useRef(false)
 const silence=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 const pending=useRef<string|null>(null)
 const busy=useRef(false)
 const hasSpoken=useRef(false)
 const mounted=useRef(true)

 useEffect(()=>{
  mounted.current=true
  return ()=>{
   mounted.current=false
   active.current=false
   clearTimeout(silence.current)
   if(recognition.current){recognition.current.onend=null;recognition.current.abort()}
   window.speechSynthesis?.cancel()
  }
 },[])

 function stopVoice(){
  active.current=false
  clearTimeout(silence.current)
  if(recognition.current){
   recognition.current.onend=null
   recognition.current.abort()
   recognition.current=null
  }
  window.speechSynthesis?.cancel()
 }
 function speak(text:string,after:()=>void,finishing=false){
  if(!('speechSynthesis' in window)){setError('This browser could not play the interviewer. Turn on captions or use a browser with speech synthesis.');after();return}
  setPhase('speaking')
  const utterance=new SpeechSynthesisUtterance(text)
  utterance.lang='en-GB'
  utterance.rate=.94
  utterance.onend=()=>{if(active.current&&mounted.current)after()}
  utterance.onerror=event=>{
   if(!active.current||!mounted.current||event.error==='canceled'||event.error==='interrupted')return
   setError('The interviewer audio could not play. Use Replay question or turn on captions.')
   if(finishing)after()
   else setPhase('paused')
  }
  window.speechSynthesis.speak(utterance)
 }

 async function send(answer:string,previous:InterviewCue){
  if(busy.current)return
  busy.current=true
  pending.current=answer
  setPhase('thinking')
  try{
   const form=new URLSearchParams({_action:'interview',id,answer,turn:String(previous.turn)})
   if(technical&&codeDraft.current.attach&&codeDraft.current.code.trim())form.set('code',codeDraft.current.code)
   const response=await fetch('/api/action',{method:'POST',body:form})
   const result=await response.json() as {message:string;interview?:InterviewCue}
   if(!mounted.current)return
   if(!response.ok||!result.interview)throw new Error(result.message||'Your answer could not be saved.')
   const next=result.interview
   pending.current=null
   setCue(next)
   setDraft('')
   if(next.done){
    speak(next.prompt,()=>{active.current=false;setPhase('done');router.refresh()},true)
    return
   }
   speak(next.prompt,()=>listen(next))
  }catch(problem){
   if(mounted.current){
    setError(problem instanceof Error?problem.message:'Could not send your answer.')
    setPhase('retry')
   }
  }finally{busy.current=false}
 }

 function listen(question:InterviewCue){
  if(!active.current)return
  const browser=window as SpeechWindow
  const Recognizer=browser.SpeechRecognition||browser.webkitSpeechRecognition
  if(!Recognizer){
   setError('Microphone transcription is unavailable in this browser. Open the interview in a current Chrome or Edge browser with microphone access.')
   setPhase('paused')
   return
  }
  const speech=new Recognizer()
  recognition.current=speech
  speech.lang=recognitionLocale.current
  speech.continuous=true
  speech.interimResults=true
  let answer=''
  let failed=false
  let changeLanguage=false
  clearTimeout(silence.current)
  speech.onresult=event=>{
   const results=Array.from(event.results)
   answer=results.filter(result=>result.isFinal).map(result=>result[0].transcript).join(' ').trim()
   setDraft(results.map(result=>result[0].transcript).join(' ').trim())
   clearTimeout(silence.current)
   silence.current=setTimeout(()=>speech.stop(),4200)
  }
  speech.onerror=event=>{
   if(event.error==='aborted')return
   if(event.error==='no-speech'&&answer)return
   failed=true
   if(!active.current)return
   if(event.error==='language-not-supported'&&recognitionLocale.current!=='en-GB'){
    recognitionLocale.current='en-GB'
    changeLanguage=true
    return
   }
   setError(event.error==='not-allowed'||event.error==='service-not-allowed'
    ?'Allow microphone access for this site in your browser, then start the microphone again.'
    :'Speech recognition could not continue. Check your microphone and try again.')
  }
  speech.onend=()=>{
   clearTimeout(silence.current)
   if(recognition.current!==speech||!active.current)return
   recognition.current=null
   if(changeLanguage){listen(question);return}
   if(answer&&!failed){void send(answer,question);return}
   setPhase('paused')
   if(!failed)setError('No clear speech was detected. Start the microphone to answer this question.')
  }
  try{
   speech.start()
   setError('')
   setPhase('listening')
   silence.current=setTimeout(()=>speech.stop(),25000)
  }catch{
   setPhase('paused')
   setError('Could not start the microphone. Check permissions and try again.')
  }
 }

 function play(withGreeting:boolean){
  if(!consent||busy.current)return
  stopVoice()
  active.current=true
  setDraft('')
  setError('')
  const intro=withGreeting&&!hasSpoken.current&&cue.turn===0
   ?'Hi '+name+'. I’ll ask you questions about a workplace scenario. Pause briefly when you’ve finished speaking. '
   :''
  hasSpoken.current=true
  speak(intro+cue.prompt,()=>listen(cue))
 }
 function pause(){
  stopVoice()
  setDraft('')
  setPhase('paused')
 }
 function resend(){
  if(!pending.current)return
  setError('')
  active.current=true
  void send(pending.current,cue)
 }
 const recording=phase==='listening'
 const thinking=phase==='thinking'
 return <div className={'voice-layout'+(technical?' with-code':'')}>
  <section className="card voice-room" aria-label="Voice interview">
   <div className={'voice-orb voice-'+phase} aria-hidden="true"><AudioLines size={39}/></div>
   <div className="voice-status" role="status"><strong>{statusText[phase]}</strong>{cue.turn>0&&<span>{cue.turn} {cue.turn===1?'answer':'answers'} saved</span>}</div>
   {phase==='ready'&&<p>Use your microphone to answer. The interviewer pauses to listen and speaks the next question when it’s ready.</p>}
   {error&&<p className="notice error" role="alert">{error}</p>}
   {captions&&<div className="notice voice-captions"><strong>Interviewer</strong><p>{cue.prompt}</p>{draft&&<><strong>You</strong><p>{draft}</p></>}</div>}
   {phase==='ready'&&<label className="checkbox"><input type="checkbox" checked={consent} onChange={event=>setConsent(event.target.checked)}/> Allow microphone transcription. Your browser may use its speech service. SkillBridge saves the transcript for review.</label>}
   <div className="button-row">
    {phase==='ready'&&<button type="button" className="btn primary" disabled={!consent} onClick={()=>play(true)}><Volume2 size={17}/> Start voice assessment</button>}
    {phase==='paused'&&<button type="button" className="btn primary" onClick={()=>{active.current=true;listen(cue)}}><Mic size={17}/> Start microphone</button>}
    {recording&&<button type="button" className="btn primary" onClick={()=>recognition.current?.stop()}><MicOff size={17}/> Finish answer</button>}
    {(phase==='speaking'||recording)&&<button type="button" className="btn outline" onClick={pause}><Pause size={17}/> Pause</button>}
    {phase==='paused'&&<button type="button" className="btn outline" onClick={()=>play(false)}><RotateCcw size={17}/> Replay question</button>}
    {phase==='retry'&&<button type="button" className="btn primary" onClick={resend}>Resend answer</button>}
    {phase==='retry'&&<button type="button" className="btn outline" onClick={()=>{pending.current=null;play(false)}}>Answer again</button>}
    {phase==='done'&&<button type="button" className="btn primary" onClick={()=>router.refresh()}>View submission</button>}
    <button type="button" className="btn outline" aria-pressed={captions} onClick={()=>setCaptions(!captions)}><Captions size={17}/> {captions?'Hide captions':'Show captions'}</button>
   </div>
  </section>
  {technical&&<AssessmentCode code={code} onCode={value=>{codeDraft.current.code=value;setCode(value)}} attach={attach} onAttach={value=>{codeDraft.current.attach=value;setAttach(value)}} disabled={thinking||phase==='done'}/>}
 </div>
}
