import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createHash, randomUUID } from 'node:crypto'
import { catalogOnly } from './hosting'
import { catalog } from './catalog'

type Row = Record<string, string | number | null>
export type RecordRow = Row & Record<string,string>
const directory = process.env.SKILLBRIDGE_DATA_DIR || join(process.cwd(),'data')
const scope = globalThis as typeof globalThis & {skillbridgeDb?:DatabaseSync}
function database(){
  if(scope.skillbridgeDb) return scope.skillbridgeDb
  if(!catalogOnly)mkdirSync(directory,{recursive:true,mode:0o700})
  const db = new DatabaseSync(catalogOnly?':memory:':join(directory,'skillbridge.sqlite'))
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;')
  db.exec(readFileSync(join(process.cwd(),'lib/schema.sql'),'utf8'))
  const insert = db.prepare('INSERT OR IGNORE INTO templates VALUES(?,?,?,?,?,?,?,?)')
  for(const t of catalog) insert.run(t.id,t.skill,t.level,t.format,t.title,t.detail,JSON.stringify(t.questions),t.duration)
  if(catalogOnly){
    const official=JSON.parse(readFileSync(join(process.cwd(),'content/official-jobs.json'),'utf8')) as Array<Record<string,SQLInputValue>>
    const fields=['id','organization','title','detail','location','work','kind','level','skills','industry','source','url','checked','created']
    const listing=db.prepare('INSERT INTO jobs('+fields.join(',')+') VALUES('+fields.map(()=>'?').join(',')+')')
    db.exec('BEGIN')
    for(const item of official)listing.run(...fields.map(key=>item[key]))
    db.exec('COMMIT')
  }
  scope.skillbridgeDb = db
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
export const notify = (owner:string,body:string,href:string)=>run('INSERT INTO notifications(id,owner,body,href,created) VALUES(?,?,?,?,?)',id(),owner,body,href,Date.now())
export function score(owner:string){
  const result= row(`SELECT ROUND(SUM(score*weight)/SUM(weight)) AS score FROM (
    SELECT score, CASE WHEN issued > ? THEN 1.0 ELSE 0.75 END weight,
    ROW_NUMBER() OVER(PARTITION BY skill ORDER BY issued DESC,id DESC) item
    FROM credentials WHERE owner=? AND revoked IS NULL) WHERE item=1`,Date.now()-365*86400000,owner)
  return result?.score ?? null
}
export const serverTime = ()=>Date.now()
