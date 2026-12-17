import { randomInt } from 'node:crypto'
import { getQuickJS, type QuickJSContext } from 'quickjs-emscripten'

async function inSandbox<T>(evaluate:(context:QuickJSContext)=>T){
 const engine=await getQuickJS()
 const runtime=engine.newRuntime()
 runtime.setMemoryLimit(16*1024*1024)
 runtime.setMaxStackSize(256*1024)
 const deadline=Date.now()+650
 runtime.setInterruptHandler(()=>Date.now()>deadline)
 const context=runtime.newContext()
 try{return evaluate(context)}
 finally{context.dispose();runtime.dispose()}
}

export async function previewCode(code:string,values:number[]){
 return inSandbox(context=>{
  const execution=context.evalCode(`(() => {
   const output=[];
   const stringify=JSON.stringify;
   const toText=String;
   const shorten=Function.prototype.call.bind(String.prototype.slice);
   const format=value=>shorten(toText(value),0,240);
   let result;
   try {
    const solve=()=>{
     const log=(...args)=>{if(output.length<10)output.push(args.slice(0,6).map(format).join(' '))};
     const console={log,info:log,warn:log,error:log};
     ${code}
     if(typeof sumPositive!=='function')throw new Error('Define a sumPositive(values) function first.');
     return sumPositive(${JSON.stringify(values)});
    };
    result={output,value:format(solve())};
   } catch(error) {
    result={output,error:format(error)};
   }
   return stringify(result);
  })()`)
  if(execution.error){execution.error.dispose();return {output:[],error:'The code could not run. Check its syntax and that it finishes promptly.'}}
  try{
   if(context.typeof(execution.value)!=='string')return {output:[],error:'The code did not produce output.'}
   const content=context.getString(execution.value)
   if(content.length>32_000)return {output:[],error:'The output is too large to display.'}
   const result=JSON.parse(content) as {output?:unknown;value?:unknown;error?:unknown}|null
   if(!result||!Array.isArray(result.output))return {output:[],error:'The code did not produce output.'}
   return {
    output:result.output.filter((line):line is string=>typeof line==='string').slice(0,10).map(line=>line.slice(0,1500)),
    value:typeof result.value==='string'?result.value.slice(0,240):undefined,
    error:typeof result.error==='string'?result.error.slice(0,240):undefined,
   }
  }catch{
   return {output:[],error:'The code did not produce output.'}
  }finally{execution.value.dispose()}
 })
}

export async function gradeCode(code:string){
 return inSandbox(context=>{
  const loaded=context.evalCode(`(() => {
   const console={log(){},info(){},warn(){},error(){}};
   ${code}
   return typeof sumPositive === 'function' ? sumPositive : undefined;
  })()`)
  if(loaded.error){loaded.error.dispose();return {passed:0,total:6}}
  const fn=loaded.value
  try{
   if(context.typeof(fn)!=='function')return {passed:0,total:6}
   const varied=()=>Array.from({length:randomInt(8,14)},()=>randomInt(-100,101))
   const tests=[[],[-7,-3],[1,2,3],[-3,0,5,2],varied(),varied()]
   let passed=0
   for(const values of tests){
    const input=context.newArray()
    try{
     values.forEach((value,index)=>{
      const number=context.newNumber(value)
      try{context.setProp(input,index,number)}finally{number.dispose()}
     })
     const result=context.callFunction(fn,context.undefined,input)
     if(result.error){result.error.dispose();continue}
     try{
      if(context.typeof(result.value)==='number'&&context.getNumber(result.value)===values.reduce((sum,n)=>sum+Math.max(0,n),0))passed++
     }finally{result.value.dispose()}
    }finally{input.dispose()}
   }
   return {passed,total:tests.length}
  }finally{fn.dispose()}
 })
}
