import * as oidc from 'openid-client'
const providers={
 google:{issuer:'https://accounts.google.com',name:'Google'},
 linkedin:{issuer:'https://www.linkedin.com/oauth',name:'LinkedIn'},
} as const
export type Provider=keyof typeof providers
export function oauthSettings(provider:string){
 if(!Object.hasOwn(providers,provider))return null
 const key=provider as Provider
 const prefix=key.toUpperCase()
 const client=process.env[prefix+'_CLIENT_ID']
 const secret=process.env[prefix+'_CLIENT_SECRET']
 return client&&secret?{...providers[key],key,client,secret}:null
}
export const oauthProviders=()=>Object.keys(providers).flatMap(key=>oauthSettings(key)?[{key,name:providers[key as Provider].name}]:[])
const configs=new Map<Provider,Promise<oidc.Configuration>>()
export function config(settings:NonNullable<ReturnType<typeof oauthSettings>>){
 let value=configs.get(settings.key)
 if(!value){
  value=oidc.discovery(new URL(settings.issuer),settings.client,settings.secret).catch(error=>{configs.delete(settings.key);throw error})
  configs.set(settings.key,value)
 }
 return value
}
