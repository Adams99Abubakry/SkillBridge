'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

export function InstantIdentityStatus(){
 const router=useRouter()
 useEffect(()=>{
  let attempts=0
  let cancelled=false
  let timer:ReturnType<typeof setTimeout>|undefined
  let controller:AbortController|undefined
  async function poll(){
   controller=new AbortController()
   try{
    const response=await fetch('/api/action',{
     method:'POST',body:new URLSearchParams({_action:'identity-instant-refresh'}),signal:controller.signal,
    })
    const result=await response.json()
    if(cancelled)return
    if(response.ok&&result.verification&&result.verification!=='pending'){router.refresh();return}
    if(response.status===401||response.status===404)return
   }catch{if(cancelled)return}
   if(++attempts<9)timer=setTimeout(poll,3500)
  }
  void poll()
  return ()=>{cancelled=true;clearTimeout(timer);controller?.abort()}
 },[router])
 return <p className="muted" role="status">Checking the identity service for your result…</p>
}
