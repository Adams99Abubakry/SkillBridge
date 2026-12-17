import { current } from '@/lib/auth'
import { certificatePDF } from '@/lib/certificate'
import { credentialLink } from '@/lib/credential-verification'
import { row } from '@/lib/db'

export const runtime='nodejs'

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  const [user,{id}] = await Promise.all([current({loadForGuest:false}),params])
  const headers = {'Cache-Control':'private, no-store'}
  if(!user)return new Response('Sign in to download your certificate.',{status:401,headers})
  const record = row('SELECT id,name,skill,level,score,issued FROM credentials WHERE id=? AND owner=? AND revoked IS NULL',id,user.id)
  if(!record)return new Response('Certificate unavailable.',{status:404,headers})
  try {
    const origin = process.env.PUBLIC_APP_URL||request.url
    const bytes = await certificatePDF({
      id:record.id,name:record.name,skill:record.skill,level:record.level,
      score:Number(record.score),issued:Number(record.issued),
    },credentialLink(origin,record.id))
    return new Response(new Uint8Array(bytes),{headers:{
      ...headers,
      'Content-Type':'application/pdf',
      'Content-Disposition':'attachment; filename="SkillBridge-Certificate.pdf"',
    }})
  } catch(error) {
    console.error('SkillBridge certificate generation failed',error instanceof Error?{name:error.name,message:error.message}:null)
    return new Response('Could not generate your certificate. Try again.',{status:503,headers})
  }
}
