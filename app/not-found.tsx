import Link from 'next/link'
import { Footer,Header,Title } from '@/components/ui'
export default function NotFound(){return <><Header/><main id="main" className="wrap public-content"><Title title="Page unavailable" description="This page may have moved, or it may be private."/><Link className="btn primary" href="/">Back to SkillBridge</Link></main><Footer/></>}
