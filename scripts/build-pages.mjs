// Builds the public website for GitHub Pages into dist-pages/.
// The SEO pages come from the same route handlers the backend uses, run once against an
// in-memory database, so listing pages need no server. Admin, signing and the API run on Netlify.
//   SITE_URL         public address, e.g. https://alekryker.github.io/Estateroiet
//   ESTATE_API_BASE  origin of the backend; defaults to netlify/site.json, empty = none connected yet
import {cp,mkdir,readdir,readFile,rm,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),out=join(root,'dist-pages');
const DEFAULT_SITE='https://alekryker.github.io/Estateroiet';
const site=(process.env.SITE_URL||DEFAULT_SITE).replace(/\/+$/,'');
const base=new URL(site).pathname.replace(/\/+$/,'');
const backend=process.env.ESTATE_API_BASE??JSON.parse(await readFile(join(root,'netlify/site.json'),'utf8')).api;
const api=backend?new URL(backend).origin:'';
if(api&&!api.startsWith('https://')&&!api.startsWith('http://localhost')&&!api.startsWith('http://127.0.0.1'))throw new Error('ESTATE_API_BASE must use https');

// 1. Published listings. A failure stops the build, which leaves the current site online.
let listings=[];
if(api){
 const r=await fetch(api+'/api/estate?action=list');
 if(!r.ok)throw new Error('Listing API answered '+r.status);
 listings=(await r.json()).properties;
}
const sqlite=new DatabaseSync(':memory:');
for(const f of (await readdir(join(root,'drizzle'))).filter(f=>f.endsWith('.sql')).sort())sqlite.exec(await readFile(join(root,'drizzle',f),'utf8'));
const insert=sqlite.prepare("INSERT INTO properties (id,title,type,mode,district,price,beds,baths,area,description,photo,cover_key,status,owner_name,owner_contact,commission,paid,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,'published','','',0,0,?,?)");
for(const p of listings)insert.run(p.id,p.title,p.type,p.mode,p.district,p.price,p.beds,p.baths,p.area||'',p.desc||'',p.photo??0,p.cover?'remote':'',p.createdAt,p.updatedAt||p.createdAt);
const statement=(sql,params=[])=>({bind:(...v)=>statement(sql,v),all:async()=>({results:sqlite.prepare(sql).all(...params)}),first:async()=>sqlite.prepare(sql).get(...params)??null});

// 2. Load the route handlers outside the Worker runtime.
const work=join(root,'node_modules/.cache/estate-pages');
await rm(work,{recursive:true,force:true});await mkdir(work,{recursive:true});
globalThis.__ESTATE_ENV__={DB:{prepare:statement},SITE_URL:site,API_ORIGIN:api||site};
await build({
 stdin:{contents:`export {page,properties,pathFor,browsePages,districtSlugs} from './lib/estate/seo';
export {GET as browse} from './app/browse/[slug]/route';
export {GET as property} from './app/property/[id]/route';
export {GET as guide} from './app/guide/route';
export {GET as privacy} from './app/privacy/route';
export {GET as sitemap} from './app/sitemap.xml/route';`,resolveDir:root,loader:'ts'},
 bundle:true,format:'esm',platform:'node',outfile:join(work,'routes.mjs'),logLevel:'warning',
 plugins:[{name:'worker-env',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'worker-env'}));b.onLoad({filter:/.*/,namespace:'worker-env'},()=>({contents:'export const env=globalThis.__ESTATE_ENV__'}))}}],
});
const routes=await import(pathToFileURL(join(work,'routes.mjs')).href);

