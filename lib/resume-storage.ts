import { del,get,put } from '@vercel/blob'
import { row } from './db'
export const privateObjectsEnabled=()=>Boolean(process.env.BLOB_READ_WRITE_TOKEN)
export async function saveResumeObject(owner:string,id:string,bytes:Buffer){
 const object=await put('resumes/'+owner+'/'+id,Buffer.from(bytes),{access:'private',contentType:'application/octet-stream',addRandomSuffix:true})
 return object.url
}
export async function deleteResumeObject(url:string){
 await del(url)
}
export async function resumeBytes(resume:{id:string;data:unknown}){
 const object=row('SELECT url FROM resume_objects WHERE resume=?',resume.id)
 if(!object)return Buffer.from(resume.data as Uint8Array)
 const result=await get(object.url,{access:'private',useCache:false})
 if(!result||result.statusCode!==200||!result.stream)throw new Error('Private resume is unavailable')
 return Buffer.from(await new Response(result.stream).arrayBuffer())
}
