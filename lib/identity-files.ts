import { createCipheriv,createDecipheriv,randomBytes } from 'node:crypto'
import { del,get,put } from '@vercel/blob'
import sharp from 'sharp'
import { blobDatabase } from './hosting'
import { IDENTITY_RETENTION_DAYS,type IdentityPart } from './identity'

export async function verifiedImage(part:FormDataEntryValue|null,kind:IdentityPart){
 const limit=kind==='document'?2_500_000:550_000
 if(!(part instanceof File)||part.size===0||part.size>limit)return null
 if(!['image/jpeg','image/png','image/webp'].includes(part.type))return null
 try{
  const image=sharp(Buffer.from(await part.arrayBuffer()),{limitInputPixels:14_000_000,failOn:'warning'})
  const original=await image.metadata()
  if(!original.format||!['jpeg','png','webp'].includes(original.format)||original.width<320||original.height<240)return null
  return await image.rotate().resize({width:kind==='document'?1800:960,height:kind==='document'?1800:960,fit:'inside',withoutEnlargement:true}).jpeg({quality:84}).toBuffer()
 }catch{return null}
}

function evidenceKey(){
 const key=Buffer.from(process.env.SKILLBRIDGE_STATE_KEY||'','base64')
 if(key.length!==32)throw new Error('Identity storage encryption is unavailable')
 return key
}

export async function storeIdentityEvidence(checkId:string,images:Record<IdentityPart,Buffer>){
 const raw=Buffer.from(JSON.stringify(Object.fromEntries(Object.entries(images).map(([key,bytes])=>[key,bytes.toString('base64')]))))
 if(!blobDatabase)return {location:null,bytes:raw}
 const nonce=randomBytes(12)
 const seal=createCipheriv('aes-256-gcm',evidenceKey(),nonce)
 seal.setAAD(Buffer.from('identity:'+checkId))
 const encrypted=Buffer.concat([seal.update(raw),seal.final()])
 const object=await put('identity/'+checkId,Buffer.concat([nonce,seal.getAuthTag(),encrypted]),{
  access:'private',contentType:'application/octet-stream',addRandomSuffix:true,ttlDays:IDENTITY_RETENTION_DAYS,
 })
 return {location:object.url,bytes:null}
}

export async function readIdentityEvidence(checkId:string,kind:IdentityPart,location:string|null,bytes:Uint8Array|null){
 let raw:Buffer
 if(location){
  const object=await get(location,{access:'private',useCache:false})
  if(!object||object.statusCode!==200||!object.stream)return null
  const sealed=Buffer.from(await new Response(object.stream).arrayBuffer())
  const open=createDecipheriv('aes-256-gcm',evidenceKey(),sealed.subarray(0,12))
  open.setAAD(Buffer.from('identity:'+checkId))
  open.setAuthTag(sealed.subarray(12,28))
  raw=Buffer.concat([open.update(sealed.subarray(28)),open.final()])
 }else if(bytes){raw=Buffer.from(bytes)}
 else return null
 const parts=JSON.parse(raw.toString()) as Record<IdentityPart,string>
 return parts[kind]?Buffer.from(parts[kind],'base64'):null
}

export async function discardIdentityEvidence(locations:string[]){
 if(!locations.length)return
 await del([...new Set(locations)])
}
