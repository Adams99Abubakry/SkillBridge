import { getQuickJS } from 'quickjs-emscripten'

self.onmessage=async(event:MessageEvent<string>)=>{
 const code=event.data
 if(typeof code!=='string'||code.length>12000){
  self.postMessage({error:'Use at most 12,000 characters of JavaScript.'})
  return
 }
 try{
  const engine=await getQuickJS()
  const runtime=engine.newRuntime()
  runtime.setMemoryLimit(16*1024*1024)
  runtime.setMaxStackSize(256*1024)
  const deadline=Date.now()+900
  runtime.setInterruptHandler(()=>Date.now()>deadline)
  const context=runtime.newContext()
  try{
   const script=`(() => {
     ${code}
     if(typeof summarizeResults!=='function') throw new Error('Define a function named summarizeResults.');
     const inputs=[[true,false,true],[],[false,false],[true,true]];
     const expected=[{passed:2,failed:1},{passed:0,failed:0},{passed:0,failed:2},{passed:2,failed:0}];
     return JSON.stringify(inputs.map((input,index)=>{
       const value=summarizeResults(input);
       return Boolean(value&&value.passed===expected[index].passed&&value.failed===expected[index].failed);
     }));
   })()`
   const result=context.evalCode(script,'assessment.js')
   if(result.error){
    const error=context.dump(result.error)
    result.error.dispose()
    self.postMessage({error:String(error?.message||error).slice(0,240)})
   }else{
    const output=context.getString(result.value)
    result.value.dispose()
    const tests:unknown=JSON.parse(output)
    if(!Array.isArray(tests)||tests.length!==4||!tests.every(value=>typeof value==='boolean'))throw new Error('Unexpected test output.')
    self.postMessage({tests})
   }
  }finally{
   context.dispose()
   runtime.dispose()
  }
 }catch(error){
  self.postMessage({error:error instanceof Error?error.message.slice(0,180):'The code runner could not start.'})
 }
}
