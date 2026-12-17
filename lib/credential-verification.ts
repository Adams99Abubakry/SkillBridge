export const certificateSigner = 'Adams Abubakr Siddique'

export function credentialLink(origin:string,id:string){
  return new URL('/verify/'+encodeURIComponent(id),origin).href
}
