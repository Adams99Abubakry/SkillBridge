'use client'

import { Menu } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { usePathname } from 'next/navigation'

export function MobileMenu({label,children}:{label:string;children:ReactNode}){
 const menu=useRef<HTMLDetailsElement>(null)
 const trigger=useRef<HTMLElement>(null)
 const pathname=usePathname()
 const previousPathname=useRef(pathname)

 useEffect(()=>{
  if(previousPathname.current!==pathname&&menu.current)menu.current.open=false
  previousPathname.current=pathname
 },[pathname])

 return <details ref={menu} className="mobile-menu" onKeyDown={event=>{
  if(event.key==='Escape'&&menu.current?.open){
   menu.current.open=false
   trigger.current?.focus()
  }
 }} onClick={event=>{
  if(event.target instanceof Element&&event.target.closest('a')&&menu.current)menu.current.open=false
 }}>
  <summary ref={trigger} className="btn outline" aria-label={label}><Menu size={18}/> Menu</summary>
  <div className="mobile-menu-panel">{children}</div>
 </details>
}
