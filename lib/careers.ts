export const careers=[
 {id:'operations',label:'Business & Operations',keywords:['operations','administration','coordinator','business','office','logistics','supply chain','procurement','executive assistant'],skill:'Operations Management',scenario:'A team is missing delivery deadlines and has no shared task tracker.',rubric:'Operational diagnosis, quality of controls, ownership and measurement.'},
 {id:'sales',label:'Sales & Customer Service',keywords:['sales','account executive','customer','support','retail','commercial','store','client success','hospitality'],skill:'Customer Service',scenario:'A longtime customer reports an unexpected charge and is considering leaving.',rubric:'Active listening, a fair resolution, escalation and follow-up.'},
 {id:'finance',label:'Finance & Accounting',keywords:['finance','financial','accounting','accountant','audit','bookkeeper','payroll','credit','compliance'],skill:'Financial Operations',scenario:'A monthly reconciliation has an unexplained discrepancy across three transactions.',rubric:'Reconciliation steps, accuracy, audit trail and control design.'},
 {id:'marketing',label:'Marketing & Communications',keywords:['marketing','communications','writer','content','brand','public relations','copywriter','community','creative'],skill:'Marketing',scenario:'A community campaign has high awareness but low event signups.',rubric:'Audience insight, messaging, channel selection and evaluation.'},
 {id:'education',label:'Education & Training',keywords:['educator','teacher','instructor','training','education','academic','facilitator','tutor','learning'],skill:'Learning Design',scenario:'A class has mixed levels and half the learners are struggling with the current material.',rubric:'Learning objectives, adaptation, accessibility and assessment.'},
 {id:'health',label:'Health & Social Services',keywords:['health','nurse','healthcare','clinical','patient','care','social services','pharmacy','medical'],skill:'Health Service Operations',scenario:'A clinic has recurring booking delays and patients regularly miss follow-up appointments.',rubric:'Service coordination, confidentiality, accessibility and escalation.'},
 {id:'trades',label:'Engineering & Skilled Trades',keywords:['mechanical','civil','electric','technician','facility','facilities','maintenance','construction','logistics','manufacturing','quality'],skill:'Technical Operations',scenario:'A routine inspection finds a recurring equipment fault that interrupts production.',rubric:'Risk assessment, documentation, root-cause reasoning and reporting.'},
 {id:'design',label:'Design & Product',keywords:['design','ux','ui','product','research','accessibility','creative'],skill:'Design Research',scenario:'A public-service application form has a high abandonment rate and users report confusion.',rubric:'Research quality, accessibility, prioritization and validation.'},
 {id:'data',label:'Data & Research',keywords:['data','analyst','research','statistics','insight','evaluation','analytics'],skill:'Data Analysis',scenario:'Two teams use different spreadsheets and report different versions of the same metric.',rubric:'Data auditing, definition alignment, communication and reproducibility.'},
 {id:'software',label:'Software & IT',keywords:['software','developer','it support','backend','frontend','devops','platform engineer','javascript','python','software engineer','cybersecurity'],skill:'Technical Problem Solving',scenario:'A team releases a small update and reports of intermittent errors begin to arrive.',rubric:'Diagnostic reasoning, reproducibility, prioritization and communication.'},
] as const
export const roleOptions=careers.map(role=>[role.id,role.label] as [string,string])
export function relevance(job:{title:string;industry:string;skills:string;work:string;location:string},profile:{headline?:string;role?:string;skills?:string;work?:string;location?:string;country?:string},targetRole?:string){
 const role=careers.find(item=>item.id===(targetRole||profile.role))
 const text=(job.title+' '+job.industry+' '+job.skills).toLowerCase()
 const skills=(profile.skills||'').toLowerCase().split(',').map(skill=>skill.trim()).filter(skill=>skill.length>1)
 const headline=(profile.headline||'').toLowerCase().split(/[^a-z0-9]+/).filter(token=>token.length>3)
 return (role?.keywords.filter(word=>text.includes(word)).length||0)*4+
  skills.filter(skill=>text.includes(skill)).length*6+
  headline.filter(token=>job.title.toLowerCase().includes(token)).length*2+
  (profile.work&&profile.work===job.work?2:0)+
  (profile.location&&job.location.toLowerCase().includes(profile.location.toLowerCase())?3:0)+
  (profile.country&&job.location.toLowerCase().includes(profile.country.toLowerCase())?1:0)
}
export function careerCases(){
 return careers.map(career=>({
  id:'role-'+career.id,skill:career.skill,level:'Foundation',format:'Written',title:career.label+' work sample',detail:'Solve a realistic workplace scenario for this role. Review criteria include '+career.rubric.charAt(0).toLowerCase()+career.rubric.slice(1),duration:0,
  questions:[{prompt:career.scenario}],
 }))
}
export function assignedTemplates(role:string){
 return careers.some(item=>item.id===role)?['quiz-'+role]:[]
}
