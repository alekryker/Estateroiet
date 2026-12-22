'use strict';
// Demo back office: answers the admin and signing API calls from localStorage.
// Nothing is sent anywhere and nothing here can reach the real back office.
(()=>{
const KEY='estate-demo-v1',DAY=864e5;
const roles={broker:['เจ้าของบ้าน','นายหน้า'],lease:['ผู้ให้เช่า','ผู้เช่า'],receipt:['ผู้รับเงินค่านายหน้า']};
const titles={broker:'สัญญาแต่งตั้งนายหน้าฝากเช่า',lease:'สัญญาเช่าบ้าน',receipt:'ใบรับเงินค่านายหน้า'};
const consent='โหมดทดลอง: ข้าพเจ้าทดสอบการลงลายมือชื่ออิเล็กทรอนิกส์ เอกสารนี้ไม่มีผลผูกพัน';
const SAMPLE='ตัวอย่างเอกสารจากโหมดทดลอง - ข้อมูลสมมติ ไม่มีผลผูกพัน\n\n';
function seed(){
 const now=Date.now();
 const p=(id,title,type,mode,district,price,beds,baths,area,photo,status,commission,paid,days)=>({id,title,type,mode,district,price,beds,baths,area,description:'ข้อมูลสมมติสำหรับทดลองใช้หลังบ้าน',photo,cover_key:'',status,owner_name:'เจ้าของตัวอย่าง '+id.slice(-1),owner_contact:'LINE: demo-owner-'+id.slice(-1),commission,paid,created_at:now-days*DAY,updated_at:now-days*DAY});
 const l=(id,name,mode,type,district,budget,notes,status,days)=>({id,property_id:'',name,contact:'LINE: demo-'+id,mode,type,district,budget,notes,status,admin_notes:'',created_at:now-days*DAY,updated_at:now-days*DAY});
 return {line:'',docs:[],properties:[
  p('demo-1','บ้านเดี่ยว 3 ห้องนอน (ตัวอย่าง)','บ้าน','เช่า','เมืองร้อยเอ็ด',8000,3,2,'60 ตร.ว.',0,'published',8000,0,2),
  p('demo-2','ห้องพักใกล้ตลาด (ตัวอย่าง)','หอพัก','เช่า','เสลภูมิ',2800,1,1,'24 ตร.ม.',3,'pending',0,0,1),
  p('demo-3','ที่ดินติดถนน (ตัวอย่าง)','ที่ดิน','ขาย','โพนทอง',950000,0,0,'1 ไร่',1,'published',28500,0,6),
  p('demo-4','บ้านเช่า 2 ห้องนอน (ตัวอย่าง)','บ้าน','เช่า','ธวัชบุรี',5500,2,1,'50 ตร.ว.',2,'rented',5500,1,30),
  p('demo-5','อาคารพาณิชย์ 2 ชั้น (ตัวอย่าง)','อาคารพาณิชย์','ขาย','เมืองร้อยเอ็ด',2400000,2,2,'20 ตร.ว.',4,'sold',72000,0,45)],
 leads:[l('lead-1','ลูกค้าตัวอย่าง ก','เช่า','บ้าน','เมืองร้อยเอ็ด',7000,'ต้องการ 2 ห้องนอน มีที่จอดรถ','new',0),l('lead-2','ลูกค้าตัวอย่าง ข','ซื้อ','ที่ดิน','โพนทอง',1000000,'อยากได้ที่ดินติดถนน','viewing',4),l('lead-3','ลูกค้าตัวอย่าง ค','เช่า','หอพัก','ทุกอำเภอ',3000,'เข้าอยู่ต้นเดือน','contacted',2)]};
}
let memory=null;
const load=()=>{try{const s=JSON.parse(localStorage.getItem(KEY));if(s)return s}catch{}return memory||(memory=seed())};
const store=s=>{memory=s;try{localStorage.setItem(KEY,JSON.stringify(s))}catch{throw new Error('พื้นที่ทดลองในเบราว์เซอร์เต็ม กรุณากดเริ่มข้อมูลใหม่')}};
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}});
const fail=(m,s=400)=>json({error:m},s);
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const hash=async v=>hex(await crypto.subtle.digest('SHA-256',typeof v==='string'?new TextEncoder().encode(v):v));
const token=()=>({token:hex(crypto.getRandomValues(new Uint8Array(32))),pin:String(10000000+crypto.getRandomValues(new Uint32Array(1))[0]%90000000),expires_at:Date.now()+14*DAY});
const pngBytes=url=>Uint8Array.from(atob(url.split(',')[1]),c=>c.charCodeAt(0));
async function pdf(d){
 const {makePDF}=await import(new URL('pdf.js',document.baseURI).href);
 const done=d.status==='completed',images=new Map(done?d.signers.map(s=>[s.id,pngBytes(s.signature)]):[]);
 return new Blob([await makePDF(d,done?d.signers:d.signers.map(s=>({...s,signed_at:0})),images,done)],{type:'application/pdf'});
}
async function thumbnail(file){
 const image=await createImageBitmap(file),scale=Math.min(1,640/image.width),c=document.createElement('canvas');
 c.width=Math.round(image.width*scale);c.height=Math.round(image.height*scale);c.getContext('2d').drawImage(image,0,0,c.width,c.height);
 return c.toDataURL('image/jpeg',.75);
}
const link=s=>({id:s.id,role:s.role,name:s.expected_name,token:s.token,pin:s.pin,expiresAt:s.expires_at});
async function estate(action,options){
 const s=load(),post=options.method==='POST';
 if(action==='admin')return json({properties:s.properties,leads:s.leads});
 if(action==='contact'){
  if(!post)return json({lineUrl:s.line});
  const v=JSON.parse(options.body).line.trim();
  const url=!v?'':/^@[\w.-]+$/.test(v)?'https://line.me/R/ti/p/'+v:/^[\w.-]+$/.test(v)?'https://line.me/R/ti/p/~'+v:/^https:\/\/(lin\.ee|line\.me|page\.line\.me)\//.test(v)?v:null;
  if(url===null)return fail('กรุณาระบุ LINE ID หรือลิงก์ line.me / lin.ee ที่ถูกต้อง');
  s.line=url;store(s);return json({ok:true,lineUrl:url});
 }
 if(action==='lead-status'){const d=JSON.parse(options.body),l=s.leads.find(x=>x.id===d.id);if(!l)return fail('ไม่พบรายการ',404);Object.assign(l,{status:d.status,admin_notes:d.admin_notes,updated_at:Date.now()});store(s);return json({ok:true})}
 if(action==='property'){
  const f=options.body,id=f.get('id'),now=Date.now();let p=s.properties.find(x=>x.id===id);
  if(!p){p={id:crypto.randomUUID(),cover_key:'',created_at:now};s.properties.unshift(p)}
  for(const k of ['title','type','mode','district','area','description','status','owner_name','owner_contact'])p[k]=String(f.get(k)||'').trim();
  for(const k of ['price','beds','baths','commission'])p[k]=Number(f.get(k))||0;
  p.paid=f.get('paid')==='1'?1:0;p.photo={'ที่ดิน':1,'คอนโด':3,'อาคารพาณิชย์':4,'หอพัก':3}[p.type]??0;p.updated_at=now;
  const cover=f.get('cover');if(cover&&cover.size)p.cover_data=await thumbnail(cover);
  store(s);return json({ok:true,id:p.id});
 }
 return fail('ไม่พบเส้นทาง',404);
}
async function documents(action,options){
 const s=load(),v=options.body?JSON.parse(options.body):{};
 if(action==='list')return json({documents:s.docs.map(d=>({...d,finalReady:d.status==='completed',signers:d.signers.map(({token,pin,signature,...x})=>x)}))});
 if(action==='create'){
  const names=v.signers.map(n=>String(n||'').trim());
  if(names.some(n=>!n)||new Set(names.map(n=>n.toLowerCase())).size!==names.length)return fail('โปรดระบุชื่อผู้ลงนามที่แตกต่างกันให้ครบ');
  const id=crypto.randomUUID(),body=SAMPLE+v.body;
  const signers=names.map((n,i)=>({id:crypto.randomUUID(),document_id:id,role:roles[v.kind][i],expected_name:n,signed_name:'',signed_at:0,signature_hash:'',signature:'',attempts:0,...token()}));
  s.docs.unshift({id,property_id:v.property_id||'',kind:v.kind,title:titles[v.kind],body,data_hash:await hash(JSON.stringify([id,body,names])),status:'awaiting',created_at:Date.now(),completed_at:0,signers});
  store(s);return json({id,links:signers.map(link)},201);
 }
 if(action==='void'){const d=s.docs.find(x=>x.id===v.id);if(!d||d.status!=='awaiting'||d.signers.some(x=>x.signed_at))return fail('ยกเลิกการส่งได้เฉพาะเอกสารที่ยังไม่มีการลงนาม',409);d.status='void';store(s);return json({ok:true})}
 if(action==='reissue'){const x=s.docs.filter(d=>d.status==='awaiting').flatMap(d=>d.signers).find(x=>x.id===v.signerId);if(!x||x.signed_at)return fail('ไม่สามารถออกลิงก์ใหม่ได้',409);Object.assign(x,token(),{attempts:0});store(s);return json({links:[link(x)]})}
 // Signing page
 const d=s.docs.find(d=>d.signers.some(x=>x.token===v.token)),x=d?.signers.find(x=>x.token===v.token);
 if(!x||d.status==='void'||x.attempts>=6||x.expires_at<Date.now())return fail('ลิงก์นี้ใช้ได้เฉพาะในเบราว์เซอร์ที่สร้างเอกสารทดลอง หรือหมดอายุแล้ว',403);
 if(x.pin!==v.pin){x.attempts++;store(s);return fail('รหัสไม่ถูกต้อง',403)}
 if(action==='inspect')return json({document:{id:d.id,title:d.title,body:d.body,data_hash:d.data_hash,status:d.status,created_at:d.created_at,finalReady:d.status==='completed'},signer:{role:x.role,name:x.expected_name,signedAt:x.signed_at},consent});
 if(action==='signer-pdf')return new Response(await pdf(d));
 if(action==='sign'){
  if(x.signed_at)return fail('คุณลงนามเอกสารนี้แล้ว',409);
  Object.assign(x,{signed_name:x.expected_name,signed_at:Date.now(),signature:v.signature,signature_hash:await hash(pngBytes(v.signature)),consent});
  if(d.signers.every(y=>y.signed_at)){d.status='completed';d.completed_at=Date.now()}
  store(s);return json({ok:true,finalReady:d.status==='completed',pdfPending:false,signedAt:x.signed_at});
 }
 return fail('ไม่พบเส้นทาง',404);
}
const realFetch=window.fetch.bind(window);
window.fetch=async(input,options={})=>{
 const url=String(input?.url||input);if(!url.startsWith('/api/'))return realFetch(input,options);
 const action=new URL(url,location.origin).searchParams.get('action');
 try{return await (url.startsWith('/api/estate')?estate:documents)(action,options)}catch(e){console.error(e);return fail(e.message||'เกิดข้อผิดพลาดในโหมดทดลอง',500)}
};
document.addEventListener('click',async ev=>{
 if(ev.target.closest('#demoReset')){if(confirm('ล้างข้อมูลทดลองทั้งหมดและเริ่มใหม่?')){localStorage.removeItem(KEY);location.reload()}return}
 const a=ev.target.closest('a[href^="/api/documents"]');if(!a)return;ev.preventDefault();
 const d=load().docs.find(x=>x.id===new URL(a.href).searchParams.get('id'));if(!d)return;
 try{const u=URL.createObjectURL(await pdf(d)),t=document.createElement('a');t.href=u;t.download='DEMO-'+d.id.slice(0,8)+'.pdf';t.click();setTimeout(()=>URL.revokeObjectURL(u),5000)}catch(e){console.error(e);alert('สร้าง PDF ไม่สำเร็จ')}
},true);
})();
