export class BodyTooLarge extends Error {}

export async function boundedBody(request:Request,limit:number){
 if(Number(request.headers.get('content-length'))>limit)throw new BodyTooLarge()
 const reader=request.body?.getReader()
 const chunks:Uint8Array[]=[]
 let length=0
 if(!reader)return new Uint8Array()
 try{
  for(;;){
   const {done,value}=await reader.read()
   if(done)break
   length+=value.byteLength
   if(length>limit){void reader.cancel().catch(()=>{});throw new BodyTooLarge()}
   chunks.push(value)
  }
 }finally{reader.releaseLock()}
 const body=new Uint8Array(length)
 let offset=0
 for(const chunk of chunks){body.set(chunk,offset);offset+=chunk.byteLength}
 return body
}
