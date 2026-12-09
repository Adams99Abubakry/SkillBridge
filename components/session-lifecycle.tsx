'use client'

import { useEffect } from 'react'

const changeKey='skillbridge-session-change'
const checkKey='skillbridge-session-check'
const checkEvery=24*60*60*1000

export function publishSessionChange(freshSession=false){
 try{
  if(freshSession)sessionStorage.setItem(checkKey,String(Date.now()))
  else sessionStorage.removeItem(checkKey)
  localStorage.setItem(changeKey,String(Date.now()))
 }catch{}
}

export function SessionLifecycle(){
 useEffect(()=>{
  const restore=(event:PageTransitionEvent)=>{if(event.persisted)window.location.reload()}
  const change=(event:StorageEvent)=>{if(event.key===changeKey)window.location.reload()}
  window.addEventListener('pageshow',restore)
  window.addEventListener('storage',change)
  return ()=>{
   window.removeEventListener('pageshow',restore)
   window.removeEventListener('storage',change)
  }
 },[])
 return null
}

export function KeepSession(){
 useEffect(()=>{
  let checking=false
  async function refresh(){
   if(checking||document.hidden)return
   try{if(Date.now()-Number(sessionStorage.getItem(checkKey)||0)<checkEvery)return}catch{}
   checking=true
   try{
    const result=await fetch('/api/action',{method:'POST',body:new URLSearchParams({_action:'refresh-session'})})
    if(result.status===401){window.location.reload();return}
    if(result.ok){try{sessionStorage.setItem(checkKey,String(Date.now()))}catch{}}
   }catch{}finally{checking=false}
  }
  void refresh()
  window.addEventListener('focus',refresh)
  document.addEventListener('visibilitychange',refresh)
  const interval=setInterval(refresh,checkEvery)
  return ()=>{
   window.removeEventListener('focus',refresh)
   document.removeEventListener('visibilitychange',refresh)
   clearInterval(interval)
  }
 },[])
 return null
}
