import {clearCookie,sameOrigin,signIn} from '../../../lib/estate/auth';
export const dynamic='force-dynamic';
const go=(location:string,cookie?:string)=>new Response(null,{status:303,headers:{Location:location,'Cache-Control':'no-store',...(cookie?{'Set-Cookie':cookie}:{})}});
export async function POST(req:Request){
 if(!sameOrigin(req))return new Response('Forbidden',{status:403});
 if(new URL(req.url).searchParams.get('action')==='logout')return go('/admin',clearCookie);
 try{
  const password=(await req.formData()).get('password');
  const result=await signIn(req,typeof password==='string'?password.slice(0,500):'');
  return 'cookie' in result?go('/admin.html',result.cookie):go('/admin?error='+result.error);
 }catch(e){console.error('sign-in failed',e);return go('/admin?error=server')}
}
