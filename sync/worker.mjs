// Cloudflare Worker, ES module. Never put a repository token in the published site.
// Required bindings: SITE_ORIGIN (no path), SAVE_REPO (owner/name), GH_TOKEN (Secret).
const hex=bytes=>Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,'0')).join('');
const digest=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
function equal(a,b){
 if(typeof a!=='string'||a.length!==b.length)return false;
 let d=0;
 for(let i=0;i<b.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);
 return d===0;
}
export default {
 async fetch(request,env){
  const origin=request.headers.get('Origin');
  if(!origin||origin==='null'||origin!==env.SITE_ORIGIN)return new Response(null,{status:403});
  const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type','Cache-Control':'no-store','Content-Type':'application/json','Vary':'Origin'};
  const result=(status,body)=>new Response(body?JSON.stringify(body):null,{status,headers});
  if(request.method==='OPTIONS')return result(204);
  try{
   if(request.method!=='POST'||new URL(request.url).pathname!=='/v1')fail(404,'接口地址有误');
   if(!env.GH_TOKEN||!/^[-.\w]+\/[-.\w]+$/.test(env.SAVE_REPO||''))fail(503,'请站长完成私有存档库配置');
   if(!request.headers.get('content-type')?.startsWith('application/json'))fail(400,'格式有误');
   if(+request.headers.get('content-length')>980000)fail(413,'存档过大');
   const raw=await request.text();
   if(raw.length>980000)fail(413,'存档过大');
   const q=JSON.parse(raw),{name,token,action,box,sha}=q;
   if(!['get','create','put'].includes(action)||typeof name!=='string'||!/^[-_a-z0-9\u3400-\u9fff]{1,20}$/u.test(name)||typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))fail(400,'请检查昵称或同步码');
   if(action!=='get'&&(typeof box!=='string'||box.length<40||box.length>960000||!/^[a-zA-Z0-9_=-]+$/.test(box)))fail(400,'存档格式有误或过大');
   if(env.LIMITER&&!(await env.LIMITER.limit({key:request.headers.get('CF-Connecting-IP')||'unknown'})).success)fail(429,'同步过于频繁，稍后再试');
   const root='https://api.github.com/repos/'+env.SAVE_REPO;
   const path='/contents/saves/'+await digest('songyue-v1:'+name)+'.json';
   const owner=await digest('owner-v1:'+token);
   async function github(route,method='GET',payload){
    const r=await fetch(root+route,{method,redirect:'error',headers:{
     Authorization:'Bearer '+env.GH_TOKEN,'User-Agent':'Songyue-Saves','Accept':'application/vnd.github+json',
     'Content-Type':'application/json','Cache-Control':'no-cache'
    },body:payload?JSON.stringify(payload):undefined});
    if(r.status===404&&route&&method==='GET')return null;
    if(r.status===409||r.status===422)fail(409,'云端版本已变化，请重新同步');
    if(r.status===429||r.headers.get('x-ratelimit-remaining')==='0')fail(429,'仓库请求频繁，请稍后再试');
    if(!r.ok)fail(502,'存档库访问失败，请检查仓库权限、分支及配额');
    return r.json();
   }
   const repo=await github('');
   if(repo.private!==true||repo.full_name?.toLowerCase()!==env.SAVE_REPO.toLowerCase())fail(503,'只允许写入指定私有仓库');
   const f=await github(path);
   if(f){
    if(action==='create')fail(409,'该昵称已有存档，请粘贴原设备的同步码');
    if(f.encoding!=='base64'||!f.content)fail(502,'云端文件异常，已停止写入');
    const rec=JSON.parse(atob(f.content));
    if(rec.v!==1||!equal(rec.owner,owner))fail(403,'同步码不匹配，请在原设备查看');
    if(action==='get')return result(200,{sha:f.sha,updated:rec.updated,box:rec.box});
    if(sha!==f.sha)fail(409,'另一台设备有新进度');
   }else if(action!=='create')fail(404,'未找到存档，请核对昵称和站点');
   const updated=Date.now(),content=btoa(JSON.stringify({v:1,owner,updated,box}));
   const saved=await github(path,'PUT',{message:'Update encrypted game save',content,...(f?{sha:f.sha}:{})});
   return result(200,{sha:saved.content.sha,updated});
  }catch(err){return err.status?result(err.status,{error:err.message}):result(502,{error:'服务暂时不可用，进度仍留在本机'})}
 }
};
