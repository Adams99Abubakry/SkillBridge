import { row,run,audit,transaction,withMutation } from '../lib/db'

const email=process.argv[2]?.toLowerCase()
if(!email)throw new Error('Provide the email address of an existing SkillBridge account.')
withMutation(async()=>transaction(()=>{
 const user=row('SELECT id FROM users WHERE email=?',email)
 if(!user)throw new Error('Account was not found.')
 run("UPDATE users SET role='admin' WHERE id=?",user.id)
 run('DELETE FROM sessions WHERE user_id=?',user.id)
 audit(null,'Administrator role granted by operator',user.id)
})).then(()=>console.log('Administrator role granted.')).catch(error=>{
 console.error(error instanceof Error?error.message:'Administrator role could not be granted.')
 process.exitCode=1
})
