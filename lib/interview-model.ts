import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Tokenizer } from '@huggingface/tokenizers'
import type { InterviewJudgment } from './interview'

const release = 'https://huggingface.co/Xenova/mobilebert-uncased-mnli/resolve/8b0ea66ab7b190bba77418ba03b67d69cfc9a1ee/'
const artifacts = [
 {path:'onnx/model_quantized.onnx',file:'model.onnx',hash:'1dc36bc1f41b1d1da9e8f28f69f8dc6fa316410b2cde057756ddfb7083a48021'},
 {path:'tokenizer.json',file:'tokenizer.json',hash:'d241a60d5e8f04cc1b2b3e9ef7a4921b27bf526d9f6050ab90f9267a1f9e5c66'},
 {path:'tokenizer_config.json',file:'tokenizer_config.json',hash:'cbba05b96360d6653cf739f5cd890b10a46cc7ea77a5301abb8273ca1859f3d8'},
] as const

async function loadArtifact(artifact:(typeof artifacts)[number]){
 const directory=process.env.SKILLBRIDGE_INTERVIEW_MODEL_DIR
 let content:Buffer
 if(directory)content=await readFile(join(directory,artifact.file))
 else {
  const response=await fetch(release+artifact.path,{signal:AbortSignal.timeout(25000),cache:'no-store'})
  if(!response.ok)throw new Error('The interview model could not be downloaded')
  content=Buffer.from(await response.arrayBuffer())
 }
 if(createHash('sha256').update(content).digest('hex')!==artifact.hash)throw new Error('The interview model checksum did not match')
 return content
}

async function prepare(){
 const [ort,[weights,tokenizer,config]]=await Promise.all([
  import('onnxruntime-node'),Promise.all(artifacts.map(loadArtifact)),
 ])
 const session=await ort.InferenceSession.create(new Uint8Array(weights),{executionProviders:['cpu'],intraOpNumThreads:1,interOpNumThreads:1})
 return {ort,session,tokenizer:new Tokenizer(JSON.parse(tokenizer.toString()),JSON.parse(config.toString()))}
}

let classifier:ReturnType<typeof prepare>|undefined
async function classify(answer:string,evidence:string){
 classifier??=prepare().catch(error=>{classifier=undefined;throw error})
 const {ort,session,tokenizer}=await classifier
 const options={text_pair:evidence,return_token_type_ids:true} as const
 let encoded=tokenizer.encode(answer,options)
 if(encoded.ids.length>512)encoded=tokenizer.encode(answer.slice(0,900),options)
 if(encoded.ids.length>512)encoded=tokenizer.encode(answer.slice(0,360),options)
 const size=encoded.ids.length
 const values={input_ids:encoded.ids,attention_mask:encoded.attention_mask,token_type_ids:encoded.token_type_ids}
 const input=Object.fromEntries(session.inputNames.map(name=>[name,new ort.Tensor('int64',BigInt64Array.from(values[name as keyof typeof values].map(BigInt)),[1,size])]))
 const output=await session.run(input)
 const logits=Array.from(output[session.outputNames[0]].data,Number)
 const maximum=Math.max(...logits)
 const scores=logits.map(logit=>Math.exp(logit-maximum))
 const total=scores.reduce((sum,value)=>sum+value,0)
 return scores.map(score=>score/total)
}

export async function judgeAnswer(answer:string,evidence:string):Promise<InterviewJudgment>{
 const [supported,unclear,contradicted]=await classify(answer,evidence)
 if(supported>=0.65&&supported-unclear>=0.15)return 'supported'
 if(contradicted>=0.75&&contradicted-unclear>=0.2)return 'contradicted'
 return 'incomplete'
}
