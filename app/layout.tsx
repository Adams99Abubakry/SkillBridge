import './globals.css'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import Script from 'next/script'
import { Bridgewise } from '@/components/bridgewise'
import { SessionLifecycle } from '@/components/session-lifecycle'
export const metadata:Metadata={title:{default:'SkillBridge — Your skills. Your proof. Your opportunity.',template:'%s · SkillBridge'},description:'Prove your skills, earn verifiable credentials and find meaningful work. Built for talent in Nigeria and beyond.'}
export default function Layout({children}:{children:ReactNode}){return <html lang="en" data-theme="dark" data-scroll-behavior="smooth" suppressHydrationWarning><body><SessionLifecycle/><Script id="skillbridge-theme" strategy="beforeInteractive" dangerouslySetInnerHTML={{__html:"try{document.documentElement.dataset.theme=localStorage.getItem('skillbridge-theme')||'dark'}catch{}"}}/><a className="skip-link" href="#main">Skip to content</a>{children}<Bridgewise/></body></html>}
