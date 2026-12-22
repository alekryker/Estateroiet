import { PDFDocument, rgb, StandardFonts, type PDFFont } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {env} from 'cloudflare:workers';
import {thaiFont} from './thai-font';
export type EstateDocument={id:string;kind:string;title:string;body:string;data_hash:string;created_at:number};
export type EstateSigner={id:string;document_id:string;role:string;expected_name:string;signed_at:number;signed_name:string;signature_hash:string;signature_key:string;consent:string};
const bahtDate=(t:number)=>new Date(t).toLocaleString('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'medium',timeStyle:'short'});
const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
// Angsana New is licensed, so it lives in the private bucket, not in this public repository.
// Documents fall back to Noto Sans Thai (OFL) until the owner uploads it.
const privateFont=async(name:string)=>{const f=await env.BUCKET?.get('fonts/'+name);return f?new Uint8Array(await f.arrayBuffer()):null};
const ink=rgb(.08,.08,.08), muted=rgb(.32,.32,.32), rule=rgb(.68,.68,.68);
export async function makePDF(doc:EstateDocument,signers:EstateSigner[],signatureImages:Map<string,Uint8Array>,final:boolean){
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 const [regularFile,boldFile]=await Promise.all([privateFont('angsana-regular.ttf'),privateFont('angsana-bold.ttf')]);
 const font=await pdf.embedFont(regularFile||bytes(thaiFont),{subset:true});
 const bold=await pdf.embedFont(boldFile||regularFile||bytes(thaiFont),{subset:true});
 const latin=await pdf.embedFont(StandardFonts.Helvetica);
 const chars=new Set(font.getCharacterSet()), boldChars=new Set(bold.getCharacterSet());
 const fallbackChars=new Set(latin.getCharacterSet());
 const runs=(s:string,f:PDFFont)=>{const a:{text:string;font:PDFFont}[]=[];const supported=f===bold?boldChars:chars;for(const ch of s){const cp=ch.codePointAt(0)!;const use=supported.has(cp)?f:fallbackChars.has(cp)?latin:null;if(!use)throw new Error('PDF_UNSUPPORTED_CHARACTERS');const last=a[a.length-1];if(last?.font===use)last.text+=ch;else a.push({text:ch,font:use})}return a};
 const measure=(s:string,size:number,f:PDFFont=font)=>runs(s,f).reduce((n,r)=>n+r.font.widthOfTextAtSize(r.text,size),0);
 const width=595.28,height=841.89,margin=48,max=width-2*margin;
 let page=pdf.addPage([width,height]),y=0;
 const sample=doc.body.startsWith('ตัวอย่างเอกสาร');
 const serial=sample?doc.id:'ER-'+doc.id.slice(0,8).toUpperCase();
 const write=(s:string,size:number,x:number,yy:number,f:PDFFont=font,color=ink)=>{for(const r of runs(s,f)){page.drawText(r.text,{x,y:yy,size,font:r.font,color});x+=r.font.widthOfTextAtSize(r.text,size)}};
 const draw=(s:string,size=16,f:PDFFont=font,x=margin,color=ink)=>{write(s,size,x,y,f,color);y-=size*(size===16?1.07:1.18)};
 const center=(s:string,size:number,f:PDFFont=font,color=ink)=>{write(s,size,(width-measure(s,size,f))/2,y,f,color);y-=size*1.2};
 const newPage=()=>{if(y)page=pdf.addPage([width,height]);y=height-36;center('ESTATE ROIET',17,bold);center('บริการนายหน้าอสังหาริมทรัพย์ จังหวัดร้อยเอ็ด',14,font,muted);page.drawLine({start:{x:margin,y:y+4},end:{x:width-margin,y:y+4},color:rule,thickness:.6});y-=19;if(sample&&pdf.getPageCount()>1){center('ตัวอย่างเอกสาร - ไม่ใช่หลักฐานทางธุรกรรม',15,bold,muted);y-=7}};
 const ensure=(n:number)=>{if(y-n<57)newPage()};
 const wrap=(s:string,size=16,f:PDFFont=font,limit=max)=>{
  const parts=[...new Intl.Segmenter('th',{granularity:'word'}).segment(s)].map(x=>x.segment);
  let line='',lines:string[]=[];
  for(const p of parts){if(measure(line+p,size,f)<=limit){line+=p;continue;}if(line.trim())lines.push(line.trimEnd());line='';if(measure(p,size,f)<=limit){line=p.trimStart();continue;}for(const ch of [...new Intl.Segmenter('th',{granularity:'grapheme'}).segment(p)].map(x=>x.segment)){if(measure(line+ch,size,f)>limit&&line){lines.push(line);line=''}line+=ch}}
  if(line.trim()||!lines.length)lines.push(line.trimEnd());return lines;
 };
 pdf.setTitle(doc.title);pdf.setAuthor('Estate Roi Et');pdf.setSubject('เอกสารอสังหาริมทรัพย์');
 pdf.setCreationDate(new Date(doc.created_at));pdf.setModificationDate(new Date(Math.max(doc.created_at,...signers.map(s=>s.signed_at))));
 newPage();
 center(doc.title,22,bold);y-=1;
 draw('เลขที่เอกสาร '+serial+'   |   '+(sample?'ฉบับตัวอย่าง':final?'ฉบับลงนามครบ':'ฉบับรอลงนาม'),14,font,margin,muted);
 draw('ออกเอกสารเมื่อ '+bahtDate(doc.created_at),12,font,margin,muted);y-=3;
 for(const para of doc.body.split('\n')){if(!para.trim()){y-=3;continue}const isHeading=/^ข้อ\s*\d+[.\s]/.test(para),f=isHeading||para.startsWith('ตัวอย่างเอกสาร')?bold:font;const indent=0;for(const l of wrap(para,16,f,max-indent)){ensure(19);draw(l,16,f,margin+indent)}if(isHeading)y-=1;}
 y-=8;
 // Keep the complete signing area together where possible.
 const colW=(max-24)/2;
 const names=signers.map(s=>wrap('('+s.expected_name+')',16,font,signers.length>1?colW:max));
 const signH=signers.some(s=>s.signed_at)?134:77;
 ensure(signH+Math.max(...names.map(a=>a.length))*18+23);
 center(doc.kind==='receipt'?'ลายมือชื่อผู้รับเงิน':'ลายมือชื่อคู่สัญญา',18,bold);y-=3;
 const top=y, lineY=top-(signers.some(s=>s.signed_at)?45:30);
 for(let i=0;i<signers.length;i++){
   const s=signers[i],w=colW,x=signers.length>1?margin+i*(colW+24):margin+(max-colW)/2;
   const c=(t:string,size:number,yy:number,f:PDFFont=font,color=ink)=>write(t,size,x+(w-measure(t,size,f))/2,yy,f,color);
   if(s.signed_at&&signatureImages.has(s.id)){const png=await pdf.embedPng(signatureImages.get(s.id)!);const scale=Math.min((w-15)/png.width,43/png.height,1);page.drawImage(png,{x:x+(w-png.width*scale)/2,y:lineY+3,width:png.width*scale,height:png.height*scale})}
   page.drawLine({start:{x:x+12,y:lineY},end:{x:x+w-12,y:lineY},color:ink,thickness:.65});
   let ty=lineY-16;for(const line of names[i]){c(line,16,ty);ty-=18}c(s.role,15,ty,bold);ty-=18;
   if(s.signed_at){for(const line of wrap('ลงนามเมื่อ '+bahtDate(s.signed_at),12,font,w)){c(line,12,ty,font,muted);ty-=15}}else c('วันที่ลงนาม ................................',13,ty,font,muted);
 }
 y=top-signH-Math.max(...names.map(a=>a.length))*18;
 y-=4;
 ensure(68);draw('บันทึกอ้างอิงเอกสารอิเล็กทรอนิกส์',14,bold);
 for(const l of wrap('เลขอ้างอิง: '+doc.id,11,font)){draw(l,11,font,margin,muted)}
 draw('SHA-256 ของข้อความและข้อมูลคู่สัญญา',11,font,margin,muted);
 page.drawText(doc.data_hash,{x:margin,y,size:8,font:latin,color:muted});y-=12;
 for(const s of signers.filter(s=>s.signed_at)){ensure(33);draw(s.role+' - SHA-256 ลายมือชื่อ',12,font,margin,muted);page.drawText(s.signature_hash,{x:margin,y,size:8,font:latin,color:muted});y-=16}
 for(const line of wrap('ระบบบันทึกลายมือชื่ออิเล็กทรอนิกส์ การยอมรับข้อความ และวันเวลา ไม่ใช่ลายมือชื่อดิจิทัลที่รับรองด้วยใบรับรองจาก CA',11,font)){ensure(14);draw(line,11,font,margin,muted)}
 const pages=pdf.getPages();pages.forEach((p,i)=>{p.drawLine({start:{x:margin,y:39},end:{x:width-margin,y:39},color:rule,thickness:.5});p.drawText('ESTATE ROIET  |  '+serial,{x:margin,y:23,size:9,font:latin,color:muted});p.drawText(String(i+1)+' / '+pages.length,{x:width-margin-24,y:23,size:9,font:latin,color:muted})});
 return pdf.save();
}
