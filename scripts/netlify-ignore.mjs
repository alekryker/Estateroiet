// Exit 0 = skip this Netlify build, 1 = build.
import {spawnSync} from 'node:child_process';
const {CONTEXT,CACHED_COMMIT_REF:from,COMMIT_REF:to}=process.env;
if(CONTEXT!=='production')process.exit(0);
// Netlify reports the same commit twice when there is no earlier build.
if(!from||!to||from===to)process.exit(1);
const paths=['netlify','netlify.toml','app/api','lib/estate','package.json','package-lock.json','scripts/build-netlify.mjs',
 'public/admin.html','public/admin.js','public/admin.css','public/estate-documents.js','public/rental-example.js','public/photo.js','public/sign.html','public/sign.js'];
process.exit(spawnSync('git',['diff','--quiet',from,to,'--',...paths]).status===0?0:1);
