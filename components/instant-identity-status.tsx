'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

export function InstantIdentityStatus({session}:{session?:string}){
 const router=useRouter()
 const [checking,setChecking]=useState(true)
 useEffect(()=>{
  let attempts=0
  let cancelled=false
  let timer:ReturnType<typeof setTimeout>|undefined
  let controller:AbortController|undefined
  async function poll(){
   controller=new AbortController()
   try{
    const response=await fetch('/api/action',{
     method:'POST',body:new URLSearchParams({_action:'identity-instant-refresh',...(session?{session}:{})}),signal:controller.signal,
    })
    const result=await response.json()
    if(cancelled)return
    if(response.ok&&result.verification&&result.verification!=='pending'){setChecking(false);router.refresh();return}
    if(response.status===401||response.status===404){setChecking(false);return}
   }catch{if(cancelled)return}
   if(++attempts<6)timer=setTimeout(poll,5000)
   else setChecking(false)
  }
  void poll()
  return ()=>{cancelled=true;clearTimeout(timer);controller?.abort()}
 },[router,session])
 return checking?<p className="muted" role="status">Checking the identity service for your result…</p>:null
}