// 3. Static files. The real admin and signing pages only work next to the API; section 5 builds a demo of them.
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const f of ['app.js','contact.js','photo.js','rental-example.js','style.css','seo.css','favicon.svg','images'])await cp(join(root,'public',f),join(out,f),{recursive:true});
for(const f of ['Broker-Agreement','House-Lease','Commission-Receipt'])await cp(join(root,'public/examples/ESTATE-ROIET-'+f+'-Example.pdf'),join(out,'examples/ESTATE-ROIET-'+f+'-Example.pdf'));
const put=async(path,text)=>{const f=join(out,path);await mkdir(dirname(f),{recursive:true});await writeFile(f,text)};
const localize=html=>html.replaceAll(DEFAULT_SITE,site)
 .replace(/(src=")\/api\//g,(_,a)=>a+api+'/api/')
 .replace(/(href=")\/admin"/g,(m,a)=>api?a+api+'/admin"':m)
 .replace(/((?:href|src)=")\/(?!\/)/g,(_,a)=>a+base+'/');
const emit=async(path,res,status=200)=>{if(res.status!==status)throw new Error(path+' rendered with status '+res.status);await put(path,localize(await res.text()))};
await put('index.html',localize(await readFile(join(root,'public/index.html'),'utf8')));
await put('config.js','window.ESTATE_CONFIG='+JSON.stringify({base,api,backend:Boolean(api)})+';\n');

// 4. SEO pages. GitHub Pages serves browse/rent.html at /browse/rent, so URLs stay the same.
const req=new Request(site);
for(const slug of [...Object.keys(routes.browsePages),...Object.keys(routes.districtSlugs)])await emit('browse/'+slug+'.html',await routes.browse(req,{params:Promise.resolve({slug})}));
const published=await routes.properties();
for(const p of published)await emit('property/'+p.id+'.html',await routes.property(req,{params:Promise.resolve({id:p.id})}));
await emit('guide.html',await routes.guide());
await emit('privacy.html',await routes.privacy());
await emit('sitemap.xml',await routes.sitemap());
const home='<a class="primary" href="/index.html">กลับหน้าแรก</a>';
await emit('404.html',routes.page({title:'ไม่พบหน้าที่ต้องการ',description:'กลับไปค้นหาทรัพย์ในร้อยเอ็ด',path:'/404',index:false,status:404,body:'<h1>ไม่พบหน้าที่ต้องการ</h1><p>ลิงก์อาจถูกย้าย หรือประกาศอาจถูกปิดแล้ว</p>'+home+
 // Listings published after the last build have no page of their own yet.
 '<script src="/config.js"></script><script>(()=>{const c=window.ESTATE_CONFIG,m=location.pathname.slice(c.base.length).match(/^\\/property\\/([a-zA-Z0-9_-]{1,80})$/);if(c.backend&&m)location.replace(c.base+"/index.html?property="+m[1])})()</script>'}),404);
await emit('admin.html',routes.page({title:'หลังบ้าน',description:'หลังบ้าน ESTATEROIET',path:'/admin',index:false,body:'<h1>หลังบ้านทำงานบน Server แยก</h1><p>'+(api?'เปิดหลังบ้านได้จากลิงก์ด้านล่าง':'ยังไม่ได้เชื่อมต่อ Server ของระบบหลังบ้าน')+'</p>'+(api?'<a class="primary" href="/admin">เข้าสู่หลังบ้าน</a> ':'')+'<a class="'+(api?'secondary':'primary')+'" href="/demo/index.html">เปิดหลังบ้านโหมดทดลอง</a><p class="seo-note">โหมดทดลองใช้ข้อมูลสมมติที่เก็บในเบราว์เซอร์ของคุณเท่านั้น</p>'}));
await put('robots.txt',['User-agent: *','Allow: /',...['/admin','/examples/'].map(p=>'Disallow: '+base+p),'','Sitemap: '+site+'/sitemap.xml',''].join('\n'));
await put('.nojekyll','');

// 5. Demo back office: the real screens with demo/demo-api.js answering from localStorage.
const adapt=async(file,pairs)=>{let s=await readFile(join(root,'public',file),'utf8');for(const [from,to] of pairs){if(!s.includes(from))throw new Error('Demo build: '+file+' no longer contains '+from);s=s.replaceAll(from,to)}return s};
const notice='<div style="background:#fff3d8;color:#6d4512;border-radius:8px;padding:10px 14px;margin:0 0 16px;font-size:14px"><strong>โหมดทดลอง</strong> ข้อมูลสมมติ เก็บในเบราว์เซอร์นี้เท่านั้น ไม่ขึ้นหน้าเว็บจริง และอย่ากรอกข้อมูลลูกค้าจริง</div>';
await cp(join(root,'demo/demo-api.js'),join(out,'demo/demo-api.js'));
await cp(join(root,'public/admin.css'),join(out,'demo/admin.css'));
await cp(join(root,'public/sign.js'),join(out,'demo/sign.js'));
await put('demo/index.html',await adapt('admin.html',[
 ['href="/admin.css"','href="admin.css"'],['href="/"','href="'+base+'/index.html"'],['<main>','<main>'+notice.replace('</div>',' <button type="button" id="demoReset" style="text-decoration:underline;padding:4px 0">เริ่มข้อมูลใหม่</button></div>')],
 ['<form method="post" action="/api/session?action=logout"><button class="outline" type="submit">ออกจากระบบ</button></form>',''],
 ['<script src="/estate-documents.js">','<script src="demo-api.js"></script><script src="estate-documents.js">'],['src="/rental-example.js"','src="'+base+'/rental-example.js"'],['src="/photo.js"','src="'+base+'/photo.js"'],['src="/admin.js"','src="admin.js"']]));
await put('demo/admin.js',await adapt('admin.js',[["'/images/property-'","'"+base+"/images/property-'"],['const photo=p=>','const photo=p=>p.cover_data?p.cover_data:'],['<form method="post" action="/api/session?action=logout"><button class="outline" type="submit">ออกจากระบบ</button></form>',''],[' เชื่อมต่อฐานข้อมูลแล้ว',' โหมดทดลอง ไม่ได้เชื่อมต่อฐานข้อมูลจริง']]));
await put('demo/estate-documents.js',await adapt('estate-documents.js',[["'/examples/","'"+base+"/examples/"],["location.origin+'/sign#'","new URL('sign.html',location.href).href+'#'"]]));
await put('demo/sign.html',await adapt('sign.html',[['<body>','<body>'+notice],['<script src="/sign.js">','<script src="demo-api.js"></script><script src="sign.js">']]));
await build({entryPoints:[join(root,'lib/estate/pdf.ts')],bundle:true,minify:true,format:'esm',platform:'browser',outfile:join(out,'demo/pdf.js'),logLevel:'warning',
 plugins:[{name:'no-worker-env',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'worker-env'}));b.onLoad({filter:/.*/,namespace:'worker-env'},()=>({contents:'export const env={}'}))}}]});
console.log('Built '+site+' with '+published.length+' listings, backend: '+(api||'not connected'));
