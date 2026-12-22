import {randomBytes} from 'node:crypto';
import {env} from './env';
import {database} from './database';
import adminHtml from '../public/admin.html';
import {authConfigured,isAdmin,signInMessages} from '../lib/estate/auth';
import * as estate from '../app/api/estate/route';
import * as documents from '../app/api/documents/route';
import * as session from '../app/api/session/route';

// Created once per database, so ADMIN_PASSWORD is the only secret the owner has to set.
async function loadSessionSecret(){
 if(env.SESSION_SECRET)return;
 await database.prepare("INSERT INTO estate_settings (key,value,updated_at) VALUES ('session_secret',?,?) ON CONFLICT(key) DO NOTHING").bind(randomBytes(32).toString('hex'),Date.now()).run();
 env.SESSION_SECRET=String((await database.prepare("SELECT value FROM estate_settings WHERE key='session_secret'").first())!.value);
}
const html=(body:string)=>new Response(body,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Frame-Options':'DENY','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'same-origin'}});
async function admin(req:Request){
 if(await isAdmin(req))return html(adminHtml);
 const code=new URL(req.url).searchParams.get('error')||'',message=Object.hasOwn(signInMessages,code)?signInMessages[code]:authConfigured()?'':signInMessages.config;
 return html('<!doctype html><html lang="th"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>เข้าสู่หลังบ้าน | ESTATEROIET</title><link rel="icon" href="/favicon.svg"><link href="https://fonts.googleapis.com/css2?family=Anuphan:wght@400;600&display=swap" rel="stylesheet"><style>body{margin:0;font:16px/1.6 Anuphan,system-ui,sans-serif;color:#172b25;background:#f5f7f5}main{max-width:380px;margin:12vh auto;padding:0 20px}h1{font-size:24px;margin:0}p{margin:4px 0 20px;color:#5d6c64}form{display:grid;gap:10px}input,button{font:inherit;padding:12px;border-radius:8px;border:1px solid #b9c4bf}button{background:#17493b;color:#fff;border:0;font-weight:600;cursor:pointer}[role=alert]{color:#a12622}</style></head><body><main><h1>ESTATEROIET</h1><p>เข้าสู่ระบบหลังบ้านสำหรับเจ้าของเว็บไซต์</p>'+(message?'<p role="alert">'+message+'</p>':'')+'<form method="post" action="/api/session"><label for="password">รหัสผ่าน</label><input id="password" name="password" type="password" required autocomplete="current-password"><button type="submit">เข้าสู่ระบบ</button></form></main></body></html>');
}
type Handler=(req:Request)=>Promise<Response>;
const routes:Record<string,Partial<Record<string,Handler>>>={
 '/api/estate':{GET:estate.GET,POST:estate.POST,OPTIONS:estate.OPTIONS},
 '/api/documents':{GET:documents.GET,POST:documents.POST},
 '/api/session':{POST:session.POST},
 '/admin':{GET:admin},
};
export default async function handler(original:Request,context:{ip?:string}){
 // Sign-in rate limiting reads this header; always replace whatever the client sent.
 const headers=new Headers(original.headers);headers.set('cf-connecting-ip',context.ip||'unknown');
 const req=new Request(original,{headers});
 const route=routes[new URL(req.url).pathname.replace(/\/$/,'')]?.[req.method];
 if(!route)return Response.json({error:'ไม่พบเส้นทาง'},{status:404});
 try{await loadSessionSecret();return await route(req)}
 catch(e){console.error('request failed',e);return Response.json({error:'ระบบขัดข้องชั่วคราว กรุณาลองใหม่'},{status:500})}
}
