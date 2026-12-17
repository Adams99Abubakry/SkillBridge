import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { blobDatabase,catalogOnly } from './hosting'
import { hydrateState,mutateState,stateDatabase } from './state-store'
import { roleQuizTemplates } from './role-quiz'
import { careerCases } from './careers'
import { catalog } from './catalog'
import { emailSettings } from './brevo'

type Row = Record<string, string | number | null>
export type RecordRow = Row & Record<string,string>
const directory = process.env.SKILLBRIDGE_DATA_DIR || join(process.cwd(),'data')
const scope = globalThis as typeof globalThis & {skillbridgeDb?:DatabaseSync}
function initialize(db:DatabaseSync){
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;')
  db.exec(readFileSync(join(process.cwd(),'lib/schema.sql'),'utf8'))
  if(!db.prepare('PRAGMA table_info(profiles)').all().some(column=>column.name==='career_role'))db.exec("ALTER TABLE profiles ADD COLUMN career_role TEXT NOT NULL DEFAULT ''")
  const attemptColumns=db.prepare('PRAGMA table_info(attempts)').all()
  if(!attemptColumns.some(column=>column.name==='agreed_at'))db.exec('ALTER TABLE attempts ADD COLUMN agreed_at INTEGER')
  if(!attemptColumns.some(column=>column.name==='expires_at'))db.exec('ALTER TABLE attempts ADD COLUMN expires_at INTEGER')
  for(const table of ['identity_checks','identity_provider_sessions']){
    if(!db.prepare('PRAGMA table_info('+table+')').all().some(column=>column.name==='face_verified'))db.exec('ALTER TABLE '+table+' ADD COLUMN face_verified INTEGER NOT NULL DEFAULT 0 CHECK(face_verified IN (0,1))')
  }
  const insert = db.prepare('INSERT INTO templates VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,detail=excluded.detail,questions=excluded.questions WHERE title IS NOT excluded.title OR detail IS NOT excluded.detail OR questions IS NOT excluded.questions')
  db.exec('BEGIN')
  for(const t of [...catalog,...careerCases(),...roleQuizTemplates().map(template=>({...template,duration:0}))])insert.run(t.id,t.skill,t.level,t.format,t.title,t.detail,JSON.stringify(t.questions),t.duration)
  if(process.env.VERCEL==='1'&&!db.prepare('SELECT id FROM jobs WHERE source IS NOT NULL LIMIT 1').get()){
    const official=JSON.parse(readFileSync(join(process.cwd(),'content/official-jobs.json'),'utf8')) as Array<Record<string,SQLInputValue>>
    const fields=['id','organization','title','detail','location','work','kind','level','skills','industry','source','url','checked','created']
    const listing=db.prepare('INSERT OR IGNORE INTO jobs('+fields.join(',')+') VALUES('+fields.map(()=>'?').join(',')+')')
    for(const item of official)listing.run(...fields.map(key=>item[key]))
  }
  db.exec('COMMIT')
}
export const ready=(force=false)=>hydrateState(initialize,force)
export const withMutation=<T>(callback:()=>Promise<T>)=>mutateState(initialize,callback)
export {StateConflict} from './state-store'
function database(){
  if(blobDatabase){
    const state=stateDatabase()
    if(!state)throw new Error('Hosted state has not been loaded')
    return state
  }
  if(scope.skillbridgeDb)return scope.skillbridgeDb
  if(!catalogOnly)mkdirSync(directory,{recursive:true,mode:0o700})
  const db=new DatabaseSync(catalogOnly?':memory:':join(directory,'skillbridge.sqlite'))
  initialize(db)
  scope.skillbridgeDb=db
  return db
}
export const rows = (sql:string,...args:SQLInputValue[])=>database().prepare(sql).all(...args) as unknown as RecordRow[]
export const row = (sql:string,...args:SQLInputValue[])=>database().prepare(sql).get(...args) as unknown as RecordRow | undefined
export const run = (sql:string,...args:SQLInputValue[])=>database().prepare(sql).run(...args)
export function transaction<T>(callback:()=>T){
  const db = database()
  db.exec('BEGIN IMMEDIATE')
  try {const result=callback(); db.exec('COMMIT'); return result}
  catch(error){db.exec('ROLLBACK');throw error}
}
export const id = randomUUID
export const digest = (value:string)=>createHash('sha256').update(value).digest('hex')
export const audit = (actor:string|null,action:string,target:string|null=null)=>run('INSERT INTO audit VALUES(?,?,?,?,?)',id(),actor,action,target,Date.now())
export function notify(owner:string,body:string,href:string,delivery:boolean|'in-app'=false){
 const notice=id()
 const now=Date.now()
 run('INSERT INTO notifications(id,owner,body,href,created) VALUES(?,?,?,?,?)',notice,owner,body,href,now)
 const security=delivery===true
 if(delivery!=='in-app'&&emailSettings())run(`INSERT INTO email_outbox(id,owner,kind,subject,body,href,created,available)
  SELECT ?,owner,?,?,?,?,?,? FROM email_preferences WHERE owner=? AND verified=1 AND (?=1 OR alerts=1)`,
  notice,security?'security':'alert',security?'SkillBridge security alert':'Your SkillBridge update',body,href,now,now,owner,Number(security))
}
export function score(owner:string){
  const result= row(`SELECT ROUND(SUM(score*weight)/SUM(weight)) AS score FROM (
    SELECT score, CASE WHEN issued > ? THEN 1.0 ELSE 0.75 END weight,
    ROW_NUMBER() OVER(PARTITION BY skill ORDER BY issued DESC,id DESC) item
    FROM credentials WHERE owner=? AND revoked IS NULL) WHERE item=1`,Date.now()-365*86400000,owner)
  return result?.score ?? null
}
export const serverTime = ()=>Date.now()
