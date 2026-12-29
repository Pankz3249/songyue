// 房主验证动作，加入者只提交意图。版本号让同一手的迟到消息无法覆盖新局面。
(function(root){
'use strict';
// 配对、直连和心跳由围棋大厅统一处理。此处仅管理经典围棋对局同步。
const R=root.ClassicGo;
root.createClassicRoom=function({send,change,fail}){
 let current=null;
 function close(){current=null}
 function update(t,info){
  t.live=true;t.waiting=false;

  change(t.g,{host:t.host,code:t.code,round:t.round,token:t.token,manual:t.manual},t.ask,info);
 }
 function sync(t,info=''){
  t.rev++;
  const ok=send({type:'state',rev:t.rev,game:R.pack(t.g),round:t.round,ask:t.ask,info});
  if(ok)update(t,info);else fail('同步失败，请双方重新连接。');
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
 function receive(m){
  const t=current;
  if(!t||!m)return;
  if(t.host){
   if(m.type!=='input')return;
   if(m.rev!==t.rev||!act(t,m.action,3-seat(t)))sync(t,'棋局已更新，请重新选择');
  }else{
   if(m.type!=='state'||!Number.isSafeInteger(m.rev)||m.rev<=t.rev){
    if(!t.live)fail('无法读取房主的棋局。');
    return;
   }
   const v=m.game,a=m.ask;
   if(!Number.isSafeInteger(m.round)||m.round<1||v?.moves?.length>20000||
    a&&(!['undo','again'].includes(a.type)||![1,2].includes(a.p)))return fail('对方的棋局信息有误');
   const g=R.unpack(v);
   if(!g)return fail('房间棋谱无效，请确认使用相同版本。');
   t.rev=m.rev;t.round=m.round;t.g=g;t.ask=a;
   update(t,typeof m.info==='string'?m.info.slice(0,32):'');
  }
 }
 function start({host,code,n,guest,wei,manual},first){
  const g=host?(wei?R.unpack(wei.game):R.create(n)):null;
  if(host&&!g)return fail('无法读取房间棋谱');
  const t=current={g,host,code,manual,round:wei?.round||1,token:guest,ask:null,rev:0,live:false};
  if(host)sync(t);else receive(first);
 }
 function submit(a){
  const t=current;
  if(!t?.live||t.waiting)return false;
  if(t.host)return act(t,a,seat(t));
  t.waiting=true;
  if(!send({type:'input',rev:t.rev,action:a})){fail('连接中断，请双方重新连接。');return false}
  return true;
 }
 return {start,submit,receive,close,ready:()=>!!current?.live&&!current.waiting};
};
})(globalThis);
