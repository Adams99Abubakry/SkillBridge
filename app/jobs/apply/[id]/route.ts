import { NextRequest,NextResponse } from 'next/server'
import { current } from '@/lib/auth'
import { hasPassedAssessment } from '@/lib/assessment'
import { row } from '@/lib/db'

export async function GET(request:NextRequest,{params}:{params:Promise<{id:string}>}){
 const {id}=await params
 const user=await current()
 const headers={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}
 const redirect=(path:string)=>NextResponse.redirect(new URL(path,request.url),{headers})
 if(!user)return redirect('/login')
 if(!hasPassedAssessment(user.id))return redirect('/jobs?id='+encodeURIComponent(id))
 const job=row("SELECT url FROM jobs WHERE id=? AND active=1 AND url IS NOT NULL AND (expires IS NULL OR expires>?)",id,Date.now())
 if(!job?.url)return new Response('Listing unavailable',{status:404,headers})
 const destination=new URL(job.url)
 if(destination.protocol!=='https:'||destination.username||destination.password)return new Response('Listing unavailable',{status:404,headers})
 return NextResponse.redirect(destination,{headers})
}
