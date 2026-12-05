import { timingSafeEqual } from 'node:crypto'
import { audit,digest,row,run } from './db'

export function reservedAdminEmail(){return process.env.ADMIN_INVITE_EMAIL?.trim().toLowerCase()}

export function canUseAdminInvite(address:string,token:string){
 const hash=process.env.ADMIN_INVITE_HASH||''
 const expires=Number(process.env.ADMIN_INVITE_EXPIRES)
 if(address!==reservedAdminEmail()||!/^[a-f0-9]{64}$/i.test(hash)||!/^[A-Za-z0-9_-]{43}$/.test(token)||!Number.isFinite(expires)||expires<=Date.now())return false
 const match=timingSafeEqual(Buffer.from(hash,'hex'),Buffer.from(digest(token),'hex'))
 return match&&!row('SELECT key FROM app_meta WHERE key=?','admin-invite:'+hash)
}

export function redeemAdminInvite(owner:string,address:string,token:string){
 if(!canUseAdminInvite(address,token))return false
 const hash=process.env.ADMIN_INVITE_HASH!
 const used=run('INSERT OR IGNORE INTO app_meta(key,value) VALUES(?,?)','admin-invite:'+hash,String(Date.now()))
 if(!used.changes)return false
 run("UPDATE users SET role='admin' WHERE id=? AND email=?",owner,address)
 run('DELETE FROM sessions WHERE user_id=?',owner)
 audit(owner,'Administrator invitation redeemed',owner)
 return true
}
