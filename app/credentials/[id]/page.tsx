import Image from 'next/image'
import Link from 'next/link'
import { headers } from 'next/headers'
import { notFound } from 'next/navigation'
import QRCode from 'qrcode'
import { CertificateDownload } from '@/components/certificate-download'
import { Back, Shell, Title } from '@/components/ui'
import { requireUser } from '@/lib/auth'
import { certificateSigner, credentialLink } from '@/lib/credential-verification'
import { row } from '@/lib/db'

export default async function CertificatePreview({params}:{params:Promise<{id:string}>}){
 const [user,{id},head]=await Promise.all([requireUser(),params,headers()])
 const record=row('SELECT id,name,skill,level,score,issued FROM credentials WHERE id=? AND owner=? AND revoked IS NULL',id,user.id)
 if(!record)notFound()
 const origin=process.env.PUBLIC_APP_URL||((head.get('x-forwarded-proto')==='https'?'https':'http')+'://'+(head.get('host')||'localhost:3000'))
 const verifyPath='/verify/'+encodeURIComponent(record.id)
 const qr=await QRCode.toDataURL(credentialLink(origin,record.id),{width:184,margin:4,errorCorrectionLevel:'M'})
 const issued=new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'Africa/Lagos'}).format(Number(record.issued))
 return <Shell user={user} active="credentials">
  <Back href="/credentials" label="Back to credentials"/>
  <Title title="Certificate preview" description="Review your certificate before saving or sharing it."
   action={<CertificateDownload id={record.id}/>}/>
  <article className="certificate-preview" aria-label="SkillBridge Certificate of Achievement">
   <header><Image src="/email-logo.png" width={34} height={34} alt=""/><strong>skillbridge.</strong></header>
   <div className="certificate-preview-body">
    <h2>Certificate of Achievement</h2>
    <p>SkillBridge presents this certificate to</p>
    <strong className="certificate-preview-name">{record.name}</strong>
    <p>For successfully completing the SkillBridge assessment in</p>
    <h3>{record.skill}</h3>
    <p>{record.level} · Score {record.score}% · Issued {issued}</p>
   </div>
   <footer>
    <div><strong className="certificate-preview-signature">{certificateSigner}</strong><p>CEO, SkillBridge · Electronically signed</p><p className="credential-id">Credential ID {record.id}</p></div>
    <Link className="certificate-preview-verify" href={verifyPath}><Image src={qr} width={92} height={92} alt="QR code for certificate verification" unoptimized/>Verify certificate</Link>
   </footer>
  </article>
 </Shell>
}
