import { Header,Footer } from '@/components/ui'
import { Landing } from '@/components/landing'
import { current } from '@/lib/auth'
import { row } from '@/lib/db'
export default async function Home(){
 const user=await current()
 const official=Number(row('SELECT COUNT(*) AS n FROM jobs WHERE source IS NOT NULL AND active=1')?.n||0)
 return <><Header signed={Boolean(user)}/><main id="main"><Landing signed={Boolean(user)} official={official}/></main><Footer/></>
}
