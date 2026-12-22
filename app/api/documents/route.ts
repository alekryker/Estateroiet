import { env } from 'cloudflare:workers';
import {files} from '../../../lib/estate/files';
import {isAdmin,sameOrigin as originOK} from '../../../lib/estate/auth';
import {makePDF,type EstateDocument,type EstateSigner} from '../../../lib/estate/pdf';
export const dynamic='force-dynamic';
const titles:Record<string,string>={broker:'สัญญาแต่งตั้งนายหน้าฝากเช่า',lease:'สัญญาเช่าบ้าน',receipt:'ใบรับเงินค่านายหน้า'};
const roles:Record<string,string[]>={broker:['เจ้าของบ้าน','นายหน้า'],lease:['ผู้ให้เช่า','ผู้เช่า'],receipt:['ผู้รับเงินค่านายหน้า']};
const consent='ข้าพเจ้าได้อ่านและเข้าใจเอกสารฉบับนี้ ยืนยันว่าข้าพเจ้าคือผู้มีชื่อเป็นคู่สัญญาหรือผู้ลงนามที่ได้รับมอบหมาย และยอมรับที่จะลงลายมือชื่ออิเล็กทรอนิกส์ในข้อความฉบับนี้';
const json=(v:unknown,s=200)=>Response.json(v,{status:s,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
const err=(msg:string,s=400)=>json({error:msg},s);
const trim=(x:unknown,max=200)=>typeof x==='string'?x.trim().slice(0,max):'';
const hex=(b:ArrayBuffer|Uint8Array)=>Array.from(b instanceof Uint8Array?b:new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('');
const hash=async(v:string|Uint8Array)=>hex(await crypto.subtle.digest('SHA-256',typeof v==='string'?new TextEncoder().encode(v):new Uint8Array(v)));
const randomToken=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const randomPin=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%90000000+10000000);
type DocRow=EstateDocument & {property_id:string;status:string;draft_pdf_key:string;draft_pdf_hash:string;signed_pdf_key:string;signed_pdf_hash:string;completed_at:number};
type SignerRow=EstateSigner & {token_hash:string;pin_hash:string;expires_at:number;attempts:number};
const db=()=>{if(!env.DB)throw new Error('DB unavailable');return env.DB};
const bucket=()=>{const f=files();if(!f)throw new Error('File storage unavailable');return f};
const getDoc=(id:string)=>db().prepare('SELECT * FROM estate_documents WHERE id=?').bind(id).first<DocRow>();
const getSigners=async(id:string)=>(await db().prepare('SELECT * FROM estate_document_signers WHERE document_id=? ORDER BY rowid').bind(id).all<SignerRow>()).results;
const safeSigners=(a:SignerRow[])=>a.map(s=>({id:s.id,role:s.role,expected_name:s.expected_name,signed_name:s.signed_name,signed_at:s.signed_at,expires_at:s.expires_at,attempts:s.attempts}));
const safeDoc=(d:DocRow,s:SignerRow[])=>({id:d.id,property_id:d.property_id,kind:d.kind,title:d.title,body:d.body,data_hash:d.data_hash,status:d.status,created_at:d.created_at,completed_at:d.completed_at,finalReady:!!d.signed_pdf_key,draft_pdf_hash:d.draft_pdf_hash,signed_pdf_hash:d.signed_pdf_hash,signers:safeSigners(s)});
async function authSigner(token:unknown,pin:unknown){
 const t=trim(token,128),p=trim(pin,16);
 if(!/^[a-f0-9]{64}$/.test(t)||!/^\d{8}$/.test(p))return null;
 const th=await hash(t),s=await db().prepare('SELECT * FROM estate_document_signers WHERE token_hash=?').bind(th).first<SignerRow>();
 if(!s||s.expires_at<Date.now()||s.attempts>=6)return null;
 if(await hash(t+':'+p)!==s.pin_hash){await db().prepare('UPDATE estate_document_signers SET attempts=attempts+1 WHERE id=? AND attempts<6').bind(s.id).run();return null}
 const d=await getDoc(s.document_id);
 if(!d||d.status==='void')return null;
 return {s,d};
}
async function createToken(){
 const token=randomToken(),pin=randomPin(),expiresAt=Date.now()+14*24*60*60*1000;
 return {token,pin,tokenHash:await hash(token),pinHash:await hash(token+':'+pin),expiresAt};
}
async function fileResponse(d:DocRow,final:boolean){
 const key=final?d.signed_pdf_key:d.draft_pdf_key;
 if(!key)return err('PDF ฉบับลงนามครบยังไม่พร้อม',404);
 const obj=await bucket().get(key);if(!obj)return err('ไม่พบไฟล์ PDF',404);
 return new Response(obj.body,{headers:{'Content-Type':'application/pdf','Content-Disposition':'attachment; filename="Estate-RoiEt-'+d.id.slice(0,12)+(final?'-signed':'-unsigned')+'.pdf"','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});
}
async function finalize(id:string){
 const doc=await getDoc(id);if(!doc||doc.status==='void')return false;if(doc.signed_pdf_key)return true;
 const signers=await getSigners(id);if(!signers.length||signers.some(s=>!s.signed_at))return false;
 const imgs=new Map<string,Uint8Array>();
 for(const s of signers){const f=await bucket().get(s.signature_key);if(!f)throw new Error('missing signature');const bytes=new Uint8Array(await f.arrayBuffer());if(await hash(bytes)!==s.signature_hash)throw new Error('signature hash mismatch');imgs.set(s.id,bytes)}
 const pdf=await makePDF(doc,signers,imgs,true),checksum=await hash(pdf),key='documents/'+id+'/signed-'+crypto.randomUUID()+'.pdf';
 await bucket().put(key,pdf,{httpMetadata:{contentType:'application/pdf'}});
 const result=await db().prepare("UPDATE estate_documents SET signed_pdf_key=?,signed_pdf_hash=?,status='completed',completed_at=? WHERE id=? AND status='awaiting' AND signed_pdf_key=''").bind(key,checksum,Math.max(...signers.map(s=>s.signed_at)),id).run();
 if(!result.meta.changes){await bucket().delete(key).catch(()=>{});return !!(await getDoc(id))?.signed_pdf_key}
 return true;
}
export async function GET(req:Request){
 if(!await isAdmin(req))return err('ไม่มีสิทธิ์เข้าถึงเอกสาร',403);
 if(!env.DB)return err('ระบบเอกสารยังไม่พร้อม',503);
 const u=new URL(req.url),a=u.searchParams.get('action')||'list';
 try{
  if(a==='list'){const ds=(await db().prepare('SELECT * FROM estate_documents ORDER BY created_at DESC LIMIT 200').all<DocRow>()).results;
   const ss=(await db().prepare('SELECT * FROM estate_document_signers WHERE document_id IN (SELECT id FROM estate_documents ORDER BY created_at DESC LIMIT 200) ORDER BY rowid').all<SignerRow>()).results;
   return json({documents:ds.map(d=>safeDoc(d,ss.filter(s=>s.document_id===d.id)))})}
  if(a==='pdf'){const d=await getDoc(trim(u.searchParams.get('id'),80));if(!d)return err('ไม่พบเอกสาร',404);return fileResponse(d,u.searchParams.get('variant')==='signed')}
  return err('ไม่พบเส้นทาง',404);
 }catch(e){console.error('document read failed',e);return err('โหลดเอกสารไม่สำเร็จ',500)}
}
export async function POST(req:Request){
 if(!originOK(req))return err('คำขอไม่ได้มาจากเว็บไซต์นี้',403);
 if(!env.DB)return err('ระบบเอกสารยังไม่พร้อม',503);
 const a=new URL(req.url).searchParams.get('action')||'';
 if(!['inspect','sign','signer-pdf'].includes(a)&&!await isAdmin(req))return err('ไม่มีสิทธิ์เข้าถึงเอกสาร',403);
 if(Number(req.headers.get('content-length')||0)>850000)return err('ข้อมูลมีขนาดใหญ่เกินไป',413);
 try{
 const v=await req.json() as Record<string,any>;
 if(a==='create'){
  const kind=trim(v.kind,40),body=trim(v.body,10000),propertyId=trim(v.property_id,80);
  if(!titles[kind]||body.length<40||!Array.isArray(v.signers)||v.signers.length!==roles[kind].length)return err('ข้อมูลเอกสารไม่ครบถ้วน');
  const names=v.signers.map((n:unknown)=>trim(n,150));if(names.some((n:string)=>!n)||new Set(names.map((n:string)=>n.toLowerCase())).size!==names.length)return err('โปรดระบุชื่อผู้ลงนามที่แตกต่างกันให้ครบ');
  if(propertyId&&!await db().prepare('SELECT id FROM properties WHERE id=?').bind(propertyId).first())return err('ไม่พบทรัพย์ที่เลือก',404);
  const now=Date.now(),id=crypto.randomUUID(),idLabel='ER-'+id.slice(0,8).toUpperCase();
  const prepared=await Promise.all(names.map(async(name:string,i:number)=>({id:crypto.randomUUID(),document_id:id,role:roles[kind][i],expected_name:name,signed_at:0,signed_name:'',signature_hash:'',signature_key:'',consent:'',...await createToken()})));
  const data_hash=await hash(JSON.stringify({documentId:id,kind,title:titles[kind],body,signers:prepared.map(s=>({role:s.role,name:s.expected_name}))}));
  const doc={id,kind,title:titles[kind],body,data_hash,created_at:now};
  const pdf=await makePDF(doc,prepared,new Map(),false),pdfHash=await hash(pdf),key='documents/'+id+'/unsigned.pdf';await bucket().put(key,pdf,{httpMetadata:{contentType:'application/pdf'}});
  try{await db().batch([db().prepare('INSERT INTO estate_documents (id,property_id,kind,title,body,data_hash,status,draft_pdf_key,draft_pdf_hash,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id,propertyId,kind,doc.title,body,data_hash,'awaiting',key,pdfHash,now),...prepared.map(s=>db().prepare('INSERT INTO estate_document_signers (id,document_id,role,expected_name,token_hash,pin_hash,expires_at) VALUES (?,?,?,?,?,?,?)').bind(s.id,id,s.role,s.expected_name,s.tokenHash,s.pinHash,s.expiresAt))])}catch(e){await bucket().delete(key).catch(()=>{});throw e}
  return json({id,idLabel,links:prepared.map(s=>({id:s.id,role:s.role,name:s.expected_name,token:s.token,pin:s.pin,expiresAt:s.expiresAt}))},201);
 }
 if(a==='reissue'){
  const id=trim(v.signerId,80),s=await db().prepare('SELECT * FROM estate_document_signers WHERE id=?').bind(id).first<SignerRow>();if(!s||s.signed_at)return err('ไม่สามารถออกลิงก์ใหม่ได้',409);
  const t=await createToken(),r=await db().prepare("UPDATE estate_document_signers SET token_hash=?,pin_hash=?,expires_at=?,attempts=0 WHERE id=? AND signed_at=0 AND EXISTS(SELECT 1 FROM estate_documents WHERE id=estate_document_signers.document_id AND status='awaiting')").bind(t.tokenHash,t.pinHash,t.expiresAt,id).run();
  if(!r.meta.changes)return err('เอกสารไม่อยู่ในสถานะรอลงนาม',409);
  return json({links:[{id,role:s.role,name:s.expected_name,token:t.token,pin:t.pin,expiresAt:t.expiresAt}]});
 }
 if(a==='void'){
  const id=trim(v.id,80),r=await db().prepare("UPDATE estate_documents SET status='void' WHERE id=? AND status='awaiting' AND NOT EXISTS(SELECT 1 FROM estate_document_signers WHERE document_id=? AND signed_at>0)").bind(id,id).run();
  return r.meta.changes?json({ok:true}):err('ยกเลิกการส่งได้เฉพาะเอกสารที่ยังไม่มีการลงนาม',409);
 }
 if(a==='finalize'){return await finalize(trim(v.id,80))?json({ok:true}):err('ยังลงนามไม่ครบหรือเอกสารไม่พร้อม',409)}
 if(['inspect','sign','signer-pdf'].includes(a)){
  const auth=await authSigner(v.token,v.pin);if(!auth)return err('ลิงก์หรือรหัสไม่ถูกต้อง หมดอายุ หรือถูกล็อก กรุณาติดต่อผู้ส่งเอกสาร',403);
  const {s,d}=auth;
  if(a==='signer-pdf')return fileResponse(d,!!d.signed_pdf_key);
  if(a==='inspect')return json({document:{id:d.id,title:d.title,body:d.body,data_hash:d.data_hash,status:d.status,created_at:d.created_at,finalReady:!!d.signed_pdf_key},signer:{role:s.role,name:s.expected_name,signedAt:s.signed_at},consent});
  if(s.signed_at)return err('คุณลงนามเอกสารนี้แล้ว',409);
  if(d.status!=='awaiting'||trim(v.hash,128)!==d.data_hash||v.consent!==true||trim(v.name,150).normalize('NFC')!==s.expected_name.normalize('NFC'))return err('โปรดตรวจสอบเอกสาร ชื่อผู้ลงนาม และยอมรับเงื่อนไข');
  const raw=trim(v.signature,750000);if(!raw.startsWith('data:image/png;base64,'))return err('โปรดลงลายมือชื่อ');
  let bytes:Uint8Array;try{bytes=Uint8Array.from(atob(raw.slice(22)),c=>c.charCodeAt(0))}catch{return err('รูปแบบลายมือชื่อไม่ถูกต้อง')}
  if(bytes.length<100||bytes.length>500000||bytes[0]!==137||bytes[1]!==80||bytes[2]!==78||bytes[3]!==71)return err('รูปแบบลายมือชื่อไม่ถูกต้อง');
  // PNG dimensions are checked before accepting the image for PDF rendering.
  if(bytes.length<24)return err('รูปแบบลายมือชื่อไม่ถูกต้อง');
  const view=new DataView(bytes.buffer);if(view.getUint32(16)>1600||view.getUint32(20)>800||view.getUint32(16)<100||view.getUint32(20)<40)return err('ขนาดภาพลายมือชื่อไม่ถูกต้อง');
  const signatureHash=await hash(bytes),key='documents/'+d.id+'/signatures/'+s.id+'-'+crypto.randomUUID()+'.png',now=Date.now();
  await bucket().put(key,bytes,{httpMetadata:{contentType:'image/png'}});
  const res=await db().prepare("UPDATE estate_document_signers SET signed_name=?,signed_at=?,signature_key=?,signature_hash=?,consent=? WHERE id=? AND signed_at=0 AND token_hash=? AND expires_at>=? AND attempts<6 AND EXISTS(SELECT 1 FROM estate_documents WHERE id=estate_document_signers.document_id AND status='awaiting')").bind(s.expected_name,now,key,signatureHash,consent,s.id,s.token_hash,now).run();
  if(!res.meta.changes){await bucket().delete(key).catch(()=>{});return err('ลิงก์ถูกเปลี่ยนหรือมีการลงนามแล้ว',409)}
  let finalReady=false,pdfPending=false;try{finalReady=await finalize(d.id)}catch(e){console.error('final PDF pending',e);pdfPending=true}
  return json({ok:true,finalReady,pdfPending,signedAt:now});
 }
 return err('ไม่พบเส้นทาง',404);
 }catch(e){if(e instanceof Error&&e.message==='PDF_UNSUPPORTED_CHARACTERS')return err('PDF รองรับอักขระไทยและอักษรละติน โปรดตรวจสอบอักขระหรืออีโมจิในข้อความ');console.error('document action failed',e);return err('ดำเนินการกับเอกสารไม่สำเร็จ กรุณาลองใหม่',500)}
}
