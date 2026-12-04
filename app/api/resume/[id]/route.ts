import { current } from '@/lib/auth'
import { resumeBytes } from '@/lib/resume-storage'
import { row } from '@/lib/db'
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
  const user=await current()
  if(!user)return new Response('Sign in required',{status:401})
  const {id}=await params
  const file=row(`SELECT r.* FROM resumes r WHERE r.id=? AND (r.owner=? OR EXISTS (
    SELECT 1 FROM applications a JOIN jobs j ON a.job=j.id JOIN companies c ON j.company=c.id
    WHERE a.resume=r.id AND a.owner=r.owner AND c.owner=? AND c.status='Verified'))`,id,user.id,user.id)
  if(!file)return new Response('Resume unavailable',{status:404})
  const bytes=await resumeBytes({id:file.id,data:file.data}).catch(()=>null)
  if(!bytes)return new Response('Resume unavailable',{status:503})
  return new Response(new Uint8Array(bytes),{headers:{'Content-Type':'application/octet-stream','Content-Disposition':"attachment; filename*=UTF-8''"+encodeURIComponent(file.name).replace(/['()]/g,character=>'%'+character.charCodeAt(0).toString(16)),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
}
