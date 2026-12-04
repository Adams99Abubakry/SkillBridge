import { row } from '@/lib/db'
import { catalogOnly } from '@/lib/hosting'
export const dynamic='force-dynamic'
export function GET(){
 const listings=Number(row('SELECT COUNT(*) n FROM jobs WHERE active=1 AND source IS NOT NULL')?.n||0)
 return Response.json({status:'ok',mode:catalogOnly?'catalog':'full-stack',officialListings:listings},{headers:{'Cache-Control':'no-store'}})
}
