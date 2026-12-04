export async function model(system:string,input:string,maxTokens=70){
  const endpoint=process.env.AI_BASE_URL
  const name=process.env.AI_MODEL
  if(!endpoint || !name) return null
  try{
    const response=await fetch(endpoint.replace(/\/$/,'')+'/chat/completions',{
      method:'POST', headers:{'Content-Type':'application/json',...(process.env.AI_API_KEY?{Authorization:'Bearer '+process.env.AI_API_KEY}:{})},
      body:JSON.stringify({model:name,messages:[{role:'system',content:system},{role:'user',content:input}],temperature:0.35,max_tokens:maxTokens}),
      signal:AbortSignal.timeout(55000),cache:'no-store'
    })
    if(!response.ok) return null
    const data=await response.json()
    const answer=data.choices?.[0]?.message?.content
    return typeof answer==='string' && answer.trim()?answer.trim().slice(0,2500):null
  }catch{return null}
}
