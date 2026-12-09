import Link from 'next/link'
import { Search, UsersRound } from 'lucide-react'
import { rows,row,serverTime,type RecordRow } from '@/lib/db'
import { ActionForm } from './forms'
import { VerificationBadges } from './identity'
import { param,type Query } from './opportunities'
import { Card,date,Empty,Field,Select } from './ui'

const roles=['member','admin','moderator','support']
const pageSize=25

export function AdminUsers({operator,query}:{operator:RecordRow;query:Query}){
 const search=param(query,'q').trim()
 const requested=param(query,'role')
 const role=roles.includes(requested)?requested:''
 const term='%'+search.replace(/[\\%_]/g,character=>'\\'+character)+'%'
 const filters=[term,term,role,role]
 const where="WHERE (u.email LIKE ? ESCAPE '\\' OR coalesce(p.name,'') LIKE ? ESCAPE '\\') AND (?='' OR u.role=?)"
 const accounts='FROM users u LEFT JOIN profiles p ON p.id=u.id'
 const count=Number(row('SELECT count(*) AS n '+accounts+' '+where,...filters)?.n)
 const pages=Math.max(1,Math.ceil(count/pageSize))
 const page=Math.max(1,Math.min(pages,Math.trunc(Number(param(query,'page')))||1))
 const now=serverTime()
 const users=rows(`SELECT u.id,u.email,u.role,u.created,p.name,p.slug,p.public,
  EXISTS(SELECT 1 FROM email_preferences e WHERE e.owner=u.id AND e.verified=1) AS email_verified,
  (SELECT COUNT(*) FROM sessions s WHERE s.user_id=u.id AND s.expiry>?) AS active_sessions
  ${accounts} ${where} ORDER BY u.created DESC,u.id LIMIT ? OFFSET ?`,now,...filters,pageSize,(page-1)*pageSize)
 const pageLink=(number:number)=>'/admin?'+new URLSearchParams({tab:'users',q:search,role,page:String(number)})
 return <Card title="Registered users" icon={UsersRound} description="Search accounts, review verification status, manage roles, and revoke active sessions.">
  <form method="get" className="search-line">
   <input type="hidden" name="tab" value="users"/>
   <Field name="q" label="Search by name or email" value={search}/>
   <Select name="role" label="Filter by role" value={role} options={[[ '','All roles'],...roles]}/>
   <button type="submit" className="btn primary"><Search size={16}/> Search</button>
   {(search||role)&&<Link className="btn outline" href="/admin?tab=users">Clear filters</Link>}
  </form>
  <p className="muted">{count} {count===1?'account':'accounts'}{count>0&&' · Page '+page+' of '+pages}</p>
  {users.length?users.map(account=><details key={account.id} className="admin-account">
   <summary><span><strong>{account.name||'Profile unavailable'}</strong><span className="muted">{account.email}</span></span><span className="status">{account.role}</span></summary>
   <div className="stack">
    <div className="tags"><span>Joined {date(account.created)}</span><span>{account.email_verified?'Email verified':'Email unverified'}</span><span>{account.active_sessions} active sessions</span></div>
    <VerificationBadges owner={account.id}/>
    {Boolean(account.public)&&account.slug&&<Link href={'/profile/'+encodeURIComponent(account.slug)} className="text-link">View public profile</Link>}
    {account.id!==operator.id?<div className="button-row">
     <ActionForm action="admin-role" id={account.id} inline button="Update role" kind="outline small">
      <Select label="Account role" name="role" options={roles} value={account.role}/>
     </ActionForm>
     {Boolean(account.active_sessions)&&<ActionForm action="admin-revoke-sessions" id={account.id} button="Sign out on all devices" kind="outline small"/>}
    </div>:<Link className="text-link" href="/security">Manage your own sessions</Link>}
   </div>
  </details>):<Empty title="No accounts match your filters"/>}
  {pages>1&&<nav className="button-row" aria-label="User directory pages">
   {page>1&&<Link href={pageLink(page-1)} className="btn outline">Previous page</Link>}
   {page<pages&&<Link href={pageLink(page+1)} className="btn outline">Next page</Link>}
  </nav>}
 </Card>
}
