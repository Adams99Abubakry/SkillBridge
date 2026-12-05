import { current } from '@/lib/auth'
import { row } from '@/lib/db'
import { identityParts,type IdentityPart } from '@/lib/identity'
import { readIdentityEvidence } from '@/lib/identity-files'

export async function GET(_request:Request,{params}:{params:Promise<{id:string;kind:string}>}){
 const headers={'Cache-Control':'private, no-store','Cross-Origin-Resource-Policy':'same-origin','Referrer-Policy':'no-referrer'}
 const missing=()=>new Response('Document unavailable',{status:404,headers})
 const user=await current()
 const {id,kind}=await params
 if(user?.role!=='admin'||!identityParts.includes(kind as IdentityPart))return missing()
 const evidence=row(`SELECT e.* FROM identity_evidence e JOIN identity_checks i ON i.id=e.check_id
  WHERE i.id=? AND i.owner<>? AND (i.status='pending' OR (i.status='verified' AND i.face_verified=0)) AND i.expires>?`,id,user.id,Date.now())
 if(!evidence)return missing()
 const image=await readIdentityEvidence(id,kind as IdentityPart,evidence.location,evidence.bytes as unknown as Uint8Array|null).catch(()=>null)
 if(!image)return missing()
 return new Response(new Uint8Array(image),{headers:{...headers,'Content-Type':'image/jpeg','Content-Disposition':'inline','X-Content-Type-Options':'nosniff'}})
}
