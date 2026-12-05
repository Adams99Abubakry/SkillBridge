'use client'

import { useSyncExternalStore } from 'react'

export const inviteStorageKey='skillbridge-admin-invitation'
const valid=/^[A-Za-z0-9_-]{43}$/
function subscribe(refresh:()=>void){
 const fragment=window.location.hash.match(/^#admin-invite=([A-Za-z0-9_-]{43})$/)
 if(fragment){
  try{
   sessionStorage.setItem(inviteStorageKey,fragment[1])
   window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search)
  }catch{}
  refresh()
 }
 return ()=>{}
}
function snapshot(){
 const fragment=window.location.hash.match(/^#admin-invite=([A-Za-z0-9_-]{43})$/)?.[1]
 if(fragment)return fragment
 try{
  const token=sessionStorage.getItem(inviteStorageKey)||''
  return valid.test(token)?token:''
 }catch{return ''}
}

export function AdminInvitation(){
 const token=useSyncExternalStore(subscribe,snapshot,()=>'')
 if(!token)return null
 return <>
  <input type="hidden" name="admin_invite" value={token}/>
  <p className="notice">Administrator invitation detected. Use the email address the invitation was issued for.</p>
 </>
}
