// Fails when the GitHub Pages output has broken links, wrong addresses or files that must stay private.
import {readdir,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
const out='dist-pages',site=(process.env.SITE_URL||'https://alekryker.github.io/Estateroiet').replace(/\/+$/,''),base=new URL(site).pathname.replace(/\/+$/,'');
const files=(await readdir(out,{recursive:true,withFileTypes:true})).filter(f=>f.isFile()).map(f=>join(f.parentPath,f.name).slice(out.length+1));
const problems=[];
const exists=path=>{const p=decodeURIComponent(path.split(/[?#]/)[0]).slice(base.length).replace(/^\//,'')||'index.html';return existsSync(join(out,p))&&files.includes(p)||files.includes(p+'.html')};
for(const f of files){
 const demo=f.startsWith('demo/');
 if(/(^|\/)(admin\.js|sign\.|estate-documents|\.env|\.dev\.vars)|\.(ttf|otf|sqlite|pem|key)$/.test(demo?f.slice(5).replace(/^(admin\.js|sign\.(html|js)|estate-documents\.js)$/,''):f)||(f.endsWith('.pdf')&&!f.endsWith('-Example.pdf')))problems.push('private file: '+f);
 if(!/\.(html|js|css|xml|txt)$/.test(f))continue;
 const s=await readFile(join(out,f),'utf8');
 if(s.includes('chatgpt.site'))problems.push(f+': old host');
 if(!f.endsWith('.html'))continue;
 for(const [,url] of s.matchAll(/(?:href|src)="(\/[^"]*|[a-z][\w.-]*\.(?:js|css))"/g)){
  if(url.startsWith('/')&&!url.startsWith(base+'/'))problems.push(f+': outside base path '+url);
  else if(!exists(url.startsWith('/')?url:base+'/'+(demo?'demo/':'')+url))problems.push(f+': missing '+url);
 }
 for(const [,json] of s.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs))JSON.parse(json);
 if(demo){if(!s.includes('noindex')||!s.includes('demo-api.js'))problems.push(f+': demo page must be noindex and use the demo API');continue}
 const canonical=s.match(/rel="canonical" href="([^"]+)"/)?.[1];
 if(!canonical?.startsWith(site+'/'))problems.push(f+': canonical '+canonical);
}
for(const [,loc] of (await readFile(join(out,'sitemap.xml'),'utf8')).matchAll(/<loc>([^<]+)<\/loc>/g))if(!loc.startsWith(site+'/')||!exists(new URL(loc).pathname))problems.push('sitemap: '+loc);
if(problems.length){console.error(problems.join('\n'));process.exit(1)}
console.log('Checked '+files.length+' files');
