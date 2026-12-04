import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
if(existsSync('.env'))process.loadEnvFile('.env')

const children=new Set()
const npm=process.platform==='win32'?'npm.cmd':'npm'
function start(args,env={}){
 const child=spawn(npm,args,{stdio:'inherit',env:{...process.env,...env}})
 children.add(child)
 child.once('exit',()=>children.delete(child))
 child.once('error',error=>console.error(error.message))
 return child
}
const modelEndpoint=process.env.AI_BASE_URL || 'http://127.0.0.1:'+(process.env.AI_PORT||3101)+'/v1'
if(!process.env.AI_BASE_URL)start(['run','ai'])
const refresh=()=>start(['run','sync:jobs'],{NODE_USE_ENV_PROXY:process.env.NODE_USE_ENV_PROXY||'1'})
refresh()
const interval=setInterval(refresh,6*60*60*1000)
const web=start(['run','start','--','--hostname','0.0.0.0','--port',process.env.PORT||'3000'],{
 AI_BASE_URL:modelEndpoint,AI_MODEL:process.env.AI_MODEL || 'qwen2.5',
 SKILLBRIDGE_DATA_DIR:resolve(process.env.SKILLBRIDGE_DATA_DIR || 'data')
})
function shutdown(){
 clearInterval(interval)
 for(const child of children) child.kill()
}
web.once('exit',code=>{shutdown();process.exitCode=code||0})
process.on('SIGINT',shutdown)
process.on('SIGTERM',shutdown)
