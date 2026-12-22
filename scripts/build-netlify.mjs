// Builds the backend for Netlify: static back office files in dist-netlify/site and the API in dist-netlify/api.mjs.
import {cp,mkdir,rm,writeFile} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),out=join(root,'dist-netlify'),site=join(out,'site');
await rm(out,{recursive:true,force:true});await mkdir(site,{recursive:true});
// admin.html is served by the API after sign-in, so it is not copied here.
for(const f of ['admin.js','admin.css','estate-documents.js','rental-example.js','photo.js','sign.js','favicon.svg','images'])await cp(join(root,'public',f),join(site,f),{recursive:true});
// A folder index gives /sign without depending on Netlify's "pretty URLs" setting.
await mkdir(join(site,'sign'));await cp(join(root,'public/sign.html'),join(site,'sign/index.html'));
for(const f of ['Broker-Agreement','House-Lease','Commission-Receipt'])await cp(join(root,'public/examples/ESTATE-ROIET-'+f+'-Example.pdf'),join(site,'examples/ESTATE-ROIET-'+f+'-Example.pdf'));
await writeFile(join(site,'robots.txt'),'User-agent: *\nDisallow: /\n');
await build({entryPoints:[join(root,'netlify/server.ts')],bundle:true,format:'esm',platform:'node',target:'node22',outfile:join(out,'api.mjs'),logLevel:'warning',
 external:['@netlify/database'],loader:{'.html':'text'},alias:{'cloudflare:workers':join(root,'netlify/env.ts')}});
