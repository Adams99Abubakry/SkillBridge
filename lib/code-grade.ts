import { randomInt } from 'node:crypto'
import { getQuickJS } from 'quickjs-emscripten'

export async function gradeCode(code:string){
 const engine=await getQuickJS()
 const runtime=engine.newRuntime()
 runtime.setMemoryLimit(16*1024*1024)
 runtime.setMaxStackSize(256*1024)
 const deadline=Date.now()+650
 runtime.setInterruptHandler(()=>Date.now()>deadline)
 const context=runtime.newContext()
 try{
  const loaded=context.evalCode(`(() => {\n${code}\nreturn typeof sumPositive === 'function' ? sumPositive : undefined;\n})()`)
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
 }finally{context.dispose();runtime.dispose()}
}
