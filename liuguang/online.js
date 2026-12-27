(function(L){
'use strict';
const $=id=>document.getElementById(id);
const letters=n=>Array.from(crypto.getRandomValues(new Uint8Array(n)),x=>x.toString(16).padStart(2,'0')).join('');
const local=document.documentElement.dataset.rooms==='local';
const saveKey='liuguang.room.60';
const peerID=code=>'lg-tower-60-'+code;
const nap=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function library(){
 if(window.Peer)return window.Peer;
 for(const url of ['https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js','https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.5/peerjs.min.js','https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js']){
  await new Promise(resolve=>{
   const t=document.createElement('script');t.src=url;
   t.onerror=t.onload=resolve;document.head.appendChild(t);setTimeout(resolve,6500)
  });
  if(window.Peer)return window.Peer
 }
 throw Error('联机组件未加载。检查网络，或使用随包的局域网服务。')
}
function timed(connect,ms=10500){
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('连接超时，请检查网络和房间号')),ms);
  connect(v=>{clearTimeout(timer);resolve(v)},e=>{clearTimeout(timer);reject(e)})
 })
}
function client(info){
 let room=null,node=null,wire=null,serial=0,active=true;
 const replies=new Map();
 async function open(){
  if(local)return;
  const Peer=await library();
  if(!active)throw Error('已取消');
  if(info.host)room=L.makeRoom(info.code,info.key,info);
  node=info.host?new Peer(peerID(info.code),{debug:0}):new Peer({debug:0});
  await timed((yes,no)=>{
   node.on('open',()=>yes());
   node.on('error',e=>no(Error(e.type==='unavailable-id'?'房间号占用，请重新创建':e.type==='peer-unavailable'?'未找到房间':'信令服务连接失败')));
   node.on('disconnected',()=>{if(active&&!node.destroyed)try{node.reconnect()}catch{}});
   node.on('connection',c=>{
    if(!room){c.close();return}
    let bound='';
    c.on('data',msg=>{
     if(!c.open||!msg||typeof msg.key!=='string'||!msg.m||typeof msg.m.type!=='string')return;
     if(bound&&bound!==msg.key)return;
     bound=msg.key;
     try{c.send({id:msg.id,data:room.request(bound,msg.m)})}catch{}
    })
   })
  });
  if(!room)await link()
 }
 async function link(){
  if(!active||node.destroyed)throw Error('已离开');
  const c=node.connect(peerID(info.code),{reliable:true,serialization:'json'});
  if(!c)throw Error('无法连接');
  wire=c;
  await timed((yes,no)=>{
   c.on('open',yes);
   c.on('data',r=>{if(replies.has(r?.id))replies.get(r.id)(r.data)});
   c.on('close',()=>no(Error('房主已断开连接')));
   c.on('error',()=>no(Error('连接房主失败')))
  })
 }
 async function call(m){
  if(!active)throw Error('已取消');
  if(local){
   const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),8000);
   try{
    const resp=await fetch('./api',{method:'POST',headers:{'Content-Type':'application/json'},signal:ctrl.signal,body:JSON.stringify({code:info.code,key:info.key,m})});
    if(!resp.ok)throw Error('联机服务暂时不可用');
    return await resp.json()
   }finally{clearTimeout(timeout)}
  }
  if(room)return room.request(info.key,m);
  if(!wire?.open)await link();
  const id=++serial;
  try{return await timed(yes=>{replies.set(id,yes);wire.send({id,key:info.key,m})},4200)}
  finally{replies.delete(id)}
 }
 return {open,call,close(){active=false;wire?.close();node?.destroy()}}
}
L.network=function(ui){
 const dialog=$('net'),note=$('netNote');
 let conn=null,info=null,state=null,epoch=0,waiting=false,polling=false,attached=false,pendingSource=null;
 const status=txt=>{note.textContent=txt};
 function view(id){
  for(const el of dialog.querySelectorAll('[data-net]'))el.hidden=el.dataset.net!==id;
  if(!dialog.open)dialog.showModal()
 }
 function remembered(){
  try{return JSON.parse(sessionStorage.getItem(saveKey))}catch{return null}
 }
 function cache(data){
  try{if(data)sessionStorage.setItem(saveKey,JSON.stringify(data));else sessionStorage.removeItem(saveKey)}catch{}
 }
 function form(){
  if(conn){controls();return}
  const conf=ui.config();
  $('netRoute').textContent=(local?'同服房间':'互联网直连')+'  ·  '+conf.n+' 人局  ·  '+(conf.simple?'基础':'追光');
  $('netResume').hidden=!remembered();
  $('netCode').value=new URLSearchParams(location.hash.slice(1)).get('join')||'';
  status('人数和玩法沿用大厅设置，空位由随机 AI 补齐。');view('form')
 }
 function controls(){
  if(!state)return;
  $('netNumber').textContent=state.code;
  $('netSeats').replaceChildren();
  for(let j=0;j<state.config.n;j++){
   const p=state.roster[j],row=document.createElement('div');
   row.textContent=(j+1)+'  '+(p?(j===state.seat?'你 · ':'')+p.name+(j===0?'  房主':'')+(!p.live?'  ·  托管':''):'随机 AI');
   $('netSeats').appendChild(row)
  }
  const play=state.game&&state.game.phase!=='end';
  $('netBack').hidden=!state.game;
  $('netStart').hidden=state.seat!==0||!!play;
  $('netStart').disabled=state.roster.filter(p=>p.live).length<2;
  $('netStart').textContent=state.game?'再来一局':'开始发牌';
  $('netLeave').textContent=state.seat===0?'解散房间':'离开房间';
  $('netPlayers').textContent=state.config.n+' 人局 · '+(state.config.simple?'基础玩法':'追光玩法');
  status(play?'联机牌局不会暂停。断线约 22 秒后由电脑代打。':state.seat?'等待房主发牌':'至少两人在线即可发牌，其余席位交给 AI。');
  view('seats')
 }
 function accept(v){
  if(v.error)throw Error(v.error);
  if(v.unchanged||v.left||state&&v.revision<=state.revision)return;
  const prev=state;
  state=v;
  if(!v.game){controls();return}
  const first=!prev?.game||prev.round!==v.round;
  if(first){dialog.close();attached=true}
  if(first||v.seq!==prev.seq){
   const animate=!first&&prev.seq+1===v.seq&&!document.hidden;
   ui.receive(v,animate?pendingSource:null,animate,first);
   pendingSource=null
  }else ui.roster(v);
  if(dialog.open)controls()
 }
 async function poll(ticket){
  while(ticket===epoch&&conn){
   await nap(document.hidden?2300:390);
   if(ticket!==epoch||!conn)return;
   if(waiting||polling)continue;
   polling=true;
   try{
    const result=await conn.call({type:'poll',revision:state?.revision});
    if(ticket!==epoch)return;
    if(result.error){reset(true);ui.toast(result.error);return}
    accept(result);ui.link(true)
   }catch{
    if(ticket!==epoch)return;
    ui.link(false);
    if(dialog.open)status('正在重连，可退出后重试。')
   }finally{if(ticket===epoch)polling=false}
  }
 }
 function reset(forget){
  ++epoch;conn?.close();conn=null;state=null;waiting=false;polling=false;pendingSource=null;
  if(forget)cache(null);
  if(dialog.open)dialog.close();
  if(attached)ui.home();
  attached=false;ui.link(true)
 }
 async function connect(host,saved){
  if(conn)return;
  const code=$('netCode').value.trim();
  if(!host&&!saved&&!/^\d{6}$/.test(code)){status('请输入 6 位房间号');return}
  const conf=ui.config();
  info=saved||{name:$('netName').value.trim()||('牌友'+(1+Math.floor(Math.random()*99))),host,code:host?String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000):code,
   n:conf.n,simple:conf.simple,key:letters(16)};
  const ticket=++epoch;
  const c=conn=client(info);
  status('正在连接…');view('connecting');
  try{
   await c.open();
   if(ticket!==epoch)return;
   const v=await c.call({type:local&&host&&!saved?'create':'join',name:info.name,n:info.n,simple:info.simple});
   if(ticket!==epoch)return;
   accept(v);info.code=v.code;
   cache(!local&&info.host?null:info);
   poll(ticket)
  }catch(e){
   if(ticket!==epoch)return;
   reset(false);form();status(e.message)
  }
 }
 async function command(m,source){
  if(!conn||!state||waiting)return;
  const ticket=epoch;waiting=true;pendingSource=source;
  try{
   const r=await conn.call({...m,seq:state.seq,round:state.round});
   if(epoch===ticket)accept(r)
  }catch(e){
   if(ticket===epoch){
    pendingSource=null;
    if(dialog.open)status(e.message);else ui.toast(e.message)
   }
  }finally{if(epoch===ticket)waiting=false}
 }
 $('netNew').onclick=()=>connect(true);
 $('netJoin').onclick=()=>connect(false);
 $('netResume').onclick=()=>{const r=remembered();if(r)connect(r.host,r)};
 $('netStart').onclick=()=>command({type:'start'});
 $('netBack').onclick=()=>dialog.close();
 $('netCopy').onclick=async()=>{
  const url=location.protocol==='file:'?state.code:location.href.split('#')[0]+'#join='+state.code;
  try{await navigator.clipboard.writeText(url);status('邀请已复制')}catch{status('请把房间号 '+state.code+' 发给好友')}
 };
 $('netCancel').onclick=$('netStop').onclick=()=>reset(false);
 $('netLeave').onclick=async()=>{
  if(!confirm(state.seat===0?'解散后所有人将离开，确认解散？':'离开后本局将由电脑接手，确认离开？'))return;
  const c=conn;await Promise.race([c.call({type:'leave'}).catch(()=>{}),nap(800)]);
  if(c===conn)reset(true)
 };
 dialog.oncancel=e=>{e.preventDefault();if(attached)dialog.close();else if(!state)reset(false)};
 return {form,controls,active:()=>!!state?.game,busy:()=>waiting,move:(cmd,source)=>command({type:'move',cmd},source)}
};
})(globalThis.LG);
