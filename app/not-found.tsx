import Link from 'next/link'
import { Footer,Header,Title } from '@/components/ui'
import { current } from '@/lib/auth'
export default async function NotFound(){const user=await current();return <><Header signed={Boolean(user)}/><main id="main" className="wrap public-content"><Title title="Page unavailable" description="This page may have moved, or it may be private."/><Link className="btn primary" href="/">Back to SkillBridge</Link></main><Footer/></>}
