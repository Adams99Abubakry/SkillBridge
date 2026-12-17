import PDFDocument from 'pdfkit'
import QRCode from 'qrcode'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'

import { certificateSigner } from './credential-verification'

type Certificate = {id:string;name:string;skill:string;level:string;score:number;issued:number}

export async function certificatePDF(record:Certificate,verifyURL:string){
  const fontPath = join(process.cwd(),'lib','certificate-assets','NotoSans.ttf')
  const [logo,font,serif,signature] = await Promise.all([
    readFile(join(process.cwd(),'public','email-logo.png')),
    readFile(fontPath),
    readFile(join(process.cwd(),'lib','certificate-assets','Lora.ttf')),
    readFile(join(process.cwd(),'lib','certificate-assets','Lora-Italic.ttf')),
  ])
  const pdf = new PDFDocument({size:'A4',layout:'landscape',margin:0,font:fontPath,
    info:{Title:'SkillBridge Certificate of Achievement',Author:'SkillBridge',Subject:record.skill}})
  pdf.registerFont('Certificate Sans',font)
  pdf.registerFont('Certificate Serif',serif)
  pdf.registerFont('Certificate Signature',signature)
  const name = record.name.normalize('NFC')
  const buffer = new Promise<Buffer>((resolve,reject)=>{
    const parts:Buffer[]=[]
    pdf.on('data',(part:Buffer)=>parts.push(part))
    pdf.on('end',()=>resolve(Buffer.concat(parts)))
    pdf.on('error',reject)
  })
  const {width,height} = pdf.page
  const green = '#173A2B'
  const muted = '#435A4C'
  const date = new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'Africa/Lagos'}).format(record.issued)
  pdf.rect(0,0,width,height).fill('#FAF7F0')
  pdf.rect(20,20,width-40,height-40).lineWidth(1.2).stroke('#92A987')
  pdf.rect(28,28,width-56,height-56).lineWidth(.4).stroke('#92A987')
  for(const [x,y,dx,dy] of [[28,28,1,1],[width-28,28,-1,1],[28,height-28,1,-1],[width-28,height-28,-1,-1]]){
    pdf.moveTo(x,y+dy*17).lineTo(x,y).lineTo(x+dx*17,y).lineWidth(1.2).stroke('#847243')
  }
  pdf.rect(57,46,728,2).fill('#A89258')
  pdf.image(logo,57,64,{width:31})
  pdf.font('Certificate Sans').fontSize(23).fillColor(green).text('skillbridge.',96,68,{lineBreak:false})
  pdf.font('Certificate Sans').fontSize(10).fillColor(muted).text('SKILL ASSESSMENT PROGRAMME',475,75,{width:309,align:'right',characterSpacing:1.3})
  pdf.moveTo(57,112).lineTo(785,112).strokeColor('#BCC8B5').stroke()
  pdf.font('Certificate Serif').fontSize(38).fillColor(green).text('Certificate of Achievement',55,133,{width:732,align:'center'})
  pdf.font('Certificate Sans').fontSize(12).fillColor(muted).text('SKILLBRIDGE PRESENTS THIS CERTIFICATE TO',55,196,{width:732,align:'center',characterSpacing:1})
  pdf.font('Certificate Sans').fillColor(green)
  let nameSize=38
  while(nameSize>12&&pdf.fontSize(nameSize).widthOfString(name)>720)nameSize--
  pdf.fontSize(nameSize).text(name,55,223,{width:732,height:66,align:'center'})
  pdf.font('Certificate Sans').fontSize(13).fillColor(muted).text('For successfully completing the SkillBridge assessment in',55,294,{width:732,align:'center'})
  pdf.font('Certificate Sans').fontSize(23).fillColor(green).text(record.skill,55,315,{width:732,height:55,align:'center'})
  pdf.font('Certificate Sans').fontSize(11).fillColor(muted).text(`${record.level}  |  Score: ${record.score}%  |  Issued ${date}`,55,374,{width:732,align:'center'})
  pdf.moveTo(57,415).lineTo(785,415).strokeColor('#BCC8B5').stroke()
  pdf.font('Certificate Signature').fontSize(23).fillColor(green).text(certificateSigner,57,441,{lineBreak:false})
  pdf.moveTo(57,476).lineTo(351,476).strokeColor('#92A987').stroke()
  pdf.font('Certificate Sans').fontSize(11).text('CEO, SkillBridge',57,486,{lineBreak:false})
  pdf.font('Certificate Sans').fontSize(9).fillColor(muted).text('Electronically signed by the issuer',57,503,{lineBreak:false})
  pdf.font('Certificate Sans').fontSize(9).text('Credential ID: '+record.id,57,539,{lineBreak:false})

  const qr = QRCode.create(verifyURL,{errorCorrectionLevel:'M'}).modules
  const moduleSize = 95/(qr.size+8)
  const qrX=687,qrY=427
  pdf.rect(qrX,qrY,95,95).fill('#FFFFFF')
  pdf.fillColor(green)
  for(let y=0;y<qr.size;y++){
    for(let x=0;x<qr.size;x++){
      if(qr.get(y,x))pdf.rect(qrX+(x+4)*moduleSize,qrY+(y+4)*moduleSize,moduleSize,moduleSize).fill()
    }
  }
  pdf.link(qrX,qrY,95,95,verifyURL)
  pdf.font('Certificate Sans').fontSize(9).fillColor(green).text('Verify this certificate',qrX-6,531,{width:107,align:'center',link:verifyURL,underline:true})
  pdf.end()
  return buffer
}
