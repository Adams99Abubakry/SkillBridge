import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { catalogOnly } from './hosting'
import { digest, ready, row, run, transaction } from './db'

const derive = promisify(scrypt)
export const sessionCookie = 'sb_session'
export const sessionMaxAge=30*86400
const ttl=sessionMaxAge*1000
export const token = ()=>randomBytes(32).toString('base64url')
export async function passwordHash(password:string){
  const salt = randomBytes(16).toString('hex')
  const hash = await derive(password,salt,64) as Buffer
  return salt+':'+hash.toString('hex')
}
export async function matches(password:string,stored?:string){
  const [salt, hash] = (stored || '00000000000000000000000000000000:'+ '00'.repeat(64)).split(':')
  return timingSafeEqual(await derive(password,salt,64) as Buffer,Buffer.from(hash,'hex')) && Boolean(stored)
}
export async function current({loadForGuest=true}={}){
  if(catalogOnly)return undefined
  const cookie=(await cookies()).get(sessionCookie)?.value
  if(cookie||loadForGuest)await ready(Boolean(cookie))
  if(!cookie) return undefined
  return row(`SELECT p.*,u.email,u.role,s.token AS session,s.expiry AS session_expiry FROM sessions s JOIN users u ON u.id=s.user_id
    JOIN profiles p ON p.id=u.id WHERE s.token=? AND s.expiry>?`,digest(cookie),Date.now())
}
export async function requireUser(){
  const user=await current()
  if(!user) redirect('/login')
  return user
}
export function createSession(owner:string,device:string){
  const value=token()
  run('INSERT INTO sessions VALUES(?,?,?,?,?)',digest(value),owner,Date.now(),Date.now()+ttl,device.slice(0,220))
  return value
}
export function sessionNeedsRenewal(expiry:number,now=Date.now()){
 return expiry>now&&expiry-now<ttl/2
}
export function renewSession(hash:string){
 const now=Date.now()
 return run('UPDATE sessions SET expiry=? WHERE token=? AND expiry>? AND expiry<?',
  now+ttl,hash,now,now+ttl/2).changes
}
export function limit(key:string,maximum:number,window:number){
  return transaction(()=>{
    const now=Date.now()
    const rate=row('SELECT * FROM rate_limits WHERE key=?',key)
    if(!rate || Number(rate.expiry)<=now){
      run('INSERT OR REPLACE INTO rate_limits VALUES(?,1,?)',key,now+window)
      return true
    }
    if(Number(rate.attempts)>=maximum) return false
    run('UPDATE rate_limits SET attempts=attempts+1 WHERE key=?',key)
    return true
  })
}
