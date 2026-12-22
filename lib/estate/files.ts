import {env} from 'cloudflare:workers';
// Photos, signatures and PDFs. Uses R2 when a bucket is bound; otherwise keeps files in D1 as base64
// chunks (a D1 row holds at most 2 MB), so the site runs on a Cloudflare account without R2.
const CHUNK=1_200_000; // multiple of 4, so every chunk decodes on its own
type StoredFile={body:BodyInit|null;httpMetadata?:{contentType?:string};arrayBuffer():Promise<ArrayBuffer>};
type FileStore={
 get(key:string):Promise<StoredFile|null>;
 put(key:string,data:ArrayBuffer|Uint8Array,options?:{httpMetadata?:{contentType?:string}}):Promise<unknown>;
 delete(key:string):Promise<unknown>;
};
const d1Files=(db:D1Database):FileStore=>({
 async get(key){
  const rows=(await db.prepare('SELECT content_type,data FROM estate_files WHERE key=? ORDER BY part').bind(key).all<{content_type:string;data:string}>()).results;
  if(!rows.length)return null;
  const bytes=new Uint8Array(Buffer.concat(rows.map(r=>Buffer.from(r.data,'base64'))));
  return {body:bytes,httpMetadata:{contentType:rows[0].content_type},arrayBuffer:async()=>bytes.buffer};
 },
 async put(key,data,options){
  const base64=Buffer.from(data instanceof Uint8Array?data:new Uint8Array(data)).toString('base64'),parts:string[]=[];
  for(let i=0;i<base64.length;i+=CHUNK)parts.push(base64.slice(i,i+CHUNK));
  // batch() is one transaction: a file is stored completely or not at all.
  await db.batch([db.prepare('DELETE FROM estate_files WHERE key=?').bind(key),...parts.map((part,i)=>db.prepare('INSERT INTO estate_files (key,part,content_type,data) VALUES (?,?,?,?)').bind(key,i,options?.httpMetadata?.contentType||'',part))]);
 },
 async delete(key){await db.prepare('DELETE FROM estate_files WHERE key=?').bind(key).run()},
});
export const files=():FileStore|undefined=>(env.BUCKET as unknown as FileStore|undefined)??(env.DB&&d1Files(env.DB));
