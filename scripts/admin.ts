import { row,run,audit,transaction } from '../lib/db'
const email=process.argv[2]?.toLowerCase()
if(!email)throw new Error('Provide the email address of an existing SkillBridge account.')
transaction(()=>{
 const user=row('SELECT id FROM users WHERE email=?',email)
 if(!user)throw new Error('Account was not found.')
 run("UPDATE users SET role='admin' WHERE id=?",user.id)
 audit(null,'Administrator role granted by operator',user.id)
})
console.log('Administrator role granted.')
