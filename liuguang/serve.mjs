// Optional standalone LAN / private-server transport. Run from any directory with Node 20+.
import http from 'node:http';
import {randomInt} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {networkInterfaces} from 'node:os';
import './rules.js';
import './room.js';
const rooms=new Map();
const mime={js:'application/javascript',css:'text/css',webp:'image/webp',html:'text/html',mp3:'audio/mpeg',m4a:'audio/mp4',aac:'audio/aac',wav:'audio/wav',ogg:'audio/ogg',opus:'audio/ogg',flac:'audio/flac',webm:'audio/webm',svg:'image/svg+xml'};
function handle({code,key,m}){
 if(typeof key!=='string'||!/^[a-f0-9]{32}$/.test(key)||!m)return {error:'缺少身份'};
 if(m.type==='create'){
  if(rooms.size>=300)return {error:'房间已满'};
  do{code=String(randomInt(100000,1000000))}while(rooms.has(code));
  rooms.set(code,globalThis.LG.makeRoom(code,key,m));
  m={type:'join'}
 }
 const room=rooms.get(code);
 if(!room)return {error:'房间不存在或已关闭'};
 return room.request(key,m)
}
export function server(){
 const timer=setInterval(()=>{for(const [code,room] of rooms){
  room.step();if(room.closed)rooms.delete(code)
 }},500);
 timer.unref();
 const app=http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Cache-Control','no-store');
  try{
   const path=new URL(req.url,'http://local').pathname;
   if(path==='/liuguang/api'){
    if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json')||
       (req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)){res.writeHead(403);res.end();return}
    const parts=[];let bytes=0;
    for await(const b of req){bytes+=b.length;if(bytes>4096){res.writeHead(413);res.end();return}parts.push(b)}
    const reply=handle(JSON.parse(Buffer.concat(parts).toString()));
    res.setHeader('Content-Type','application/json;charset=utf-8');res.end(JSON.stringify(reply));return
   }
   const file=path==='/'?'/index.html':path==='/liuguang/'?'/liuguang/index.html':path;
   // The playlist uses paths relative to the chess club's home page.
   const audio=/^\/(?:music\/)?[\p{L}\p{N}_. ()-]+\.(mp3|m4a|aac|wav|ogg|opus|flac|webm)$/iu.exec(decodeURIComponent(file));
   const match=audio||/^\/(?:(?:liuguang|assets)\/)?[a-zA-Z0-9._-]+\.(html|js|css|webp|mp3|svg)$/.exec(file);
   if(!match||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
   let data=await readFile(new URL('..'+file,import.meta.url));
   if(file==='/liuguang/index.html')data=data.toString().replace('<html lang=','<html data-rooms="local" lang=');
   res.setHeader('Content-Type',mime[match[1].toLowerCase()]);
   if(audio){
    res.setHeader('Accept-Ranges','bytes');
    const range=/^bytes=(\d*)-(\d*)$/.exec(req.headers.range||'');
    if(range&&req.method==='GET'&&(range[1]||range[2])){
     const total=data.length;
     const start=range[1]?Number(range[1]):Math.max(0,total-Number(range[2]));
     const end=range[1]&&range[2]?Math.min(total-1,Number(range[2])):total-1;
     if(start>end){res.writeHead(416,{'Content-Range':'bytes */'+total});res.end();return}
     res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+total);
     data=data.subarray(start,end+1)
    }
    res.setHeader('Content-Length',data.length)
   }
   res.end(data)
  }catch(e){res.writeHead(e.code==='ENOENT'?404:400);res.end()}
 });
 app.on('close',()=>clearInterval(timer));return app
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const port=Number(process.env.PORT||process.argv[2]||8080);
 server().listen(port,process.env.HOST||'0.0.0.0',()=>{
  for(const a of Object.values(networkInterfaces()).flat())if(a.family==='IPv4')console.log('流光联机  http://'+a.address+':'+port+'/liuguang/')
 })
}
