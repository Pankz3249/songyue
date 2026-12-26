(function(){
'use strict';
const keys=['skillGomoku.v5.0','skillGo.capture.v1'];
const copy=obj=>JSON.parse(JSON.stringify(obj));
const enc=new TextEncoder();
function encode(a){
 let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));
 return btoa(s).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
}
const decode=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
const random=(n=16)=>crypto.getRandomValues(new Uint8Array(n));
const id=()=>encode(random());
const norm=s=>s.trim().normalize('NFKC').toLowerCase();
const valid=s=>/^[-_a-z0-9\u3400-\u9fff]{1,20}$/u.test(s);
const code=p=>p.name+'.'+p.key;
function parse(input){
 const [name,key,...rest]=input.trim().split('.');
 if(rest.length||!name||!valid(norm(name))||!key||!/^[a-zA-Z0-9_-]{22}$/.test(key)||encode(decode(key))!==key)throw Error('请粘贴完整同步码，包含昵称和后面的字符');
 return {name:norm(name),key};
}
function progress(d){
 const {v,slots,last,stats,meta}=d;
 return copy({v,slots,last,stats,meta});
}
function check(games){
 if(!games||typeof games!=='object'||Array.isArray(games))throw Error('存档无效');
 for(const [k,g] of Object.entries(games)){
  if(!keys.includes(k)||g?.v!==5||!g.stats||!g.meta||!g.slots||typeof g.slots!=='object'||!Array.isArray(g.meta.unlocked))throw Error('存档版本不兼容');
  for(const [m,slot] of Object.entries(g.slots)){
   const extra=k===keys[1]&&(slot?.g?.opening?slot.g.opening==='asymmetric':slot?.g?.steady===true)?10:0;
   if(!/^1?[0-8]$/.test(m)||!slot?.g||slot.g.net||Number(m)-extra!==slot.g.mode||slot.g.mode<0||slot.g.mode>8||!Array.isArray(slot.g.b)||!Array.isArray(slot.g.log))throw Error('棋局存档无效');
  }
 }
 return games;
}
const dirty=p=>keys.some(k=>p.stamps[k]!==p.base[k]);
function profile(name,games){
 const stamps={};for(const k of Object.keys(games))stamps[k]=id();
 return {name,key:id(),sha:'',updated:0,stamps,base:{},games:check(games),device:{}};
}
function edit(p,k,data){
 const g=progress(data);
 p.device[k]={sound:data.sound,room:data.room||null};
 if(!p.games[k]&&!Object.keys(g.slots).length&&!g.meta.total&&!g.stats.games)return;
 if(JSON.stringify(p.games[k])!==JSON.stringify(g)){
  p.games[k]=g;p.stamps[k]=id();
 }
}
function load(p,k){
 const g=p.games[k];
 if(!g)return null;
 return copy({...g,active:false,sound:true,...p.device[k]});
}
async function seal(p){
 const iv=random(12),key=await crypto.subtle.importKey('raw',decode(p.key),'AES-GCM',false,['encrypt']);
 const plain=enc.encode(JSON.stringify({v:1,stamps:p.stamps,games:check(p.games)}));
 const bytes=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(p.name)},key,plain);
 const out=new Uint8Array(12+bytes.byteLength);out.set(iv);out.set(new Uint8Array(bytes),12);
 if(out.length>720000)throw Error('云存档超过容量，请保留本地备份');
 return encode(out);
}
async function unpack(p,box){
 const bytes=decode(box),key=await crypto.subtle.importKey('raw',decode(p.key),'AES-GCM',false,['decrypt']);
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),additionalData:enc.encode(p.name)},key,bytes.slice(12));
 const o=JSON.parse(new TextDecoder().decode(plain));
 if(o.v!==1||!o.stamps)throw Error('版本不匹配');
 check(o.games);return o;
}
async function api(url,p,action){
 if(!url||!url.startsWith('https://')||!crypto.subtle)throw Error('需要 HTTPS 和云同步服务');
 const hash=await crypto.subtle.digest('SHA-256',enc.encode('songyue-sync:'+code(p)));
 const token=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
 const q={name:p.name,token,action};
 if(action!=='get'){q.box=await seal(p);if(p.sha)q.sha=p.sha}
 const control=new AbortController(),timer=setTimeout(()=>control.abort(),16000);
 let r,data;
 try{
  r=await fetch(url+'/v1',{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',cache:'no-store',signal:control.signal,
   headers:{'Content-Type':'application/json'},body:JSON.stringify(q)});
  data=await r.json();
 }catch{throw Error('连接失败，请检查网络及同步服务地址')}finally{clearTimeout(timer)}
 if(!r.ok)throw Object.assign(Error(data.error||'同步失败'),{status:r.status});
 if(!data.sha||!data.updated)throw Error('无效的云端响应');
 const result={sha:data.sha,updated:data.updated};
 if(action!=='get')return result;
 const {games,stamps}=await unpack(p,data.box);
 return {...result,name:p.name,key:p.key,device:{},games,stamps,base:{...stamps}};
}
// 对每种棋用独立版本号。合并不同棋种的修改，同一种棋的双向修改留给玩家选择。
function merge(p,remote,choice){
 const out=copy(remote);out.device=copy(p.device);
 const conflicts=[];
 for(const k of keys){
  if(p.stamps[k]===p.base[k]||p.stamps[k]===remote.stamps[k])continue;
  if(p.base[k]!==remote.stamps[k]){
   conflicts.push(k);
   if(choice!=='local')continue;
  }
  out.games[k]=copy(p.games[k]);out.stamps[k]=p.stamps[k];
 }
 return {out,conflicts};
}
window.SongCore={keys,copy,id,norm,valid,code,parse,progress,check,dirty,profile,edit,load,seal,unpack,api,merge};
})();
