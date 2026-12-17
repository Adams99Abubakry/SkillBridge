'use client'

import { useRef, useState } from 'react'
import { Download } from 'lucide-react'

export function CertificateDownload({id}:{id:string}){
 const downloading=useRef(false)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 async function download(){
  if(downloading.current)return
  downloading.current=true
  setBusy(true)
  setError('')
  try{
   const response=await fetch('/api/credentials/'+encodeURIComponent(id)+'/certificate')
   if(!response.ok||!response.headers.get('content-type')?.startsWith('application/pdf')){
    setError(response.status===401?'Your session expired. Sign in again to download your certificate.':'Could not download your PDF. Please try again.')
    return
   }
   const url=URL.createObjectURL(await response.blob())
   const link=document.createElement('a')
   link.href=url
   link.download='SkillBridge-Certificate.pdf'
   document.body.append(link)
   link.click()
   link.remove()
   setTimeout(()=>URL.revokeObjectURL(url),30_000)
  } catch {
   setError('Could not download your PDF. Please try again.')
  } finally {
   downloading.current=false
   setBusy(false)
  }
 }
 return <div>
  <button type="button" className="btn primary" disabled={busy} onClick={download}><Download size={17}/> {busy?'Preparing PDF…':'Download PDF'}</button>
  {error&&<p className="notice error" role="alert">{error}</p>}
 </div>
}
