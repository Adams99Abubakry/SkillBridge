import Image from 'next/image'
import Link from 'next/link'
import QRCode from 'qrcode'
import { headers } from 'next/headers'
import { BadgeCheck, ShieldAlert } from 'lucide-react'
import { Card, date, Footer, Header, Title } from '@/components/ui'
import { current } from '@/lib/auth'
import { certificateSigner, credentialLink } from '@/lib/credential-verification'
import { row } from '@/lib/db'
export default async function Verify({params}:{params:Promise<{id:string}>}){
 const [{id},head,user]=await Promise.all([params,headers(),current()])
 const record=row('SELECT id,name,skill,level,score,issued,revoked FROM credentials WHERE id=?',id)
 const origin=process.env.PUBLIC_APP_URL||((head.get('x-forwarded-proto')==='https'?'https':'http')+'://'+(head.get('x-forwarded-host')||head.get('host')||'localhost:3000'))
 const link=credentialLink(origin,id)
 const qr=record?await QRCode.toDataURL(link,{width:180,margin:2}):null
 return <><Header signed={Boolean(user)}/><main id="main" className="wrap public-content verification"><Title eyebrow="CREDENTIAL VERIFICATION" title={record?record.skill:'Credential unavailable'} description={record?'Issued by SkillBridge':'Check the credential ID and try again.'}/>
 {record&&qr?<Card icon={record.revoked?ShieldAlert:BadgeCheck}><div className="credential-layout"><div><span className={'status '+(record.revoked?'revoked':'')}>{record.revoked?'Revoked':'Valid credential'}</span><h2>{record.name}</h2><p>{record.level} · {record.score}%</p><p>Issued {date(record.issued)}</p>{!record.revoked&&<p>Certificate signed electronically by {certificateSigner}, CEO of SkillBridge.</p>}<p className="muted credential-id">Credential ID {record.id}</p></div><Image src={qr} width={180} height={180} alt="QR code for this credential verification page" unoptimized/></div><a className="btn outline" href={'https://www.linkedin.com/sharing/share-offsite/?url='+encodeURIComponent(link)} target="_blank" rel="noreferrer">Share on LinkedIn</a></Card>:<Card><p>There is no issued credential with this ID.</p><Link className="btn primary" href="/verify">Check another credential</Link></Card>}</main><Footer/></>
}
