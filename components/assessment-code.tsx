'use client'

import { useEffect,useRef,useState } from 'react'
import { Play } from 'lucide-react'

type RunResult = {tests?:boolean[];error?:string}
const starter = 'function summarizeResults(results) {\n  // Return { passed, failed }.\n}\n'
const testLabels=['Mixed results','Empty input','All failed','All passed']

export function AssessmentCode({code,onCode,attach,onAttach,disabled=false}:{
 code:string;onCode:(value:string)=>void;attach:boolean;onAttach:(value:boolean)=>void;disabled?:boolean
}){
 const worker=useRef<Worker|null>(null)
 const timeout=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
 const [running,setRunning]=useState(false)
 const [result,setResult]=useState<RunResult|null>(null)
 useEffect(()=>()=>{worker.current?.terminate();clearTimeout(timeout.current)},[])
 function run(){
  const finish=(output:RunResult)=>{
   clearTimeout(timeout.current)
   worker.current?.terminate()
   worker.current=null
   setRunning(false)
   setResult(output)
  }
  setRunning(true)
  setResult(null)
  try{
   const instance=new Worker(new URL('./assessment-runner.worker.ts',import.meta.url))
   worker.current=instance
   instance.onmessage=(event:MessageEvent<RunResult>)=>finish(event.data)
   instance.onerror=()=>finish({error:'Could not start the JavaScript sandbox.'})
   timeout.current=setTimeout(()=>finish({error:'Execution timed out.'}),8000)
   instance.postMessage(code||starter)
  }catch{finish({error:'Could not start the JavaScript sandbox.'})}
 }
 return <section className="card interview-code">
  <div><h2>JavaScript exercise</h2><p className="muted">Write <code>summarizeResults(results)</code>. Given an array of booleans, return <code>{'{ passed, failed }'}</code> with counts of true and false values.</p></div>
  <label htmlFor="assessment-code">Code</label>
  <textarea id="assessment-code" value={code} placeholder={starter} onChange={event=>onCode(event.target.value)} maxLength={12000} rows={9} spellCheck={false} autoCapitalize="off" autoCorrect="off" disabled={disabled}/>
  <button type="button" className="btn outline" onClick={run} disabled={running||disabled}><Play size={16}/>{running?'Running…':'Run JavaScript'}</button>
  {result&&<div className="notice" role="status">{result.error?<p>{result.error}</p>:<ul>{result.tests?.map((passed,index)=><li key={testLabels[index]}>{testLabels[index]} · {passed?'Passed':'Failed'}</li>)}</ul>}</div>}
  <label className="checkbox"><input type="checkbox" checked={attach} onChange={event=>onAttach(event.target.checked)} disabled={disabled}/> Include this code with my next spoken answer</label>
  <p className="muted">The runner checks examples in an isolated browser sandbox. A reviewer can inspect any code you attach.</p>
 </section>
}
