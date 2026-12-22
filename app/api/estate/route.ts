import {env} from "cloudflare:workers";
import {files} from "../../../lib/estate/files";
import {isAdmin as admin,sameOrigin} from "../../../lib/estate/auth";
export const dynamic="force-dynamic";
const districts=['เมืองร้อยเอ็ด','เกษตรวิสัย','ปทุมรัตต์','จตุรพักตรพิมาน','ธวัชบุรี','พนมไพร','โพนทอง','โพธิ์ชัย','หนองพอก','เสลภูมิ','สุวรรณภูมิ','เมืองสรวง','โพนทราย','อาจสามารถ','เมยวดี','ศรีสมเด็จ','จังหาร','เชียงขวัญ','หนองฮี','ทุ่งเขาหลวง'];
const types=['บ้าน','ที่ดิน','คอนโด','อาคารพาณิชย์','หอพัก'];
const states=['pending','draft','published','sold','rented','archived'];
const leadStates=['new','contacted','viewing','negotiating','closed','lost'];
const fallbackPhoto:Record<string,number>={'บ้าน':0,'ที่ดิน':1,'คอนโด':3,'อาคารพาณิชย์':4,'หอพัก':3};
const json=(v:unknown,s=200)=>Response.json(v,{status:s,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const error=(msg:string,s=400)=>json({error:msg},s);
// Actions the public website may call from another origin. Admin actions stay same-origin.
// Split by method because POST contact changes a setting while GET contact only reads it.
const publicActions=(method:string)=>method==='GET'?['list','contact']:['lead','submit'];
const allowedOrigin=(r:Request)=>{const o=r.headers.get('origin');return o&&publicActions(r.method).includes(new URL(r.url).searchParams.get('action')||'list')&&(env.ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).includes(o)?o:null};
const withCors=(r:Request,res:Response)=>{const o=allowedOrigin(r);if(o){res.headers.set('Access-Control-Allow-Origin',o);res.headers.append('Vary','Origin')}return res};
const safeOrigin=(r:Request)=>Boolean(allowedOrigin(r))||sameOrigin(r);
export async function OPTIONS(req:Request){
 const res=new Response(null,{status:204});
 if(allowedOrigin(req)){res.headers.set('Access-Control-Allow-Methods','GET, POST');res.headers.set('Access-Control-Allow-Headers','Content-Type');res.headers.set('Access-Control-Max-Age','86400')}
 return withCors(req,res);
}
export async function GET(req:Request){return withCors(req,await handleGet(req))}
export async function POST(req:Request){return withCors(req,await handlePost(req))}
const trim=(x:unknown,max=200)=>typeof x==='string'?x.trim().slice(0,max):'';
const num=(x:unknown,max=1e10)=>{const n=Number(x);return Number.isFinite(n)&&n>=0&&n<=max?n:NaN};
function normalizeLine(value:unknown):string|null{
 const input=trim(value,300);
 if(!input)return '';
 if(/^@[a-zA-Z0-9._-]{1,100}$/.test(input))return 'https://line.me/R/ti/p/'+input;
 if(/^[a-zA-Z0-9._-]{1,100}$/.test(input))return 'https://line.me/R/ti/p/~'+input;
 try{
  const u=new URL(input);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash)return null;
  const valid=(u.hostname==='lin.ee'&&/^\/[a-zA-Z0-9_-]+\/?$/.test(u.pathname))||
   (u.hostname==='line.me'&&/^\/(?:R\/)?ti\/p\/[~@%a-zA-Z0-9._-]+\/?$/.test(u.pathname))||
   (u.hostname==='page.line.me'&&/^\/[~@%a-zA-Z0-9._-]+\/?$/.test(u.pathname));
  return valid?u.href:null;
 }catch{return null}
}
function publicProperty(p:any){return {id:p.id,title:p.title,type:p.type,mode:p.mode,district:p.district,price:p.price,beds:p.beds,baths:p.baths,area:p.area,desc:p.description,photo:p.photo,cover:p.cover_key?'/api/estate?action=image&id='+encodeURIComponent(p.id):'',createdAt:p.created_at,updatedAt:p.updated_at}}
async function handleGet(req:Request){
 const url=new URL(req.url),action=url.searchParams.get('action')||'list';
 if(action==='session')return json({admin:await admin(req)});
 if(!env.DB)return error('ยังไม่เชื่อมต่อฐานข้อมูล',503);
 try{
 if(action==='contact'){
   const row=await env.DB.prepare("SELECT value FROM estate_settings WHERE key='line_url'").first<{value:string}>();
   return json({lineUrl:normalizeLine(row?.value)||''});
 }
 if(action==='image'){
   const id=trim(url.searchParams.get('id'),80);
   const p=await env.DB.prepare('SELECT cover_key,status FROM properties WHERE id=?').bind(id).first<{cover_key:string,status:string}>();
   if(!p||!p.cover_key||(p.status!=='published'&&!await admin(req)))return error('ไม่พบรูป',404);
   const ob=await files()!.get(p.cover_key); if(!ob)return error('ไม่พบรูป',404);
   return new Response(ob.body,{headers:{'Content-Type':ob.httpMetadata?.contentType||'image/jpeg','Cache-Control':p.status==='published'?'public, max-age=300':'no-store','X-Content-Type-Options':'nosniff'}});
 }
 if(action==='list'){
   const {results}=await env.DB.prepare("SELECT * FROM properties WHERE status='published' ORDER BY created_at DESC LIMIT 1000").all();
   return json({properties:results.map(publicProperty)});
 }
 if(action==='admin'){
   if(!await admin(req))return error('ไม่มีสิทธิ์เข้าถึงหลังบ้าน',403);
   const [p,l]=await Promise.all([env.DB.prepare('SELECT * FROM properties ORDER BY created_at DESC LIMIT 1000').all(),env.DB.prepare('SELECT * FROM leads ORDER BY created_at DESC LIMIT 1000').all()]);
   return json({properties:p.results,leads:l.results});
 }
 return error('ไม่พบเส้นทาง',404);
 }catch(e){console.error('Estate GET failed',e);return error('ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่',500)}
}
async function handlePost(req:Request){
 if(!safeOrigin(req))return error('คำขอไม่ได้มาจากเว็บไซต์นี้',403);
 if(!env.DB)return error('ยังไม่เชื่อมต่อฐานข้อมูล',503);
 const action=new URL(req.url).searchParams.get('action')||'';
 const privileged=await admin(req);
 if(['property','lead-status','contact'].includes(action)&&!privileged)return error('ไม่มีสิทธิ์เข้าถึงหลังบ้าน',403);
 const now=Date.now();
 try{
 if(action==='contact'){
   const data=await req.json() as Record<string,unknown>;const value=normalizeLine(data.line);
   if(value===null||typeof data.line!=='string')return error('กรุณาระบุ LINE ID หรือลิงก์ line.me / lin.ee ที่ถูกต้อง');
   await env.DB.prepare("INSERT INTO estate_settings (key,value,updated_at) VALUES ('line_url',?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value,updated_at=excluded.updated_at").bind(value,now).run();
   return json({ok:true,lineUrl:value});
 }
 if(action==='lead'||action==='lead-status'){
   const d=await req.json() as Record<string,unknown>;
   if(action==='lead-status'){
    const id=trim(d.id,80), status=trim(d.status,30),note=trim(d.admin_notes,2000);
    if(!id||!leadStates.includes(status))return error('สถานะไม่ถูกต้อง');
    const result=await env.DB.prepare('UPDATE leads SET status=?,admin_notes=?,updated_at=? WHERE id=?').bind(status,note,now,id).run();
    return result.meta.changes?json({ok:true}):error('ไม่พบรายการ',404);
   }
   const name=trim(d.name,100),contact=trim(d.contact,100),mode=trim(d.mode,20),type=trim(d.type,30),district=trim(d.district,50),budget=num(d.budget),notes=trim(d.notes,2000),propertyId=trim(d.propertyId,80);
   if(!name||!contact||!['ซื้อ','เช่า'].includes(mode)||!types.includes(type)||(!districts.includes(district)&&district!=='ทุกอำเภอ')||!Number.isFinite(budget))return error('กรุณากรอกข้อมูลให้ครบถ้วน');
   await env.DB.prepare('INSERT INTO leads (id,property_id,name,contact,mode,type,district,budget,notes,status,admin_notes,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(crypto.randomUUID(),propertyId,name,contact,mode,type,district,budget,notes,'new','',now,now).run();
   return json({ok:true},201);
 }
 if(action==='property'||action==='submit'){
   const length=Number(req.headers.get('content-length')||0);if(length>6*1024*1024)return error('รูปภาพมีขนาดใหญ่เกินไป',413);
   const d=await req.formData(),title=trim(d.get('title'),120),type=trim(d.get('type'),40),mode=trim(d.get('mode'),20),district=trim(d.get('district'),50),price=num(d.get('price')),beds=num(d.get('beds')||0,100),baths=num(d.get('baths')||0,100),area=trim(d.get('area'),60),description=trim(d.get('description')||d.get('desc'),3000),ownerName=trim(d.get('owner_name'),100),ownerContact=trim(d.get('owner_contact'),100);
   if(!title||!types.includes(type)||!['ขาย','เช่า'].includes(mode)||!districts.includes(district)||!Number.isFinite(price)||price<=0||!Number.isInteger(beds)||!Number.isInteger(baths))return error('กรุณากรอกข้อมูลอสังหาริมทรัพย์ให้ถูกต้อง');
   if(action==='submit'&&(!ownerName||!ownerContact))return error('กรุณาระบุชื่อและช่องทางติดต่อ');
   const isManage=action==='property', id=isManage&&trim(d.get('id'),80)||crypto.randomUUID(),status=isManage?trim(d.get('status'),30):'pending',commission=isManage?num(d.get('commission')||0):0,paid=isManage&&d.get('paid')==='1'?1:0;
   if(!states.includes(status)||!Number.isFinite(commission))return error('สถานะหรือค่านายหน้าไม่ถูกต้อง');
   const previous=isManage&&d.get('id')?await env.DB.prepare('SELECT cover_key FROM properties WHERE id=?').bind(id).first<{cover_key:string}>():null;
   if(isManage&&d.get('id')&&!previous)return error('ไม่พบประกาศ',404);
   let key=previous?.cover_key||'',uploadedKey='';
   const f=d.get('cover');
   if(f instanceof File&&f.size){
          if(f.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(f.type))return error('รองรับ JPG, PNG, WebP ไม่เกิน 5 MB');
     const bytes=await f.arrayBuffer(); const b=new Uint8Array(bytes);
     const valid=f.type==='image/jpeg'?b[0]===255&&b[1]===216:f.type==='image/png'?b[0]===137&&b[1]===80&&b[2]===78&&b[3]===71:b[0]===82&&b[1]===73&&b[2]===70&&b[3]===70&&b[8]===87&&b[9]===69&&b[10]===66&&b[11]===80;
     if(!valid)return error('ไฟล์รูปภาพไม่ถูกต้อง');
     uploadedKey='properties/'+id+'/'+crypto.randomUUID();await files()!.put(uploadedKey,bytes,{httpMetadata:{contentType:f.type}});key=uploadedKey;
   }
   try{
     if(previous){await env.DB.prepare('UPDATE properties SET title=?,type=?,mode=?,district=?,price=?,beds=?,baths=?,area=?,description=?,photo=?,cover_key=?,status=?,owner_name=?,owner_contact=?,commission=?,paid=?,updated_at=? WHERE id=?').bind(title,type,mode,district,price,beds,baths,area,description,fallbackPhoto[type]??0,key,status,ownerName,ownerContact,commission,paid,now,id).run()}
     else{await env.DB.prepare('INSERT INTO properties (id,title,type,mode,district,price,beds,baths,area,description,photo,cover_key,status,owner_name,owner_contact,commission,paid,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,title,type,mode,district,price,beds,baths,area,description,fallbackPhoto[type]??0,key,status,ownerName,ownerContact,commission,paid,now,now).run()}
   }catch(e){if(uploadedKey&&files())await files()!.delete(uploadedKey).catch(()=>{});throw e}
   if(uploadedKey&&previous?.cover_key&&files())await files()!.delete(previous.cover_key).catch(()=>{});
   return json({ok:true,id},previous?200:201);
 }
 return error('ไม่พบเส้นทาง',404);
 }catch(e){console.error('Estate POST failed',e);return error('ไม่สามารถบันทึกข้อมูลได้ กรุณาลองใหม่',500)}
}
