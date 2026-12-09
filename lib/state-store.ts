import { AsyncLocalStorage } from 'node:async_hooks'
import { createCipheriv,createDecipheriv,randomBytes } from 'node:crypto'
import { mkdtempSync,readFileSync,rmSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync,backup } from 'node:sqlite'
import { brotliCompressSync,brotliDecompressSync,constants as compression } from 'node:zlib'
import { BlobPreconditionFailedError, BlobNotFoundError, BlobError, get, head, put } from '@vercel/blob'
import { blobDatabase } from './hosting'

const format='SB01'
const maximum=32*1024*1024
const pathname='system/'+(process.env.VERCEL_ENV==='production'?'production':'preview')+'/state.sbdb'
const active=new AsyncLocalStorage<DatabaseSync>()
let cached:{db:DatabaseSync;etag:string;directory:string}|undefined
let pending:Promise<void>|undefined
let readiness=0

export class StateConflict extends Error {}
function key(){
 const value=Buffer.from(process.env.SKILLBRIDGE_STATE_KEY||'','base64')
 if(value.length!==32)throw new Error('Invalid state encryption key')
 return value
}
function seal(bytes:Buffer){
 const iv=randomBytes(12)
 const cipher=createCipheriv('aes-256-gcm',key(),iv)
 cipher.setAAD(Buffer.from(format+pathname))
 const encrypted=Buffer.concat([cipher.update(brotliCompressSync(bytes,{params:{[compression.BROTLI_PARAM_QUALITY]:4}})),cipher.final()])
 return Buffer.concat([Buffer.from(format),iv,cipher.getAuthTag(),encrypted])
}
function open(bytes:Buffer){
 if(bytes.subarray(0,4).toString()!==format || bytes.length>maximum)throw new Error('Invalid database snapshot')
 const decipher=createDecipheriv('aes-256-gcm',key(),bytes.subarray(4,16))
 decipher.setAAD(Buffer.from(format+pathname))
 decipher.setAuthTag(bytes.subarray(16,32))
 return brotliDecompressSync(Buffer.concat([decipher.update(bytes.subarray(32)),decipher.final()]),{maxOutputLength:maximum})
}
function workspace(bytes?:Buffer){
 const directory=mkdtempSync(join(tmpdir(),'skillbridge-'))
 const path=join(directory,'data.db')
 try{
  if(bytes)writeFileSync(path,bytes,{mode:0o600})
  return {db:new DatabaseSync(path),directory}
 }catch(error){rmSync(directory,{recursive:true,force:true});throw error}
}
async function load(etag?:string){
 const result=await get(pathname,{access:'private',useCache:false,ifNoneMatch:etag})
 if(!result)return {etag:undefined,bytes:undefined}
 if(result.statusCode===304)return {etag:result.blob.etag||etag,bytes:undefined}
 if(!result.stream)throw new Error('Missing database snapshot')
 return {etag:result.blob.etag,bytes:open(Buffer.from(await new Response(result.stream).arrayBuffer()))}
}
function normalizeEtag(value:string){
 return value.trim().replace(/^W\//,'').replace(/^"|"$/g,'')
}
async function loadForWrite(){
 const version=await load()
 if(version.etag)return {...version,etag:normalizeEtag(version.etag)}
 if(!version.bytes)return version
 // Older Blob responses may omit the version header. Avoid overwriting without it.
 const current=await head(pathname).catch(error=>{
  if(error instanceof BlobNotFoundError)return null
  throw error
 })
 if(current){
  const confirmed=await load()
  if(confirmed.etag&&normalizeEtag(confirmed.etag)===normalizeEtag(current.etag))return {...confirmed,etag:current.etag}
 }
 throw new StateConflict('The database version could not be confirmed')
}
export function stateDatabase(){
 return active.getStore()||cached?.db
}
export async function hydrateState(initialize:(db:DatabaseSync)=>void,force=false){
 if(!blobDatabase||active.getStore()||(!force&&Date.now()-readiness<1200))return
 if(pending)return pending
 pending=(async()=>{
  const latest=await load(cached?.etag||undefined)
  if(latest.etag&&latest.etag===cached?.etag){readiness=Date.now();return}
  const next=workspace(latest.bytes)
  try{
   initialize(next.db)
   const previous=cached
   cached={db:next.db,etag:latest.etag||'',directory:next.directory}
   readiness=Date.now()
   if(previous){previous.db.close();rmSync(previous.directory,{recursive:true,force:true})}
  }catch(error){next.db.close();rmSync(next.directory,{recursive:true,force:true});throw error}
 })()
 try{await pending}finally{pending=undefined}
}

export async function mutateState<T>(initialize:(db:DatabaseSync)=>void,callback:()=>Promise<T>){
 if(!blobDatabase||active.getStore())return callback()
 const latest=await loadForWrite()
 const working=workspace(latest.bytes)
 try{
  initialize(working.db)
  const changes=()=>Number(working.db.prepare('SELECT total_changes() AS n').get()?.n||0)
  const before=changes()
  const result=await active.run(working.db,callback)
  if(changes()===before)return result
  const exportPath=join(working.directory,'snapshot')
  await backup(working.db,exportPath)
  const bytes=readFileSync(exportPath)
  if(bytes.length>maximum)throw new Error('Pilot state exceeds supported size')
  try{
   await put(pathname,seal(bytes),{
    access:'private',contentType:'application/octet-stream',addRandomSuffix:false,cacheControlMaxAge:60,
    ...(latest.etag?{ifMatch:latest.etag,allowOverwrite:true}:{allowOverwrite:false}),
   })
  }catch(error){
   if(error instanceof BlobPreconditionFailedError||(error instanceof BlobError&&/already exists|overwrite/i.test(error.message)))throw new StateConflict('A concurrent change was saved first')
   throw error
  }
  readiness=0
  return result
 }finally{
  working.db.close()
  rmSync(working.directory,{recursive:true,force:true})
 }
}
