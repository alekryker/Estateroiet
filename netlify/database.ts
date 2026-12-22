import {getConnectionString,getDatabase} from '@netlify/database';
// Runs the D1-style statements of the route handlers on Netlify's Postgres.
type Result={rows:Record<string,unknown>[];fields:{name:string;dataTypeID:number}[];rowCount:number|null};
type Client={query(sql:string,params?:unknown[]):Promise<Result>};
type Pool=Client&{connect():Promise<Client&{release(error?:boolean):void}>;on(event:'error',listener:(e:Error)=>void):unknown};
let current:{url:string;pool:Pool}|undefined;
function pool(){
 const url=getConnectionString();
 if(current?.url!==url){
  current={url,pool:getDatabase().pool as unknown as Pool};
  // Idle connections drop while a function is suspended; the pool replaces them.
  current.pool.on('error',e=>console.warn('idle database connection closed',e.message));
 }
 return current.pool;
}
const numbered=(sql:string)=>{let n=0;return /\?\d/.test(sql)?sql.replace(/\?(\d+)/g,'$$$1'):sql.replace(/\?/g,()=>'$'+ ++n)};
async function execute(client:Client,sql:string,params:unknown[]){
 const r=await client.query(numbered(sql),params);
 // Postgres returns bigint (timestamps here) as text.
 const big=r.fields.filter(f=>f.dataTypeID===20).map(f=>f.name);
 for(const row of r.rows)for(const k of big)if(row[k]!==null)row[k]=Number(row[k]);
 return {results:r.rows,meta:{changes:r.rowCount??0}};
}
const statement=(sql:string,params:unknown[]=[])=>({
 sql,params,
 bind:(...values:unknown[])=>statement(sql,values),
 all:()=>execute(pool(),sql,params),
 run:()=>execute(pool(),sql,params),
 first:async()=>(await execute(pool(),sql,params)).results[0]??null,
});
export const database={
 prepare:(sql:string)=>statement(sql),
 async batch(statements:ReturnType<typeof statement>[]){
  const client=await pool().connect();
  let failed=false;
  try{
   await client.query('BEGIN');
   const results=[];for(const s of statements)results.push(await execute(client,s.sql,s.params));
   await client.query('COMMIT');
   return results;
  }catch(e){failed=true;await client.query('ROLLBACK').catch(()=>{});throw e}
  finally{client.release(failed)}
 },
};
