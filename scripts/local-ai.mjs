import {createServer} from 'node:http'
import {getLlama,LlamaChatSession} from 'node-llama-cpp'
import {resolve} from 'node:path'
const llama=await getLlama({gpu:false})
const model=await llama.loadModel({modelPath:resolve(process.env.SKILLBRIDGE_MODEL || 'data/models/qwen2.5.gguf')})
const context=await model.createContext({contextSize:2048,threads:2})
const sequence=context.getSequence()
let queue=Promise.resolve()
createServer(async(request,response)=>{
  if(request.url==='/health'){response.end('ok');return}
  if(request.method!=='POST'||request.url!=='/v1/chat/completions'){response.writeHead(404).end();return}
  let body=''
  for await(const chunk of request){body+=chunk;if(body.length>24000){response.writeHead(413).end();return}}
  const run=async()=>{
    try{
      const input=JSON.parse(body)
      const system=input.messages.find(message=>message.role==='system')?.content||''
      const question=input.messages.find(message=>message.role==='user')?.content||''
      const controller=new AbortController()
      response.on('close',()=>controller.abort())
      if(response.destroyed)return
      await sequence.clearHistory()
      const session=new LlamaChatSession({contextSequence:sequence,systemPrompt:system})
      const content=await session.prompt(question,{temperature:input.temperature||0.3,maxTokens:Math.min(input.max_tokens||200,320),signal:controller.signal})
      response.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({choices:[{message:{content}}]}))
    }catch(error){console.error(error.message);if(!response.destroyed)response.writeHead(500).end()}
  }
  queue=queue.then(run,run)
})
.listen(Number(process.env.AI_PORT || 3101),'127.0.0.1',()=>console.log('Local Qwen model listening on 3101'))
