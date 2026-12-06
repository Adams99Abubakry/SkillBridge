import { NextRequest,NextResponse } from 'next/server'
import * as oidc from 'openid-client'
import { audit,id,row,run,transaction,withMutation } from '@/lib/db'
import { createSession,limit,passwordHash,sessionCookie,sessionMaxAge,token } from '@/lib/auth'
import { catalogOnly } from '@/lib/hosting'
import { config,oauthSettings } from '@/lib/oauth'
export async function GET(request:NextRequest,{params}:{params:Promise<{provider:string}>}){
 const {provider}=await params
 return withMutation(()=>oauth(request,provider)).catch(()=>new Response('Sign-in service unavailable',{status:503}))
}
async function oauth(request:NextRequest,provider:string){
 const settings=oauthSettings(provider)
 if(catalogOnly||!settings||!process.env.PUBLIC_APP_URL)return new Response('This sign-in provider is unavailable.',{status:404})
 const publicUrl=new URL(process.env.PUBLIC_APP_URL)
 const callback=new URL('/api/oauth/'+provider,publicUrl)
 const cookie='sb_oauth_'+provider
 const secure=publicUrl.protocol==='https:'
 const failure=()=>{const result=NextResponse.redirect(new URL('/login?oauth=failed',publicUrl));result.cookies.delete(cookie);return result}
 try{
  const client=await config(settings)
  const params=request.nextUrl.searchParams
  if(!params.has('code')&&!params.has('error')){
   const ip=request.headers.get('x-real-ip')||request.headers.get('x-forwarded-for')?.split(',').at(-1)||'local'
   if(!limit('oauth:'+ip,20,600000))return new Response('Too many sign-in attempts.',{status:429})
   const verifier=oidc.randomPKCECodeVerifier(),state=oidc.randomState(),nonce=oidc.randomNonce()
   const url=oidc.buildAuthorizationUrl(client,{redirect_uri:callback.href,scope:'openid profile email',code_challenge:await oidc.calculatePKCECodeChallenge(verifier),code_challenge_method:'S256',state,nonce})
   const result=NextResponse.redirect(url)
   result.cookies.set(cookie,[verifier,state,nonce].join('.'),{httpOnly:true,secure,sameSite:'lax',path:callback.pathname,maxAge:600})
   return result
  }
  const stateCookie=request.cookies.get(cookie)?.value
  if(!stateCookie||params.has('error'))return failure()
  const [verifier,state,nonce]=stateCookie.split('.')
  callback.search=request.nextUrl.search
  const tokens=await oidc.authorizationCodeGrant(client,callback,{pkceCodeVerifier:verifier,expectedState:state,expectedNonce:nonce,idTokenExpected:true})
  const subject=tokens.claims()?.sub
  if(!subject)return failure()
  const identity=row('SELECT owner FROM oauth_identities WHERE provider=? AND subject=?',provider,subject)
  let owner=identity?.owner
  if(!owner){
   const profile=await oidc.fetchUserInfo(client,tokens.access_token,subject)
   const email=profile.email?.trim().toLowerCase()
   if(!email||profile.email_verified!==true||row('SELECT id FROM users WHERE email=?',email))return failure()
   const name=profile.name?.slice(0,80)||email.split('@')[0]
   const generated=await passwordHash(token())
   owner=transaction(()=>{
    const owner=id()
    const slug=(name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,50)||'member')+'-'+owner.slice(0,8)
    run('INSERT INTO users(id,email,password,created) VALUES(?,?,?,?)',owner,email,generated,Date.now())
    run('INSERT INTO profiles(id,slug,name) VALUES(?,?,?)',owner,slug,name)
    run('INSERT INTO oauth_identities VALUES(?,?,?)',provider,subject,owner)
    audit(owner,'OAuth registration',owner)
    return owner
   })
  }
  const account=row('SELECT recovery FROM users WHERE id=?',owner)
  const session=createSession(owner,request.headers.get('user-agent')||'Unknown device')
  audit(owner,'Successful sign-in',owner)
  const result=NextResponse.redirect(new URL(account?.recovery?'/dashboard':'/security?initial=1',publicUrl))
  result.cookies.set(sessionCookie,session,{httpOnly:true,secure,sameSite:'lax',path:'/',maxAge:sessionMaxAge})
  result.cookies.set(cookie,'',{httpOnly:true,secure,sameSite:'lax',path:callback.pathname,maxAge:0})
  return result
 }catch{return failure()}
}
