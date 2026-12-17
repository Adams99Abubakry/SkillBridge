'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowUpRight, BriefcaseBusiness, CircleHelp, LoaderCircle, Send, Sparkles, X, Zap } from 'lucide-react'
import type { BridgewiseListing, BridgewiseMode, BridgewiseTurn } from '@/lib/bridgewise-types'

type Message = BridgewiseTurn & {listings?:BridgewiseListing[];browse?:string}
type Answer = {answer?:string;error?:string;listings?:BridgewiseListing[];browse?:string}
const modes = [
  {id:'chat',label:'Ask anything',icon:CircleHelp,placeholder:'Ask a question or describe what you need…'},
  {id:'jobs',label:'Find jobs',icon:BriefcaseBusiness,placeholder:'Search by job title, skill or location…'},
  {id:'gigs',label:'Find gigs',icon:Zap,placeholder:'Search gigs by keyword, e.g. logo design…'},
] as const
const starters = [
  ['Practice an interview','Run a mock interview for my role. Ask one question at a time and give feedback after each answer.'],
  ['Improve my CV','Help me improve my CV. Ask me for the role and the experience I want to highlight.'],
  ['Draft a proposal','Help me draft a short freelance proposal. Ask for the brief and my relevant experience.'],
] as const

export function Bridgewise(){
  const [open,setOpen] = useState(false)
  const [access,setAccess] = useState<'checking'|'guest'|'signed-in'|'unavailable'>('checking')
  const launcher = useRef<HTMLButtonElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const thread = useRef<HTMLDivElement>(null)
  const [mode,setMode] = useState<BridgewiseMode>('chat')
  const [messages,setMessages] = useState<Message[]>([])
  const [prompt,setPrompt] = useState('')
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const sending = useRef(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const selected = modes.find(item=>item.id===mode)!

  useEffect(()=>{
    function openFromLink(){
      if(window.location.hash==='#bridgewise')setOpen(true)
    }
    openFromLink()
    window.addEventListener('hashchange',openFromLink)
    return ()=>window.removeEventListener('hashchange',openFromLink)
  },[])

  useEffect(()=>{
    if(!open)return
    closeButton.current?.focus()
    const controller = new AbortController()
    async function checkAccess(){
      try {
        const response=await fetch('/api/bridgewise',{signal:controller.signal,cache:'no-store'})
        if(!response.ok)throw new Error('Session check failed')
        const data:{signedIn:boolean}=await response.json()
        if(!controller.signal.aborted)setAccess(data.signedIn?'signed-in':'guest')
      } catch {
        if(!controller.signal.aborted)setAccess('unavailable')
      }
    }
    void checkAccess()
    return ()=>controller.abort()
  },[open])

  useEffect(()=>{
    if(open && messages.length && thread.current)thread.current.scrollTop=thread.current.scrollHeight
  },[open,messages,busy,error])

  function close(restoreFocus=true){
    setOpen(false)
    if(restoreFocus)launcher.current?.focus()
  }

  async function send(text:string,requestMode:BridgewiseMode){
    const message = text.trim()
    if(!message||sending.current)return
    sending.current=true
    setBusy(true)
    setError('')
    setPrompt('')
    const history=messages.slice(-8).map(({role,content})=>({role,content:content.slice(0,1500)}))
    setMessages(previous=>[...previous,{role:'user',content:message}])
    try{
      const response=await fetch('/api/bridgewise',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({mode:requestMode,message,history})})
      const data:Answer=await response.json()
      if(response.status===401)setAccess('guest')
      if(!response.ok||!data.answer)throw new Error(data.error||'Could not get a response. Try again.')
      setMessages(previous=>[...previous,{role:'assistant',content:data.answer!,listings:data.listings,browse:data.browse}])
    }catch(cause){
      setMessages(previous=>previous.slice(0,-1))
      setPrompt(message)
      setError(cause instanceof Error?cause.message:'Could not connect. Try again.')
    }finally{
      sending.current=false
      setBusy(false)
    }
  }

  function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    void send(prompt,mode)
  }

  return <div className="bridgewise-widget" onKeyDown={event=>{
    if(open&&event.key==='Escape'){event.preventDefault();close()}
  }}>
    <button ref={launcher} type="button" className="bridgewise-launcher" aria-controls="bridgewise-panel" aria-expanded={open}
      aria-label={open?'Close Bridgewise chat':'Open Bridgewise chat'} onClick={()=>open?close():setOpen(true)}>
      <span className="bridgewise-launcher-emblem">{open?<X size={17}/>:<Sparkles size={19}/>}</span><span>Chat with <strong>Bridgewise</strong></span>
    </button>
    <section id="bridgewise-panel" className="bridgewise-chat" role="dialog" aria-label="Bridgewise chat" hidden={!open}>
    <div className="bridgewise-top">
      <div className="bridgewise-mark"><Sparkles size={21}/></div>
      <div><strong>Bridgewise</strong><p>AI chat and opportunity search</p></div>
      {access==='signed-in'&&messages.length>0&&<button className="btn outline small bridgewise-reset" type="button" disabled={busy} onClick={()=>{
        setMessages([]);setPrompt('');setError('');input.current?.focus()
      }}>New chat</button>}
      <button ref={closeButton} type="button" className="icon-button bridgewise-close" aria-label="Minimize Bridgewise" onClick={()=>close()}><X size={19}/></button>
    </div>
    {access!=='signed-in' ? <div className="bridgewise-access">
      {access==='checking'&&<p role="status">Opening chat…</p>}
      {access==='unavailable'&&<p role="alert">Chat is temporarily unavailable. Close and reopen it to try again.</p>}
      {access==='guest'&&<>
        <h2>Meet your SkillBridge assistant</h2>
        <p>Sign in to ask questions, practise interviews, or search current jobs and gigs.</p>
        <div className="button-row">
          <Link href="/login" className="btn primary" onClick={()=>close(false)}>Log in</Link>
          <Link href="/register" className="btn outline" onClick={()=>close(false)}>Create an account</Link>
        </div>
      </>}
    </div> : <>
    <div ref={thread} className="bridgewise-thread" role="log" aria-label="Conversation" aria-busy={busy}>
      {!messages.length&&<div className="bridgewise-welcome">
        <h2>What can I help you with?</h2>
        <p>Ask a question, work through a draft, or search live listings using the job and gig tools below.</p>
        <div className="bridgewise-starters">
          {starters.map(([label,text])=><button type="button" key={label} disabled={busy} onClick={()=>{setMode('chat');void send(text,'chat')}}>{label}<ArrowUpRight size={15}/></button>)}
        </div>
      </div>}
      {messages.map((message,index)=><article className={'bridgewise-turn '+message.role} key={index}>
        <strong>{message.role==='user'?'You':'Bridgewise'}</strong>
        <p>{message.content}</p>
        {message.listings?.map(item=><Link key={item.href} className="bridgewise-result" href={item.href} onClick={()=>close(false)}>
          <span><b>{item.title}</b><small>{item.detail}</small></span><ArrowUpRight size={17}/>
        </Link>)}
        {message.browse&&<Link className="text-link" href={message.browse} onClick={()=>close(false)}>Browse all opportunities <ArrowUpRight size={15}/></Link>}
      </article>)}
      {busy&&<div className="bridgewise-status" role="status"><LoaderCircle className="spin" size={17}/> Working on it…</div>}
      {error&&<p className="notice error" role="alert">{error}</p>}
    </div>
    <form className="bridgewise-composer" onSubmit={submit}>
      <div className="bridgewise-tools" aria-label="Chat tools">
        {modes.map(({id,label,icon:Icon})=><button key={id} type="button" disabled={busy} aria-pressed={mode===id} onClick={()=>{setMode(id);input.current?.focus()}}><Icon size={15}/>{label}</button>)}
        {mode==='jobs'&&<button type="button" disabled={busy} onClick={()=>void send('For me','jobs')}>Match my profile</button>}
        {mode==='gigs'&&<button type="button" disabled={busy} onClick={()=>void send('For me','gigs')}>Latest gigs</button>}
      </div>
      <div className="bridgewise-input">
        <textarea ref={input} aria-label={selected.label} placeholder={selected.placeholder} value={prompt} maxLength={1500} rows={2}
          onChange={event=>setPrompt(event.target.value)} onKeyDown={event=>{
            if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();void send(prompt,mode)}
          }}/>
        <button className="btn primary" type="submit" disabled={busy||!prompt.trim()} aria-label="Send message"><Send size={18}/></button>
      </div>
      <small>Chat prompts are sent to an AI provider. Keep passwords and ID numbers out of the chat.</small>
    </form>
    </>}
    </section>
  </div>
}
