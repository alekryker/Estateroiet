import {env} from 'cloudflare:workers';
// Owner sign-in for the admin area. Identity comes only from a cookie signed by this
// server; request headers supplied by the client are never trusted.
const COOKIE='__Host-estate_admin';
const SESSION_MS=12*60*60*1000;
const WINDOW_MS=15*60*1000;
const MAX_ATTEMPTS=8;
const text=(s:string)=>new TextEncoder().encode(s);
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b)).map(x=>x.toString(16).padStart(2,'0')).join('');
export const authConfigured=()=>Boolean(env.DB&&env.ADMIN_PASSWORD&&env.ADMIN_PASSWORD.length>=16&&env.SESSION_SECRET&&env.SESSION_SECRET.length>=32);
async function hmac(message:string){
 const key=await crypto.subtle.importKey('raw',text(env.SESSION_SECRET!),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return hex(await crypto.subtle.sign('HMAC',key,text(message)));
}
// Both inputs are fixed-length HMACs, so comparing every character leaks nothing useful.
const same=(a:string,b:string)=>{if(a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
// Including the password means that changing it signs out every existing session.
const signature=(expires:string)=>hmac('session:'+expires+':'+env.ADMIN_PASSWORD);
export async function isAdminCookie(cookieHeader:string|null){
 if(!authConfigured())return false;
 const value=(cookieHeader||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';
 const [expires,sig,extra]=value.split('.');
 if(extra!==undefined||!/^\d{13}$/.test(expires||'')||!sig||Number(expires)<Date.now())return false;
 return same(sig,await signature(expires));
}
export const isAdmin=(r:Request)=>isAdminCookie(r.headers.get('cookie'));
export const sameOrigin=(r:Request)=>{const o=r.headers.get('origin');return r.headers.get('sec-fetch-site')!=='cross-site'&&(!o||o===new URL(r.url).origin)};
export async function signIn(req:Request,password:string):Promise<{cookie:string}|{error:'config'|'locked'|'invalid'}>{
 if(!authConfigured())return {error:'config'};
 const now=Date.now(),ip=await hmac('ip:'+(req.headers.get('cf-connecting-ip')||'unknown'));
 const row=await env.DB!.prepare('INSERT INTO estate_login_attempts (id,attempts,window_start) VALUES (?1,1,?2) ON CONFLICT(id) DO UPDATE SET attempts=CASE WHEN estate_login_attempts.window_start<?3 THEN 1 ELSE estate_login_attempts.attempts+1 END,window_start=CASE WHEN estate_login_attempts.window_start<?3 THEN ?2 ELSE estate_login_attempts.window_start END RETURNING attempts').bind(ip,now,now-WINDOW_MS).first<{attempts:number}>();
 if(!row||row.attempts>MAX_ATTEMPTS)return {error:'locked'};
 if(!same(await hmac('pw:'+password),await hmac('pw:'+env.ADMIN_PASSWORD)))return {error:'invalid'};
 await env.DB!.prepare('DELETE FROM estate_login_attempts WHERE id=? OR window_start<?').bind(ip,now-WINDOW_MS).run();
 const expires=String(now+SESSION_MS);
 return {cookie:COOKIE+'='+expires+'.'+await signature(expires)+'; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age='+SESSION_MS/1000};
}
export const clearCookie=COOKIE+'=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0';
export const signInMessages:Record<string,string>={invalid:"รหัสผ่านไม่ถูกต้อง",locked:"ลองผิดหลายครั้งเกินไป กรุณารอ 15 นาที",config:"ยังไม่ได้ตั้งค่ารหัสผ่านหลังบ้านบน Server",server:"เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่"};
