import http from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {readFile, writeFile, mkdir, unlink} from 'node:fs/promises';
import {api} from './api.mjs';
await mkdir('.local/proofs', {recursive:true});
const sqlite = new DatabaseSync('.local/mainbareng.sqlite');
// Upgrade existing local databases without resetting their data.
if (!sqlite.prepare("SELECT name FROM sqlite_master WHERE name='owners'").get()) sqlite.exec(await readFile('migrations/0001_schema.sql','utf8'));
if (!sqlite.prepare('PRAGMA table_info(events)').all().some(column => column.name === 'registration_closes')) sqlite.exec(await readFile('migrations/0002_registration_deadline.sql','utf8'));
const DB = {prepare(sql) {return {bind(...args) {const s=sqlite.prepare(sql); return {first:async()=>s.get(...args)??null,all:async()=>({results:s.all(...args)}),run:async()=>({meta:s.run(...args)})};}};}};
const fileFor = key => '.local/proofs/' + Buffer.from(key).toString('hex');
const BUCKET = {
 async put(key, stream) {await writeFile(fileFor(key), Buffer.from(await new Response(stream).arrayBuffer()));},
 async get(key) {try {return {body:await readFile(fileFor(key))};}catch(e){if(e.code==='ENOENT')return null;throw e;}},
 async delete(keys) {for(const key of Array.isArray(keys)?keys:[keys]) {try{await unlink(fileFor(key));}catch(e){if(e.code!=='ENOENT')throw e;}}}
};
const port=Number(process.env.PORT||8787);
http.createServer(async(req,res)=>{try {
 const chunks=[];let size=0;for await(const chunk of req){size+=chunk.length;if(size>6*1024*1024){res.writeHead(413).end();return;}chunks.push(chunk);}
 const request=new Request('http://localhost:'+port+req.url,{method:req.method,headers:req.headers,body:chunks.length?Buffer.concat(chunks):undefined});
 const path=new URL(request.url).pathname;
 let response;
 if(path.startsWith('/api/'))response=await api(request,DB,BUCKET);
 else if(path==='/'||path==='/app.js')response=new Response(await readFile('public/'+(path==='/'?'index.html':'app.js')),{headers:{'Content-Type':path==='/'?'text/html; charset=utf-8':'text/javascript; charset=utf-8'}});
 else response=new Response('Not found',{status:404});
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
}catch(error){console.error(error);res.writeHead(500).end('Server error');}}).listen(port,'127.0.0.1',()=>console.log('Mainbareng http://localhost:'+port));
