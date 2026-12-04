import { createWriteStream } from 'node:fs'
import { access,mkdir,rename,rm } from 'node:fs/promises'
import { dirname,resolve } from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createHash } from 'node:crypto'
const destination=resolve(process.env.SKILLBRIDGE_MODEL || 'data/models/qwen2.5.gguf')
const source='https://huggingface.co/bartowski/Qwen2.5-0.5B-Instruct-GGUF/resolve/main/Qwen2.5-0.5B-Instruct-Q4_K_M.gguf'
await mkdir(dirname(destination),{recursive:true,mode:0o700})
try{await access(destination);process.exit(0)}catch{}
const result=await fetch(source,{signal:AbortSignal.timeout(240000)})
if(!result.ok||!result.body)throw new Error('Model download failed')
const partial=destination+'.partial'
try{
 const hash=createHash('sha256')
 const stream=Readable.fromWeb(result.body)
 stream.on('data',chunk=>hash.update(chunk))
 await pipeline(stream,createWriteStream(partial,{mode:0o600}))
 const actual=hash.digest('hex')
 if(actual!=='6eb923e7d26e9cea28811e1a8e852009b21242fb157b26149d3b188f3a8c8653')throw new Error('Model checksum does not match')
 await rename(partial,destination)
}finally{await rm(partial,{force:true})}
