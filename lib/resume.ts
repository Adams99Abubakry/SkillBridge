import { spawn } from 'node:child_process'
export async function extractPdf(bytes:Uint8Array):Promise<string|null>{
 return new Promise(resolve=>{
  const process=spawn('pdftotext',['-f','1','-l','5','-layout','-','-'],{stdio:['pipe','pipe','ignore']})
  let text=''
  const timeout=setTimeout(()=>process.kill('SIGKILL'),4000)
  process.stdout.setEncoding('utf8')
  process.stdout.on('data',(chunk:string)=>{
   text+=chunk
   if(text.length>45000)process.kill('SIGKILL')
  })
  process.stdin.on('error',()=>{})
  process.on('error',()=>{clearTimeout(timeout);resolve(null)})
  process.on('close',code=>{clearTimeout(timeout);resolve(code===0?text.trim().slice(0,12000):null)})
  process.stdin.end(bytes)
 })
}
