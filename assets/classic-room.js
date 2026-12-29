// 房主验证动作，加入者只提交意图。版本号让同一手的迟到消息无法覆盖新局面。
(function(root){
'use strict';
const R=root.ClassicGo, prefix='songyue-we14-';
root.createClassicRoom=function({getPeer,freshCode,goodToken,goodCode,change,notice,fail}){
 let current=null;
 function close(){
  const t=current;current=null;
  if(!t)return;
  clearTimeout(t.timeout);clearInterval(t.beat);
  try{t.conn?.close()}catch{}
  try{t.peer?.destroy()}catch{}
 }
 function error(t,msg){
  if(t!==current)return;
  close();fail(msg);
 }
 function send(t,m){
  if(t!==current)return false;
  try{
   if(!t.conn?.open)throw Error();
   t.conn.send(m);return true;
  }catch{error(t,'连接中断，请双方用原房间码重连。');return false}
 }
 function update(t,info){
  t.live=true;t.waiting=false;
  clearTimeout(t.timeout);
  change(t.g,{host:t.host,code:t.code,round:t.round,token:t.token},t.ask,info);
 }
 function sync(t,info=''){
  t.rev++;
  const ok=send(t,{type:'state',rev:t.rev,game:R.pack(t.g),round:t.round,ask:t.ask,info});
  if(ok)update(t,info);
 }
 const black=t=>t.round%2?1:2;
 const seat=t=>t.host?black(t):3-black(t);
 function act(t,a,p){
  if(!a||typeof a.type!=='string')return false;
  const g=t.g;
  if(t.ask){
   const ask=t.ask;
   if(a.type!=='decline'&&(a.type!=='accept'||ask.p===p))return false;
   if(a.type==='accept'){
    if(ask.type==='undo'){if(!R.undo(g,ask.p))return false}
    else{t.g=R.create(g.n);t.round++}
   }
   t.ask=null;sync(t,a.type==='decline'?'申请已取消':ask.type==='undo'?'已悔棋':'双方换色，开始新局');
   return true;
  }
  if(a.type==='undo'||a.type==='again'){
   if(a.type==='undo'?(g.phase!=='play'||!g.log.some(m=>m.p===p)):g.phase!=='end')return false;
   t.ask={p,type:a.type};
  }else if(!R.apply(g,a,p))return false;
  sync(t);return true;
 }
 function receive(t,m){
  if(!m||!t.conn?.open)return;
  t.last=Date.now();
  if(m.type==='ping')return;
  if(t.host){
   if(!t.live){
    if(m.type!=='hello'||!goodToken(m.token)||t.token&&m.token!==t.token){
     t.conn.close();return;
    }
    t.token=m.token;sync(t);return;
   }
   if(m.type!=='input')return;
   if(m.rev!==t.rev||!act(t,m.action,3-seat(t)))sync(t,'棋局已更新，请重新选择');
  }else{
   if(m.type!=='state'||!Number.isSafeInteger(m.rev)||m.rev<=t.rev)return;
   const v=m.game,a=m.ask;
   if(!Number.isSafeInteger(m.round)||m.round<1||v?.moves?.length>20000||
    a&&(!['undo','again'].includes(a.type)||![1,2].includes(a.p)))return error(t,'对方的棋局信息有误');
   const g=R.unpack(v);
   if(!g)return error(t,'房间棋谱无效，请确认使用相同版本。');
   t.rev=m.rev;t.round=m.round;t.g=g;t.ask=a;
   update(t,typeof m.info==='string'?m.info.slice(0,32):'');
  }
 }
 function attach(t,c){
  if(t!==current||t.conn){c.close();return}
  t.conn=c;
  const ended=()=>{
   if(t!==current||c!==t.conn)return;
   if(t.host&&!t.live){t.conn=null;return}
   error(t,'好友连接已断开，双方可从原房间重连。');
  };
  c.on('close',ended);c.on('error',ended);
  c.on('open',()=>{
   if(t!==current||c!==t.conn)return;
   t.last=Date.now();
   if(!t.host)send(t,{type:'hello',token:t.token});
  });
  c.on('data',m=>{if(t===current&&c===t.conn)receive(t,m)});
 }
 async function start({host,code,n,round=1,token,game}){
  close();
  if(!goodCode(code))return fail('请填写正确的 7 位房间码');
  const g=host?(game?R.unpack(game):R.create(n)):null;
  if(host&&!g)return fail('无法读取房间棋谱');
  const t=current={g,host,code,round,token:token||(host?'':freshCode(16)),ask:null,rev:0,last:0};
  notice('正在连接房间服务…');
  try{
   const Peer=await getPeer();
   if(current!==t)return;
   const id=prefix+code;
   const peer=t.peer=new Peer(host?id:prefix+'guest-'+freshCode(16),{secure:true,debug:0});
   t.timeout=setTimeout(()=>error(t,'配对超时，请检查网络并重试。'),22000);
   peer.on('connection',c=>{if(host)attach(t,c);else c.close()});
   peer.on('error',e=>{
    if(t.live&&t.conn?.open&&e?.type==='network')return;
    const msg=e?.type==='unavailable-id'?'房间码正被占用，请稍后重试。':e?.type==='peer-unavailable'?'找不到房间，请确认房主已创建或重新打开房间。':'连接失败，请检查网络后重试。';
    error(t,msg);
   });
   peer.on('open',()=>{
    if(t!==current||t.opened)return;
    t.opened=true;
    if(host){clearTimeout(t.timeout);notice('房间已开放，等待好友加入…')}
    else{notice('正在加入房间…');attach(t,peer.connect(id,{reliable:true,serialization:'json'}))}
    t.beat=setInterval(()=>{
     if(current!==t||!t.conn)return;
     if(t.last&&Date.now()-t.last>35000)return error(t,'网络超时，请重连房间。');
     if(t.live)send(t,{type:'ping'});
    },7000);
   });
  }catch{error(t,'未能加载联机组件，请联网后重试。')}
 }
 function submit(a){
  const t=current;
  if(!t?.live||t.waiting)return false;
  if(t.host)return act(t,a,seat(t));
  t.waiting=true;return send(t,{type:'input',rev:t.rev,action:a});
 }
 return {start,submit,close,ready:()=>!!current?.live&&!current.waiting};
};
})(globalThis);
