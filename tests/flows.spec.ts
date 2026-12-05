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
 await page.getByRole('button',{name:'Create account'}).click()
 await expect(page.getByRole('heading',{name:'Save your recovery code'})).toBeVisible()
 const code=await page.locator('code').innerText()
 await page.getByRole('button',{name:'I’ve saved it'}).click()
 await expect(page.getByRole('heading',{name:'My profile'})).toBeVisible()
 await page.locator('summary[aria-label="Workspace menu"]').click()
 await page.getByRole('navigation',{name:'Workspace navigation'}).getByRole('link',{name:'Overview'}).click()
 await expect(page).toHaveURL(/\/dashboard$/)
 await expect(page.getByRole('navigation',{name:'Workspace navigation'})).toHaveCount(0)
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
 const interview=await post(member.request,'start-assessment',{id:'voice-software'})
 const interviewId=interview.href.split('/').at(-1)
 await page.addInitScript(()=>{
  const replies=['I would review logs, error reports and metrics to reproduce the error and identify affected requests.']
  class SimulatedRecognition {
   onresult?: (data:{results:Array<{isFinal:boolean;0:{transcript:string}}>})=>void
   onend?:()=>void
   start(){setTimeout(()=>{
    const transcript=replies.shift()
    if(transcript)this.onresult?.({results:[{isFinal:true,0:{transcript}}]})
   },30)}
   stop(){this.onend?.()}
   abort(){}
  }
  Object.defineProperty(window,'SpeechRecognition',{value:SimulatedRecognition})
  Object.defineProperty(window,'speechSynthesis',{value:{
   cancel(){},
   speak(utterance:SpeechSynthesisUtterance){setTimeout(()=>utterance.onend?.(new SpeechSynthesisEvent('end',{utterance})),10)},
  }})
 })
 await page.goto(interview.href)
 await expect(page.locator('textarea')).toHaveCount(1)
 const code=page.getByLabel('Code',{exact:true})
 await code.fill('function summarizeResults(results) { const passed = results.filter(Boolean).length; return {passed, failed: results.length - passed}; }')
 await page.getByRole('button',{name:'Run JavaScript'}).click()
 await expect(page.getByText('All passed · Passed')).toBeVisible({timeout:15000})
 await code.fill('while (true) {}')
 await page.getByRole('button',{name:'Run JavaScript'}).click()
 await expect(page.getByText(/interrupted|timed out/i)).toBeVisible({timeout:15000})
 await code.fill('function summarizeResults(results) { if (typeof fetch !== "undefined") throw new Error("Unexpected network API"); const passed = results.filter(Boolean).length; return {passed, failed: results.length - passed}; }')
 await page.getByRole('button',{name:'Run JavaScript'}).click()
 await expect(page.getByText('Mixed results · Passed')).toBeVisible({timeout:15000})
 await page.getByLabel('Include this code with my next spoken answer').check()
 await page.getByLabel(/Allow microphone transcription/).check()
 await page.getByRole('button',{name:'Start voice assessment'}).click()
 await expect(page.getByText('Listening to your answer')).toBeVisible()
 await expect(page.getByText('1 answer saved')).toBeVisible({timeout:35000})
 const saved=connection.prepare('SELECT answers FROM attempts WHERE id=?').get(interviewId) as {answers:string}
 const firstTurn=JSON.parse(saved.answers)[0]
 expect(firstTurn.judgment).toBe('supported')
 expect(firstTurn.code).toContain('summarizeResults')
 await post(member.request,'interview',{id:interviewId,turn:'0',answer:'Duplicate request'},409)
 await page.close()
 let done=false
 let turn=1
 while(!done&&turn<6){
  const result=await post(member.request,'interview',{id:interviewId,turn:String(turn),answer:'I would roll back or use a feature flag to reduce impact, then add a regression test and confirm the fix in staging.'})
  done=result.interview.done
  turn++
 }
 expect(done).toBe(true)
 const reviewer=await account(browser,'Assessment Reviewer')
 connection.prepare("UPDATE users SET role='admin' WHERE id=?").run(reviewer.id)
 await post(reviewer.request,'admin-review',{id:interviewId,score:'90',detail:'Verified the technical reasoning and code evidence.'})
 const resultPage=await member.context.newPage()
 await resultPage.goto(interview.href)
 await expect(resultPage.getByRole('heading',{name:'Score · 90%'})).toBeVisible()
 await resultPage.getByRole('link',{name:'View your credential'}).click()
 await expect(resultPage.getByText('Valid credential')).toBeVisible()
 await guestPage.goto(resultPage.url())
 await expect(guestPage.getByAltText('QR code for this credential verification page')).toBeVisible()
 await reviewer.context.close()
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
 const attempt=await post(candidate.request,'start-assessment',{id:'voice-software'})
 const attemptId=attempt.href.split('/').at(-1)
 connection.prepare("UPDATE attempts SET status='Awaiting review' WHERE id=?").run(attemptId)
 await post(operator.request,'admin-review',{id:attemptId,score:'79',detail:'Developing evidence'})
 await post(candidate.request,'apply',{id:job.id},403)
 const second=await post(candidate.request,'start-assessment',{id:'voice-software'})
 const secondId=second.href.split('/').at(-1)
 connection.prepare("UPDATE attempts SET status='Awaiting review' WHERE id=?").run(secondId)
 await post(operator.request,'admin-review',{id:secondId,score:'80',detail:'Passing evidence'})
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
 await post(professional.request,'start-assessment',{id:'voice-sales'},403)
 const first=await post(professional.request,'start-assessment',{id:'voice-finance'})
 const second=await post(another.request,'start-assessment',{id:'voice-sales'})
 const financePage=await professional.context.newPage()
 const servicePage=await another.context.newPage()
 await financePage.goto(first.href)
 await servicePage.goto(second.href)
 await financePage.getByRole('button',{name:'Show captions'}).click()
 await expect(financePage.getByText(/monthly reconciliation/)).toBeVisible()
 await expect(financePage.locator('textarea')).toHaveCount(0)
 await servicePage.getByRole('button',{name:'Show captions'}).click()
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
 await expect(page.getByText('Face Verified',{exact:true})).toHaveCount(0)
 await post(other.request,'admin-identity',{id:selected.id,decision:'verified',face_match:'yes'})
 expect((await other.request.get(image)).status()).toBe(404)
 expect(conn.prepare('SELECT 1 FROM identity_evidence WHERE check_id=?').get(selected.id)).toBeUndefined()
 await view()
 await expect(page.getByText('Face Verified',{exact:true})).toBeVisible()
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
 await page.getByRole('button',{name:'I’ve saved it'}).click()
 await expect(page.getByRole('heading',{name:'Administration'})).toBeVisible()
 expect(new URL(page.url()).hash).toBe('')
})
