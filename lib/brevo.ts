import { z } from 'zod'

const email = z.email()
const escapeHTML = (value: string) => value.replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!)

export function emailSettings() {
  const key = process.env.BREVO_API_KEY?.trim()
  const sender = process.env.BREVO_SENDER_EMAIL?.trim()
  const codeSecret = process.env.EMAIL_CODE_SECRET?.trim()
  const origin = process.env.PUBLIC_APP_URL
  if (!key || !sender || !email.safeParse(sender).success || !codeSecret || codeSecret.length < 32 || !origin) return null
  try {
    const url = new URL(origin)
    if (url.protocol !== 'https:' && !(url.protocol === 'http:' && process.env.VERCEL !== '1')) return null
    return { key, sender, codeSecret, origin: url.origin }
  } catch { return null }
}

export type EmailMessage = {
  subject: string
  body: string
  listings?: {title:string;details:string;href:string}[]
  links?: {label:string;href:string}[]
  code?: string
  href?: string
  action?: string
  preferences?: boolean
}

export function renderEmail(message: EmailMessage, origin: string) {
  const url = message.href?.startsWith('/') && !message.href.startsWith('//') && !message.href.includes('\\')
    ? new URL(message.href, origin).href : undefined
  const title = escapeHTML(message.subject)
  const body = escapeHTML(message.body).replace(/\r?\n/g, '<br>')
  const action = escapeHTML(message.action ?? 'Open SkillBridge')
  const logo = escapeHTML(new URL('/email-logo.png', origin).href)
  const settings = escapeHTML(new URL('/notifications', origin).href)
  const listings = (message.listings??[]).map(item=>({...item,url:new URL(item.href,origin).href}))
  const links=(message.links??[]).flatMap(item=>item.href.startsWith('/')&&!item.href.startsWith('//')&&!item.href.includes('\\')
    ? [{label:item.label,url:new URL(item.href,origin).href}]:[])
  const htmlContent = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;background:#edf2eb;color:#202824;font-family:Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#edf2eb"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #d8e2d6;border-radius:14px">
<tr><td bgcolor="#152019" style="padding:24px 26px;border-radius:13px 13px 0 0;border-bottom:3px solid #bdf36f">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td><img src="${logo}" width="36" height="36" alt="" style="display:block;border:0"></td>
<td style="padding-left:10px;color:#ffffff;font-size:24px;font-weight:bold;letter-spacing:-1px">skillbridge<span style="color:#bdf36f">.</span></td></tr></table></td></tr>
<tr><td style="padding:30px 26px 32px"><h1 style="margin:0 0 14px;font-size:29px;line-height:1.2;letter-spacing:-.8px;color:#18241a">${title}</h1>
<p style="margin:0;color:#405047;font-size:16px;line-height:1.6;overflow-wrap:anywhere">${body}</p>
${listings.length ? `<ul style="padding:0;list-style:none;margin:18px 0 0">${listings.map(item=>
  `<li style="padding:12px 0;border-top:1px solid #d8e2d6"><a style="font-weight:bold;color:#315814" href="${escapeHTML(item.url)}">${escapeHTML(item.title)}</a><br><span style="color:#52615a;font-size:14px">${escapeHTML(item.details)}</span></li>`).join('')}</ul>` : ''}
${message.code ? `<p style="margin:24px 0 12px;padding:18px 10px;text-align:center;background:#e5f1dc;border:1px solid #cadaaa;border-radius:8px;color:#223c12;font:bold 30px/1.25 monospace;letter-spacing:.24em">${escapeHTML(message.code)}</p>
<p style="margin:0;color:#52615a;font-size:13px;line-height:1.55">This code expires in 10 minutes and can only be used once. If you didn’t request it, you can ignore this email.</p>` : ''}
${url ? `<p style="margin:24px 0 0"><a href="${escapeHTML(url)}" style="display:inline-block;background:#315814;color:#fff;border-radius:7px;padding:13px 20px;text-decoration:none;font-weight:bold">${action}</a></p>` : ''}
${links.map(item=>`<p style="margin:14px 0 0"><a style="color:#315814;font-weight:bold" href="${escapeHTML(item.url)}">${escapeHTML(item.label)}</a></p>`).join('')}
</td></tr><tr><td bgcolor="#f4f7f2" style="padding:17px 26px;border-top:1px solid #d8e2d6;border-radius:0 0 13px 13px;color:#52615a;font-size:12px;line-height:1.55">
SkillBridge${message.preferences ? ` · <a href="${settings}" style="color:#315814">Email preferences</a>` : ''}</td></tr></table></td></tr></table></body></html>`
  const textContent = [
    'SkillBridge', message.subject, message.body,
    ...listings.map(item=>[item.title,item.details,item.url].join('\n')),
    message.code && `Code: ${message.code}\nExpires in 10 minutes. If you didn’t request it, you can ignore this email.`,
    url && `${message.action ?? 'Open SkillBridge'}: ${url}`,
    ...links.map(item=>`${item.label}: ${item.url}`),
    message.preferences && `Email preferences: ${new URL('/notifications', origin).href}`,
  ].filter(Boolean).join('\n\n')
  return { htmlContent, textContent }
}

export async function sendEmail(to: string, message: EmailMessage) {
  const settings = emailSettings()
  if (!settings) throw new Error('Brevo is not configured')
  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': settings.key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      sender: { email: settings.sender, name: 'SkillBridge' },
      to: [{ email: to }],
      subject: message.subject,
      ...renderEmail(message, settings.origin),
    }),
    signal: AbortSignal.timeout(7000),
    cache: 'no-store',
  })
  return response.status
}
