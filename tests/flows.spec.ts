import { test,expect,type APIRequestContext,type Browser } from '@playwright/test'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
const origin='http://127.0.0.1:3010'
const password='testing-password-only-42'
const db=()=>new DatabaseSync(join(process.env.SKILLBRIDGE_TEST_DATA!,'skillbridge.sqlite'))
async function post(request:APIRequestContext,action:string,form:Record<string,string>={},status=200){
 const response=await request.post('/api/action',{headers:{origin},form:{_action:action,...form}})
 expect(response.status(),await response.text()).toBe(status)
 return response.json()
}
async function account(browser:Browser,name:string){
 const context=await browser.newContext({baseURL:origin})
 const email=name.toLowerCase().replaceAll(' ','-')+'@skillbridge.test'
 const result=await post(context.request,'register',{email,name,password})
 const connection=db()
 const record=connection.prepare('SELECT id FROM users WHERE email=?').get(email) as {id:string}
 connection.close()
 return {context,request:context.request,id:record.id,recovery:result.recovery as string,email}
}
test('Responsive landing page and account recovery',async({page,browser})=>{
 await page.setViewportSize({width:390,height:844})
 await page.goto('/')
 await expect(page.getByRole('heading',{level:1})).toContainText('Show the work.')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
 await page.getByRole('button',{name:'Assessment',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Work a real scenario'})).toBeVisible()
 await page.getByRole('link',{name:'Create an account'}).first().click()
 await page.getByLabel('Full name').fill('Recovery Test')
 await page.getByLabel('Email address').fill('recovery-test@skillbridge.test')
 await page.getByLabel('Password',{exact:true}).fill(password)
 await page.getByRole('button',{name:'Create account'}).click()
 await expect(page.getByRole('heading',{name:'Save your recovery code'})).toBeVisible()
 const code=await page.locator('code').innerText()
 await page.getByRole('button',{name:'I’ve saved it'}).click()
 await expect(page.getByRole('heading',{name:'My profile'})).toBeVisible()
 const guest=await browser.newContext({baseURL:origin})
 await post(guest.request,'recover',{email:'recovery-test@skillbridge.test',code,password:password+'1'})
 await post(guest.request,'recover',{email:'recovery-test@skillbridge.test',code,password:password+'2'},401)
 await post(guest.request,'login',{email:'recovery-test@skillbridge.test',password:password+'1'})
 await post(guest.request,'password',{current:password+'1',password:password+'3'})
 await post(guest.request,'rotate',{current:password+'3'})
 await page.goto('/dashboard')
 await expect(page).toHaveURL(/\/login/)
 await guest.close()
})
test('Private profiles, resume protection, score, credential verification and interview',async({browser})=>{
 const member=await account(browser,'Assessment Candidate')
 const guest=await browser.newContext({baseURL:origin})
 const page=await member.context.newPage()
 const guestPage=await guest.newPage()
 const profile={slug:'assessment-candidate',name:'Assessment Candidate',country:'Nigeria',location:'Lagos',years:'2',skills:'JavaScript',career_role:'software',headline:'Software developer'}
 await post(member.request,'profile',profile)
 expect((await guestPage.goto('/profile/assessment-candidate'))?.status()).toBe(404)
 await post(member.request,'profile',{...profile,public:'on'})
 await post(member.request,'portfolio',{title:'Sample test portfolio',detail:'Created by the isolated browser test.'})
 await guestPage.goto('/profile/assessment-candidate')
 await expect(guestPage.getByRole('heading',{name:'Assessment Candidate'})).toBeVisible()
 const file=await member.request.post('/api/action',{headers:{origin},multipart:{_action:'resume',file:{name:'test.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\nTest document')}}})
 expect(file.status()).toBe(200)
 const connection=db()
 const resume=connection.prepare('SELECT id FROM resumes WHERE owner=?').get(member.id) as {id:string}
 expect((await guest.request.get('/api/resume/'+resume.id)).status()).toBe(401)
 expect((await member.request.get('/api/resume/'+resume.id)).status()).toBe(200)
 const start=await post(member.request,'start-assessment',{id:'javascript'})
 await page.goto(start.href)
 const attempt=start.href.split('/').at(-1)
 const record=connection.prepare('SELECT snapshot FROM attempts WHERE id=?').get(attempt) as {snapshot:string}
 const answers=JSON.parse(record.snapshot) as {answer:number}[]
 for(const [index,question] of answers.entries())await page.locator('input[name=q'+index+'][value="'+question.answer+'"]').check()
 await page.getByRole('button',{name:'Submit assessment'}).click()
 await expect(page.getByRole('heading',{name:'Score · 100%'})).toBeVisible()
 await page.getByRole('link',{name:'View your credential'}).click()
 await expect(page.getByText('Valid credential')).toBeVisible()
 await guestPage.goto(page.url())
 await expect(guestPage.getByAltText('QR code for this credential verification page')).toBeVisible()
 const interview=await post(member.request,'start-assessment',{id:'interview'})
 await page.goto(interview.href)
 await page.getByLabel('Your answer or transcript').fill('I would use Promise.allSettled to keep successful results.')
 await page.getByRole('button',{name:'Send answer'}).click()
 await expect(page.getByText(/You mentioned Promise\.allSettled/)).toBeVisible()
 const interviewId=interview.href.split('/').at(-1)
 await post(member.request,'interview',{id:interviewId,answer:'I would retry the failed operation only.'})
 await post(member.request,'interview',{id:interviewId,answer:'I would simulate a network rejection in a test.'})
 const interviewRow=connection.prepare('SELECT status FROM attempts WHERE id=?').get(interviewId) as {status:string}
 expect(interviewRow.status).toBe('Awaiting review')
 expect((await guest.request.post('/api/paystack/webhook',{data:{event:'charge.success'}})).status()).toBe(401)
 expect((await member.request.post('/api/action',{headers:{origin:'https://another-origin.test'},form:{_action:'logout'}})).status()).toBe(403)
 connection.close()
 await Promise.all([member.context.close(),guest.close()])
})
test('Verified hiring, proposals, milestones, messaging and administration',async({browser})=>{
 const recruiter=await account(browser,'Hiring Test')
 const candidate=await account(browser,'Candidate Test')
 const operator=await account(browser,'Operator Test')
 await post(recruiter.request,'company',{name:'Isolated test company',website:'https://example.test',location:'Lagos',detail:'Testing fixture'})
 const connection=db()
 const company=connection.prepare('SELECT id FROM companies WHERE owner=?').get(recruiter.id) as {id:string}
 await post(candidate.request,'admin-company',{id:company.id,status:'Verified'},403)
 connection.prepare("UPDATE users SET role='admin' WHERE id=?").run(operator.id)
 await post(operator.request,'admin-company',{id:company.id,status:'Verified'})
 await post(candidate.request,'profile',{slug:'candidate-test',name:'Candidate Test',country:'Nigeria',location:'Lagos',years:'3',skills:'React',career_role:'software',public:'on'})
 const nextYear=new Date(Date.now()+365*86400000).toISOString().slice(0,10)
 await post(recruiter.request,'job',{title:'Isolated test developer',detail:'Testing only',location:'Lagos',industry:'Technology',work:'Remote',kind:'Full-time',level:'Intermediate',skills:'React',min:'100000',max:'200000',currency:'NGN',expires:nextYear})
 const job=connection.prepare('SELECT id FROM jobs WHERE company=?').get(company.id) as {id:string}
 const page=await recruiter.context.newPage()
 await page.goto('/talent?skill=React')
 await expect(page.getByRole('heading',{name:'Candidate Test'})).toBeVisible()
 await post(recruiter.request,'shortlist',{id:candidate.id})
 await post(candidate.request,'save-job',{id:job.id})
 await post(candidate.request,'apply',{id:job.id,cover:'Application for testing'})
 const application=connection.prepare('SELECT id FROM applications WHERE owner=?').get(candidate.id) as {id:string}
 await post(recruiter.request,'application-status',{id:application.id,status:'Interview'})
 await post(recruiter.request,'message',{id:candidate.id,body:'Thanks for applying.'})
 const candidatePage=await candidate.context.newPage()
 await candidatePage.goto('/messages?with='+recruiter.id)
 await expect(candidatePage.getByText('Thanks for applying.')).toBeVisible()
 await post(recruiter.request,'project',{title:'Test freelance project',detail:'Testing only',category:'Software',skills:'React',budget:'25000',currency:'NGN',deadline:nextYear})
 const project=connection.prepare('SELECT id FROM projects WHERE owner=?').get(recruiter.id) as {id:string}
 await post(candidate.request,'proposal',{id:project.id,detail:'I can deliver.',rate:'20000'})
 const proposal=connection.prepare('SELECT id FROM proposals WHERE project=?').get(project.id) as {id:string}
 await post(recruiter.request,'award',{id:proposal.id})
 const contract=connection.prepare('SELECT id FROM contracts WHERE project=?').get(project.id) as {id:string}
 await post(recruiter.request,'milestone',{id:contract.id,title:'Delivery',due:nextYear})
 const milestone=connection.prepare('SELECT id FROM milestones WHERE contract=?').get(contract.id) as {id:string}
 await post(candidate.request,'approve',{id:milestone.id},403)
 await post(candidate.request,'deliver',{id:milestone.id,detail:'Delivered test materials.'})
 await post(recruiter.request,'approve',{id:milestone.id})
 await post(recruiter.request,'complete',{id:contract.id})
 await post(candidate.request,'review',{id:contract.id,rating:'5',detail:'Test review'})
 await post(candidate.request,'dispute',{id:contract.id,detail:'Test dispute'})
 await candidatePage.goto('/contracts')
 await expect(candidatePage.getByText('Test review',{exact:false})).toBeVisible()
 connection.close()
 await Promise.all([recruiter.context.close(),candidate.context.close(),operator.context.close()])
})

test('Role-specific assessments require sign-in and match the member profile',async({page,browser})=>{
 await page.goto('/assessments')
 await expect(page).toHaveURL(/\/login/)
 const professional=await account(browser,'Finance Role')
 const another=await account(browser,'Service Role')
 for(const [member,role,name] of [[professional,'finance','Finance Role'],[another,'sales','Service Role']] as const){
  await post(member.request,'profile',{name,slug:role+'-role',country:'Nigeria',career_role:role,years:'2'})
 }
 await post(professional.request,'start-assessment',{id:'javascript'},403)
 await post(professional.request,'start-assessment',{id:'role-sales'},403)
 const first=await post(professional.request,'start-assessment',{id:'role-finance'})
 const second=await post(another.request,'start-assessment',{id:'role-sales'})
 const financePage=await professional.context.newPage()
 const servicePage=await another.context.newPage()
 await financePage.goto(first.href)
 await servicePage.goto(second.href)
 await expect(financePage.getByText(/monthly reconciliation/)).toBeVisible()
 await expect(servicePage.getByText(/unexpected charge/)).toBeVisible()
 await Promise.all([professional.context.close(),another.context.close()])
})
