'use client'

import { useEffect,useRef,useState } from 'react'
import { Camera,ScanFace } from 'lucide-react'
import { useRouter } from 'next/navigation'

type Challenge={challenge:string;direction:'left'|'right'}
type Stage='intro'|'front'|'pose'|'review'

async function submit(form:FormData){
 const response=await fetch('/api/action',{method:'POST',body:form})
 const result=await response.json().catch(()=>null)
 if(!response.ok||!result)throw new Error(result?.message||'Verification could not be saved. Try again.')
 return result
}

export function IdentityCapture(){
 const router=useRouter()
 const [consent,setConsent]=useState(false)
 const [documentType,setDocumentType]=useState('passport')
 const [documentFile,setDocumentFile]=useState<File|null>(null)
 const [challenge,setChallenge]=useState<Challenge|null>(null)
 const [stage,setStage]=useState<Stage>('intro')
 const [busy,setBusy]=useState(false)
 const [sent,setSent]=useState(false)
 const [error,setError]=useState('')
 const stream=useRef<MediaStream|null>(null)
 const video=useRef<HTMLVideoElement|null>(null)
 const images=useRef<{front?:Blob;pose?:Blob}>({})
 const active=useRef(true)

 function stopStream(){
  stream.current?.getTracks().forEach(track=>track.stop())
  stream.current=null
 }
 useEffect(()=>{
  active.current=true
  return ()=>{active.current=false;stopStream()}
 },[])
 useEffect(()=>{
  if((stage==='front'||stage==='pose')&&video.current&&stream.current)video.current.srcObject=stream.current
 },[stage])
 async function start(){
  setBusy(true)
  setError('')
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw new Error('Camera access requires a supported browser and a secure connection.')
   const camera=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:960},height:{ideal:720}},audio:false})
   if(!active.current){camera.getTracks().forEach(track=>track.stop());return}
   stream.current=camera
   const form=new FormData()
   form.set('_action','identity-challenge')
   const result:Challenge=await submit(form)
   if(!active.current)return
   setChallenge(result)
   images.current={}
   setStage('front')
  }catch(problem){
   stopStream()
   if(active.current)setError(problem instanceof DOMException?'Allow access to your camera, then try again.':problem instanceof Error?problem.message:'Could not start the camera.')
  }finally{if(active.current)setBusy(false)}
 }
 async function capture(){
  const preview=video.current
  if(!preview||preview.readyState<2||!preview.videoWidth){setError('Wait for the camera preview before capturing.');return}
  setBusy(true)
  setError('')
  try{
   const canvas=document.createElement('canvas')
   const scale=Math.min(1,960/Math.max(preview.videoWidth,preview.videoHeight))
   canvas.width=Math.round(preview.videoWidth*scale)
   canvas.height=Math.round(preview.videoHeight*scale)
   const context=canvas.getContext('2d')
   if(!context)throw new Error('Could not prepare the camera capture.')
   context.drawImage(preview,0,0,canvas.width,canvas.height)
   const photo=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',.83))
   if(!photo)throw new Error('Could not capture a photo.')
   if(!active.current)return
   if(stage==='front'){
    images.current.front=photo
    setStage('pose')
   }else{
    images.current.pose=photo
    stopStream()
    setStage('review')
   }
  }catch(problem){if(active.current)setError(problem instanceof Error?problem.message:'Could not capture a photo.')}
  finally{if(active.current)setBusy(false)}
 }
 async function send(){
  if(!documentFile||!challenge||!images.current.front||!images.current.pose||!consent)return
  setError('')
  setBusy(true)
  try{
   const form=new FormData()
   form.set('_action','identity-submit')
   form.set('consent','yes')
   form.set('document_type',documentType)
   form.set('document',documentFile)
   form.set('front',images.current.front,'front.jpg')
   form.set('pose',images.current.pose,'pose.jpg')
   form.set('challenge',challenge.challenge)
   await submit(form)
   if(!active.current)return
   images.current={}
   setDocumentFile(null)
   setSent(true)
   router.refresh()
  }catch(problem){if(active.current)setError(problem instanceof Error?problem.message:'Could not submit your identity check.')}
  finally{if(active.current)setBusy(false)}
 }
 if(sent)return <p className="notice success" role="status">Your identity check was submitted. The Verified User badge will appear once your ID is approved.</p>
 return <div className="action-form">
  {stage==='intro'&&<>
   <label>Government photo ID<select value={documentType} onChange={event=>setDocumentType(event.target.value)}>
    <option value="passport">Passport</option><option value="national-id">National ID card</option><option value="driver-license">Driver’s licence</option>
   </select></label>
   <label>Photo of the ID page or side with your name and face<input type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>{
    const file=event.target.files?.[0]||null
    if(file&&file.size>2_500_000){setDocumentFile(null);event.target.value='';setError('Choose a JPEG, PNG or WebP under 2.5 MB.');return}
    setError('');setDocumentFile(file)
   }}/></label>
   <label className="checkbox"><input type="checkbox" checked={consent} onChange={event=>setConsent(event.target.checked)}/> I consent to camera captures and authorize a SkillBridge reviewer to compare my selfies with my photo ID.</label>
   <button type="button" className="btn primary" onClick={start} disabled={!consent||!documentFile||busy}><Camera size={17}/>{busy?'Starting camera…':'Start camera check'}</button>
  </>}
  {(stage==='front'||stage==='pose')&&<>
   <p className="notice">{stage==='front'?'Look straight at the camera. Keep your full face in view.':`Turn your head slightly to your ${challenge?.direction}. Keep your face in view.`}</p>
   <video className="identity-camera" ref={video} autoPlay playsInline muted aria-label="Camera preview"/>
   <button type="button" className="btn primary" onClick={capture} disabled={busy}><ScanFace size={17}/>{stage==='front'?'Capture first selfie':'Capture second selfie'}</button>
  </>}
  {stage==='review'&&<>
   <p className="notice">Your ID photo and both selfies are ready to submit. The camera is off.</p>
   <button type="button" className="btn primary" onClick={send} disabled={busy}>{busy?'Submitting securely…':'Submit identity check'}</button>
  </>}
  {stage!=='intro'&&<button type="button" className="btn outline" disabled={busy} onClick={()=>{
   stopStream();setStage('intro');setChallenge(null);setError('');images.current={}
  }}>Start again</button>}
  {error&&<p className="notice error" role="alert">{error}</p>}
 </div>
}
