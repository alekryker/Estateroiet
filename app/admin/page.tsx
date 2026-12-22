import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { authConfigured, isAdminCookie } from "../../lib/estate/auth";
export const metadata={robots:{index:false,follow:false}};
export const dynamic = "force-dynamic";
const messages:Record<string,string>={invalid:"รหัสผ่านไม่ถูกต้อง",locked:"ลองผิดหลายครั้งเกินไป กรุณารอ 15 นาที",config:"ยังไม่ได้ตั้งค่ารหัสผ่านหลังบ้านบน Server",server:"เข้าสู่ระบบไม่สำเร็จ กรุณาลองใหม่"};
export default async function Admin({searchParams}:{searchParams:Promise<{error?:string}>}){
 if(await isAdminCookie((await headers()).get("cookie")))redirect("/admin.html");
 const {error}=await searchParams;
 const message=error&&Object.hasOwn(messages,error)?messages[error]:authConfigured()?"":messages.config;
 return <main style={{padding:"40px 24px",maxWidth:420,margin:"auto"}}><h1>ESTATEROIET — หลังบ้าน</h1><p>เข้าสู่ระบบสำหรับเจ้าของเว็บไซต์</p>{message&&<p role="alert" style={{color:"#a12622"}}>{message}</p>}<form method="post" action="/api/session" style={{display:"grid",gap:12}}><label htmlFor="password">รหัสผ่าน</label><input id="password" name="password" type="password" required autoComplete="current-password" style={{font:"inherit",padding:12,border:"1px solid #b9c4bf",borderRadius:10}}/><button type="submit" style={{font:"inherit",padding:12,border:0,borderRadius:10,background:"#17493b",color:"#fff"}}>เข้าสู่ระบบ</button></form></main>;
}
