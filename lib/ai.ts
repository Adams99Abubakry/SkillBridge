import { getVercelOidcToken } from '@vercel/oidc'
import type { BridgewiseTurn } from './bridgewise-types'

export async function model(system:string,input:string,maxTokens=70,options?:{history:BridgewiseTurn[];gateway?:boolean}){
  const gatewayToken = options?.gateway
    ? process.env.AI_GATEWAY_API_KEY || await getVercelOidcToken().catch(()=>null)
    : null
  const endpoint = gatewayToken ? 'https://ai-gateway.vercel.sh/v1' : process.env.AI_BASE_URL
  const name = gatewayToken ? 'google/gemini-2.5-flash-lite' : process.env.AI_MODEL
  const key = gatewayToken || process.env.AI_API_KEY
  if(!endpoint || !name){
    if(options?.gateway)console.warn('Bridgewise provider credentials unavailable')
    return null
  }
  try{
    const response=await fetch(endpoint.replace(/\/$/,'')+'/chat/completions',{
      method:'POST', headers:{'Content-Type':'application/json',...(key?{Authorization:'Bearer '+key}:{})},
      body:JSON.stringify({model:name,messages:[{role:'system',content:system},...(options?.history??[]),{role:'user',content:input}],temperature:0.35,max_tokens:maxTokens}),
      signal:AbortSignal.timeout(options ? 25000 : 55000),cache:'no-store'
    })
    if(!response.ok){
      if(options?.gateway)console.warn('Bridgewise model HTTP status',response.status)
      return null
    }
    const data=await response.json()
    const answer=data.choices?.[0]?.message?.content
    return typeof answer==='string' && answer.trim()?answer.trim().slice(0,options?4800:2500):null
  }catch(error){
    if(options?.gateway)console.warn('Bridgewise model request failed',error instanceof Error?error.name:'unknown')
    return null
  }
}
