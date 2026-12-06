'use client'

import { useState } from 'react'
import { Eye,EyeOff } from 'lucide-react'

export function PasswordField({label='Password',name='password',fresh=false}:{label?:string;name?:string;fresh?:boolean}){
 const [visible,setVisible]=useState(false)
 return <label>{label}
  <span className="password-field">
   <input name={name} type={visible?'text':'password'} minLength={fresh?12:undefined} maxLength={128} required
    autoComplete={fresh?'new-password':'current-password'}/>
   <button type="button" className="icon-button" aria-label={visible?'Hide '+label.toLowerCase():'Show '+label.toLowerCase()} onClick={()=>setVisible(previous=>!previous)}>
    {visible?<EyeOff size={18}/>:<Eye size={18}/>}
   </button>
  </span>
 </label>
}
