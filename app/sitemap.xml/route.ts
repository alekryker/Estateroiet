import {properties,SITE,pathFor,dateISO,districtSlugs,esc} from '../../lib/estate/seo';
export const dynamic='force-dynamic';
export async function GET(){
 try{
 const list=await properties();const routes:{path:string,lastmod?:string}[]=[{path:'/index.html'},{path:'/browse/buy'},{path:'/browse/rent'},{path:'/browse/land'},{path:'/guide'},{path:'/privacy'}];
 for(const [slug,d] of Object.entries(districtSlugs)){const inDistrict=list.filter(p=>p.district===d);if(inDistrict.length)routes.push({path:'/browse/'+slug,lastmod:dateISO(Math.max(...inDistrict.map(p=>p.updated_at)))})}
 for(const p of list)routes.push({path:pathFor(p),lastmod:dateISO(p.updated_at)});
 const xml='<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+routes.map(r=>'<url><loc>'+esc(SITE+r.path)+'</loc>'+(r.lastmod?'<lastmod>'+esc(r.lastmod)+'</lastmod>':'')+'</url>').join('')+'</urlset>';
 return new Response(xml,{headers:{'Content-Type':'application/xml; charset=utf-8','Cache-Control':'no-store'}});
 }catch{return new Response('Sitemap temporarily unavailable',{status:503,headers:{'Cache-Control':'no-store'}})}
}
