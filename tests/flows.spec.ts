import { test,expect,type APIRequestContext,type Browser } from '@playwright/test'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import sharp from 'sharp'
import { evaluateIdentity } from '../lib/didit'
import { gigSource } from '../lib/gigs'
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
 await post(context.request,'register',{email,name,password})
 const connection=db()
 const record=connection.prepare('SELECT id FROM users WHERE email=?').get(email) as {id:string}
 connection.close()
 return {context,request:context.request,id:record.id,email}
}
test('Responsive landing, password visibility and account security',async({page,browser})=>{
 await page.setViewportSize({width:390,height:844})
 await page.goto('/')
 await expect(page.getByRole('heading',{level:1})).toContainText('Show the work.')
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
 const mainMenu=page.locator('summary[aria-label="Main menu"]')
 await expect(page.getByRole('navigation',{name:'Main navigation'})).toHaveCount(0)
 await mainMenu.click()
 await expect(page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Find jobs'})).toBeVisible()
 await mainMenu.press('Escape')
 await expect(page.getByRole('navigation',{name:'Main navigation'})).toHaveCount(0)
 await page.getByRole('button',{name:'Assessment',exact:true}).click()
 await expect(page.getByRole('heading',{name:'Work a real scenario'})).toBeVisible()
 await page.getByRole('link',{name:'Create an account'}).first().click()
 await page.getByLabel('Full name').fill('Recovery Test')
 await page.getByLabel('Email address').fill('recovery-test@skillbridge.test')
 await page.getByLabel('Password',{exact:true}).fill(password)
 await page.getByRole('button',{name:'Show password'}).click()
 await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('type','text')
 await page.getByRole('button',{name:'Hide password'}).click()
 await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('type','password')
 await page.getByRole('button',{name:'Create account'}).click()
 await expect(page.getByRole('heading',{name:'My profile'})).toBeVisible()
 await page.locator('summary[aria-label="Workspace menu"]').click()
 await page.getByRole('navigation',{name:'Workspace navigation'}).getByRole('link',{name:'Overview'}).click()
 await expect(page).toHaveURL(/\/dashboard$/)
 await expect(page.getByRole('navigation',{name:'Workspace navigation'})).toHaveCount(0)
 await page.goto('/verify/example-credential')
 await mainMenu.click()
 const menu=page.locator('.site-header .mobile-menu')
 await expect(menu.getByRole('link',{name:'Dashboard'})).toBeVisible()
 await expect(menu.getByRole('link',{name:'Log in'})).toHaveCount(0)
 await expect(menu.getByRole('link',{name:'Get started'})).toHaveCount(0)
 await page.goto('/register')
 await expect(page).toHaveURL(/\/dashboard$/)
 const connection=db()
 const originalExpiry=Date.now()+3600000
 connection.prepare('UPDATE sessions SET expiry=? WHERE user_id=(SELECT id FROM users WHERE email=?)')
  .run(originalExpiry,'recovery-test@skillbridge.test')
 const renewed=await page.request.post('/api/action',{headers:{origin},form:{_action:'refresh-session'}})
 expect(renewed.status()).toBe(200)
 expect(renewed.headers()['set-cookie']).toContain('Max-Age=2592000')
 connection.close()
 await page.goto('/')
 await page.evaluate(()=>window.scrollTo({top:600,behavior:'instant'}))
 expect(await page.locator('.site-header').evaluate(el=>el.getBoundingClientRect().top)).toBe(0)
 await page.goto('/workspace-profile')
 await page.evaluate(()=>window.scrollTo({top:500,behavior:'instant'}))
 expect(await page.locator('.sidebar').evaluate(el=>el.getBoundingClientRect().top)).toBe(0)
 const guest=await browser.newContext({baseURL:origin})
 await post(guest.request,'recover',{email:'recovery-test@skillbridge.test',code:'legacy-secret',password:password+'1'},503)
 await post(guest.request,'login',{email:'recovery-test@skillbridge.test',password})
 await post(guest.request,'password',{current:password,password:password+'3'})
 await page.goto('/dashboard')
 await expect(page).toHaveURL(/\/login/)
 await guest.close()
})
test('Private profiles, resume protection, score, credential verification and instant coding assessment',async({browser})=>{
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
 const attempt=await post(member.request,'start-assessment',{id:'quiz-software'})
 const attemptId=attempt.href.split('/').at(-1)
 await page.goto(attempt.href)
 await expect(page.getByRole('heading',{name:'Before you begin'})).toBeVisible()
 await expect(page.getByRole('radio')).toHaveCount(0)
 await post(member.request,'submit-assessment',{id:attemptId},403)
 await page.getByRole('checkbox',{name:/read the instructions/}).check()
 await page.getByRole('button',{name:'Start assessment'}).click()
 await expect(page.getByRole('radio').first()).toBeVisible()
 const saved=connection.prepare('SELECT snapshot FROM attempts WHERE id=?').get(attemptId) as {snapshot:string}
 const questions=JSON.parse(saved.snapshot) as {answer:number}[]
 expect(questions).toHaveLength(20)
 for(const [index,question] of questions.entries())
  await page.locator('input[name=q'+index+'][value="'+question.answer+'"]').check()
 expect(await page.locator('textarea').evaluate(element=>['copy','cut','paste','drop'].map(type=>
  element.dispatchEvent(new Event(type,{bubbles:true,cancelable:true}))))).toEqual([false,false,false,false])
 await page.getByLabel('JavaScript code').fill('function sumPositive(values){ return values.reduce((sum,n)=>sum+(n>0?n:0),0) }')
 await page.getByRole('button',{name:'Submit for instant grade'}).click()
 await expect(page.getByRole('heading',{name:'Score · 100%'})).toBeVisible()
 await expect(page.getByText('Code tests passed · 6 of 6')).toBeVisible()
 const answers=connection.prepare('SELECT answers FROM attempts WHERE id=?').get(attemptId) as {answers:string}
 expect(JSON.parse(answers.answers).activity.paste).toBe(1)
 await post(member.request,'submit-assessment',{id:attemptId},409)
 await page.getByRole('link',{name:'View your credential'}).click()
 await expect(page.getByText('Valid credential')).toBeVisible()
 await guestPage.goto(page.url())
 await expect(guestPage.getByAltText('QR code for this credential verification page')).toBeVisible()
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
 const external='https://example.test/careers/apply'
 connection.prepare(`INSERT INTO jobs(id,organization,title,detail,location,work,kind,level,skills,industry,url,checked,created)
 VALUES('external-check','Example Employer','External role','Official listing','Lagos','Remote','Full-time','Entry level','','Technology',?,?,?)`).run(external,Date.now(),Date.now())
 const externalGate=()=>candidate.request.get('/jobs/apply/external-check',{maxRedirects:0})
 expect((await externalGate()).headers().location).toContain('/jobs?id=external-check')
 await post(candidate.request,'apply',{id:job.id},403)
 const submit=async(code:string)=>{
  const attempt=await post(candidate.request,'start-assessment',{id:'quiz-software'})
  const id=attempt.href.split('/').at(-1)
  await post(candidate.request,'accept-assessment',{id,agreement:'on'})
  const saved=connection.prepare('SELECT snapshot FROM attempts WHERE id=?').get(id) as {snapshot:string}
  const questions=JSON.parse(saved.snapshot) as {answer:number}[]
  await post(candidate.request,'submit-assessment',{id,code,...Object.fromEntries(questions.map(({answer},index)=>['q'+index,String(answer)]))})
 }
 await submit('while(true) {}')
 await post(candidate.request,'apply',{id:job.id},403)
 await submit('function sumPositive(values){ return values.filter(n=>n>0).reduce((a,b)=>a+b,0) }')
 expect((await externalGate()).headers().location).toBe(external)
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
 await post(professional.request,'start-assessment',{id:'quiz-sales'},403)
 const first=await post(professional.request,'start-assessment',{id:'quiz-finance'})
 const second=await post(another.request,'start-assessment',{id:'quiz-sales'})
 await post(professional.request,'accept-assessment',{id:first.href.split('/').at(-1),agreement:'on'})
 await post(another.request,'accept-assessment',{id:second.href.split('/').at(-1),agreement:'on'})
 const financePage=await professional.context.newPage()
 const servicePage=await another.context.newPage()
 await financePage.goto(first.href)
 await servicePage.goto(second.href)
 await expect(financePage.getByText(/bank reconciliation/)).toBeVisible()
 await expect(financePage.locator('textarea')).toHaveCount(0)
 await expect(servicePage.getByText(/unexpected charge/)).toBeVisible()
 await Promise.all([professional.context.close(),another.context.close()])
})

test('Identity badge follows private ID and face review',async({browser,page})=>{
 const candidate=await account(browser,'Identity Check Candidate')
 const other=await account(browser,'Identity Review Operator')
 const conn=db()
 conn.prepare("UPDATE users SET role='admin' WHERE id=?").run(other.id)
 const profile={slug:'identity-test',name:'Identity Check Candidate',country:'Nigeria',career_role:'finance',years:'2',public:'on'}
 await post(candidate.request,'profile',profile)
 const ownPage=await candidate.context.newPage()
 const view=()=>page.goto('/profile/identity-test')
 await ownPage.goto('/identity')
 await expect(ownPage.getByRole('heading',{name:'Identity verification'})).toBeVisible()
 await ownPage.getByText('Request manual verification',{exact:true}).click()
 await expect(ownPage.getByRole('button',{name:'Start camera check'})).toBeDisabled()
 await view()
 await expect(page.getByText('Verified User',{exact:true})).toHaveCount(0)
 const challenge=await post(candidate.request,'identity-challenge')
 const upload=async(colour:string)=>{return {name:'fixture.jpg',mimeType:'image/jpeg',buffer:await sharp({
  create:{width:420,height:320,channels:3,background:colour}
 }).jpeg().toBuffer()}}
 const [documentFile,front,pose]=await Promise.all(['#275988','#9a6092','#124826'].map(upload))
 const payload={_action:'identity-submit',challenge:challenge.challenge,document_type:'passport',consent:'yes',document:documentFile,front,pose}
 const invalid=await candidate.request.post('/api/action',{headers:{origin},multipart:{...payload,pose:front}})
 expect(invalid.status()).toBe(400)
 await ownPage.addInitScript(()=>{
  Object.defineProperty(navigator.mediaDevices,'getUserMedia',{value:async()=>{
   const canvas=document.createElement('canvas')
   canvas.width=640
   canvas.height=480
   const canvasContext=canvas.getContext('2d')!
   let frame=0
   const paint=()=>{
    canvasContext.fillStyle='#'+((5000+frame++*2713)%0xffffff).toString(16).padStart(6,'0')
    canvasContext.fillRect(0,0,640,480)
   }
   paint()
   const timer=setInterval(paint,80)
   window.addEventListener('pagehide',()=>clearInterval(timer),{once:true})
   return canvas.captureStream(12)
  }})
 })
 await ownPage.reload()
 await ownPage.getByText('Request manual verification',{exact:true}).click()
 await ownPage.getByLabel('Photo of the ID page or side with your name and face').setInputFiles(documentFile)
 await ownPage.getByLabel(/I consent to camera captures/).check()
 await ownPage.getByRole('button',{name:'Start camera check'}).click()
 await ownPage.waitForFunction(()=>Boolean(document.querySelector('video')?.videoWidth))
 await ownPage.getByRole('button',{name:'Capture first selfie'}).click()
 await expect(ownPage.getByText(/Turn your head slightly/)).toBeVisible()
 await ownPage.waitForFunction(()=>Boolean(document.querySelector('video')?.videoWidth))
 await ownPage.getByRole('button',{name:'Capture second selfie'}).click()
 await ownPage.getByRole('button',{name:'Submit identity check'}).click()
 await expect(ownPage.getByRole('heading',{name:'ID review pending'})).toBeVisible()
 await view()
 await expect(page.getByText('Verified User',{exact:true})).toHaveCount(0)
 const selected=conn.prepare('SELECT id FROM identity_checks WHERE owner=?').get(candidate.id) as {id:string}
 const image='/api/identity/documents/'+selected.id+'/front'
 expect((await candidate.request.get(image)).status()).toBe(404)
 expect((await page.request.get(image)).status()).toBe(404)
 expect((await other.request.get(image)).headers()['content-type']).toBe('image/jpeg')
 const reviewPage=await other.context.newPage()
 await reviewPage.goto('/admin')
 await expect(reviewPage.getByRole('heading',{name:'Identity review queue'})).toBeVisible()
 await expect(reviewPage.getByRole('link',{name:'Open photo ID'})).toBeVisible()
 await post(candidate.request,'admin-identity',{id:selected.id,decision:'verified',photo_id:'yes',face_match:'yes'},403)
 await post(other.request,'admin-identity',{id:selected.id,decision:'verified',face_match:'yes'},400)
 await post(other.request,'admin-identity',{id:selected.id,decision:'verified',photo_id:'yes'})
 await view()
 await expect(page.getByText('Verified User',{exact:true})).toBeVisible()
 await expect(page.getByTitle('Photo ID and face verified')).toHaveCount(0)
 await post(other.request,'admin-identity',{id:selected.id,decision:'verified',face_match:'yes'})
 expect((await other.request.get(image)).status()).toBe(404)
 expect(conn.prepare('SELECT 1 FROM identity_evidence WHERE check_id=?').get(selected.id)).toBeUndefined()
 await view()
 await expect(page.getByTitle('Photo ID and face verified')).toBeVisible()
 await post(candidate.request,'project',{title:'One-time spreadsheet cleanup',detail:'Isolated test brief',skills:'Data analysis',category:'Finance',currency:'USD',deadline:new Date(Date.now()+86400000*10).toISOString().slice(0,10),short_gig:'yes',gig_hours:'2',gig_rate:'5'},400)
 conn.prepare(`INSERT INTO jobs(id,organization,title,detail,location,work,kind,level,skills,industry,min,max,currency,source,url,checked,expires,created)
  VALUES('external-gig-fixture','Freelancer.com','External spreadsheet cleanup','Isolated test brief','See source','See source','Fixed-price gig','See source','Data analysis','Finance',10,30,'USD',?,'https://www.freelancer.com/projects/data-entry/fixture',?,?,?)`)
  .run(gigSource,Date.now(),Date.now()+30*60*1000,Date.now())
 await page.goto('/marketplace?gigs=1')
 await expect(page.getByRole('heading',{name:'One-time spreadsheet cleanup'})).toHaveCount(0)
 await expect(page.getByRole('heading',{name:'External spreadsheet cleanup'})).toBeVisible()
 await page.getByRole('link',{name:'Join to view gig'}).click()
 await expect(page.getByRole('link',{name:'Create an account',exact:true})).toBeVisible()
 await ownPage.goto('/jobs?id=external-gig-fixture')
 await expect(ownPage.getByRole('heading',{name:'External spreadsheet cleanup'})).toBeVisible()
 await expect(ownPage.getByText(/pass at least one assessment/i)).toBeVisible()
 await post(candidate.request,'profile',{...profile,name:'New Identity Name'})
 await view()
 await expect(page.getByText('Verified User',{exact:true})).toHaveCount(0)
 conn.close()
 await Promise.all([candidate.context.close(),other.context.close()])
})

test('Automated document and face approval stay separate and bound to the correct account',()=>{
 const expected={session:'session',owner:'account',workflow:'workflow',name:'Ada Example'}
 const decision={
  session_id:expected.session,vendor_data:expected.owner,workflow_id:expected.workflow,session_kind:'user',status:'Approved',
  id_verifications:[{status:'Approved',full_name:'Ada Example'}],
  liveness_checks:[{status:'Approved'}],face_matches:[{status:'Approved'}],
 }
 expect(evaluateIdentity(decision,expected).status).toBe('verified')
 expect(evaluateIdentity({...decision,liveness_checks:[]},expected)).toMatchObject({status:'verified',faceVerified:false})
 expect(evaluateIdentity({...decision,face_matches:[]},expected)).toMatchObject({status:'verified',faceVerified:false})
 expect(evaluateIdentity({...decision,status:'In Review',id_verifications:[]},expected).status).toBe('pending')
 expect(evaluateIdentity(decision,{...expected,name:'  EXAMPLE, Ada '}).status).toBe('verified')
 expect(evaluateIdentity({...decision,id_verifications:[{status:'Approved',first_name:'Ada',last_name:'Example'}]},expected).status).toBe('verified')
 expect(evaluateIdentity(decision,{...expected,name:'Ada Middle Example'}).status).toBe('changes')
 expect(evaluateIdentity({...decision,status:'Declined'},expected).status).toBe('changes')
 expect(evaluateIdentity(decision,{...expected,name:'Another Person'}).status).toBe('changes')
 expect(()=>evaluateIdentity(decision,{...expected,owner:'different account'})).toThrow()
})

test('The reserved admin email requires a one-time invitation',async({page})=>{
 const email='owner-fixture@skillbridge.test'
 await post(page.request,'register',{email,name:'Owner Fixture',password},403)
 await page.goto('/register#admin-invite='+'A'.repeat(43))
 await expect(page.getByText(/Administrator invitation detected/)).toBeVisible()
 await page.getByLabel('Full name').fill('Owner Fixture')
 await page.getByLabel('Email address').fill(email)
 await page.getByLabel('Password',{exact:true}).fill(password)
 await page.getByRole('button',{name:'Create account'}).click()
 await expect(page.getByRole('heading',{name:'Administration'})).toBeVisible()
 expect(new URL(page.url()).hash).toBe('')
})
