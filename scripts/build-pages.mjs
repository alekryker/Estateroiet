// Builds the public website for GitHub Pages into dist-pages/.
// The SEO pages come from the same route handlers the Worker uses, run once against an
// in-memory database, so both hosts render identical HTML. Admin, signing and the API stay on the Worker.
//   SITE_URL         public address, e.g. https://alekryker.github.io/Estateroiet
//   ESTATE_API_BASE  origin of the deployed Worker; empty = no backend connected yet
//   ESTATE_LINE_URL  optional LINE link shown while no backend is connected
import {cp,mkdir,readdir,readFile,rm,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),out=join(root,'dist-pages');
const DEFAULT_SITE='https://alekryker.github.io/Estateroiet';
const site=(process.env.SITE_URL||DEFAULT_SITE).replace(/\/+$/,'');
const base=new URL(site).pathname.replace(/\/+$/,'');
const api=process.env.ESTATE_API_BASE?new URL(process.env.ESTATE_API_BASE).origin:'';
const lineUrl=process.env.ESTATE_LINE_URL||'';
if(api&&!api.startsWith('https://')&&!api.startsWith('http://localhost')&&!api.startsWith('http://127.0.0.1'))throw new Error('ESTATE_API_BASE must use https');
if(lineUrl&&!/^https:\/\/(lin\.ee|line\.me|page\.line\.me)\//.test(lineUrl))throw new Error('ESTATE_LINE_URL must be a lin.ee or line.me link');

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
export {GET as sitemap} from './app/sitemap.xml/route';`,resolveDir:root,loader:'ts'},
 bundle:true,format:'esm',platform:'node',outfile:join(work,'routes.mjs'),logLevel:'warning',
 plugins:[{name:'worker-env',setup(b){b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'worker-env'}));b.onLoad({filter:/.*/,namespace:'worker-env'},()=>({contents:'export const env=globalThis.__ESTATE_ENV__'}))}}],
});
const routes=await import(pathToFileURL(join(work,'routes.mjs')).href);

// 3. Static files. Admin and signing pages only work next to the API, so they are not copied.
await rm(out,{recursive:true,force:true});await mkdir(out,{recursive:true});
for(const f of ['app.js','rental-example.js','style.css','seo.css','favicon.svg','images'])await cp(join(root,'public',f),join(out,f),{recursive:true});
const example='examples/ESTATE-ROIET-Broker-Agreement-Example.pdf';
await cp(join(root,'public',example),join(out,example));
const put=async(path,text)=>{const f=join(out,path);await mkdir(dirname(f),{recursive:true});await writeFile(f,text)};
const localize=html=>html.replaceAll(DEFAULT_SITE,site)
 .replace(/(src=")\/api\//g,(_,a)=>a+api+'/api/')
 .replace(/(href=")\/admin"/g,(m,a)=>api?a+api+'/admin"':m)
 .replace(/((?:href|src)=")\/(?!\/)/g,(_,a)=>a+base+'/');
const emit=async(path,res,status=200)=>{if(res.status!==status)throw new Error(path+' rendered with status '+res.status);await put(path,localize(await res.text()))};
await put('index.html',localize(await readFile(join(root,'public/index.html'),'utf8')));
await put('config.js','window.ESTATE_CONFIG='+JSON.stringify({base,api,backend:Boolean(api),lineUrl})+';\n');

// 4. SEO pages. GitHub Pages serves browse/rent.html at /browse/rent, so URLs stay the same.
const req=new Request(site);
for(const slug of [...Object.keys(routes.browsePages),...Object.keys(routes.districtSlugs)])await emit('browse/'+slug+'.html',await routes.browse(req,{params:Promise.resolve({slug})}));
const published=await routes.properties();
for(const p of published)await emit('property/'+p.id+'.html',await routes.property(req,{params:Promise.resolve({id:p.id})}));
await emit('guide.html',await routes.guide());
await emit('sitemap.xml',await routes.sitemap());
const home='<a class="primary" href="/index.html">กลับหน้าแรก</a>';
await emit('404.html',routes.page({title:'ไม่พบหน้าที่ต้องการ',description:'กลับไปค้นหาทรัพย์ในร้อยเอ็ด',path:'/404',index:false,status:404,body:'<h1>ไม่พบหน้าที่ต้องการ</h1><p>ลิงก์อาจถูกย้าย หรือประกาศอาจถูกปิดแล้ว</p>'+home+
 // Listings published after the last build have no page of their own yet.
 '<script src="/config.js"></script><script>(()=>{const c=window.ESTATE_CONFIG,m=location.pathname.slice(c.base.length).match(/^\\/property\\/([a-zA-Z0-9_-]{1,80})$/);if(c.backend&&m)location.replace(c.base+"/index.html?property="+m[1])})()</script>'}),404);
await emit('admin.html',routes.page({title:'หลังบ้าน',description:'หลังบ้าน ESTATEROIET',path:'/admin',index:false,body:'<h1>หลังบ้านทำงานบน Server แยก</h1><p>'+(api?'เปิดหลังบ้านได้จากลิงก์ด้านล่าง':'ยังไม่ได้เชื่อมต่อ Server ของระบบหลังบ้าน')+'</p>'+(api?'<a class="primary" href="/admin">เข้าสู่หลังบ้าน</a>':home)}));
await put('robots.txt',['User-agent: *','Allow: /',...['/admin','/examples/'].map(p=>'Disallow: '+base+p),'','Sitemap: '+site+'/sitemap.xml',''].join('\n'));
await put('.nojekyll','');
console.log('Built '+site+' with '+published.length+' listings, backend: '+(api||'not connected'));
