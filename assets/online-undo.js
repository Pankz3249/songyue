// 两种棋和两种连接方式共用。只传申请标识与棋步编号，暗牌、牌堆和快照留在本机。
(function(){
 'use strict';
 window.createOnlineUndo=function({game,connected,sendNet,freshCode,goodToken,show,hide,busy,refresh,save,restored,stats,toast,linkError}){
  let pending=null,timer=0;
  const branch=g=>g.net.branch||'';
  const active=()=>!!pending;
  const prompting=()=>pending&&pending.phase!=='commit';
  function reset(){clearTimeout(timer);pending=null}
  // 棋谱和围棋同形历史只增不改，记录长度即可。避免把之前的快照再递归拷贝到新快照里。
  function snapshot(g){
   const {net,log,history,...state}=g;
   return {at:net.moves.length,log:log.length,history:history?.length,state:JSON.parse(JSON.stringify(state))};
  }
  function remember(g,snap){
   const stack=g.net.snapshots||(g.net.snapshots=[]);
   stack.push(snap);
   if(stack.length>16)stack.shift();
  }
  function target(g,player){
   const stack=g.net.snapshots||[];
   for(let j=stack.length-1;j>=0;j--)if(stack[j].state.turn===player)return stack[j].at;
   return -1;
  }
  function canRequest(g){
   return connected()&&g.winner===null&&!pending&&target(g,g.net.my)>=0;
  }
  function matches(g,r,player){
   return g.winner===null&&r.id===g.net.id&&r.branch===branch(g)&&r.count===g.net.moves.length&&
    goodToken(r.token)&&r.to>=0&&r.to===target(g,player)&&r.to<r.count;
  }
  function rewind(g,r){
   const {net,log,history}=g;
   const snap=net.snapshots.find(s=>s.at===r.to);
   const previous=snap.state;
   previous.net=net;
   previous.log=log.slice(log.length-snap.log);
   if(history)previous.history=history.slice(0,snap.history);
   const totals=stats();
   for(const p of [1,2])totals.skills=Math.max(0,totals.skills-g.ps[p].casts+previous.ps[p].casts);
   net.moves.length=r.to;
   net.snapshots=net.snapshots.filter(s=>s.at<r.to);
   net.branch=r.token;
   delete net.permission;
   return previous;
  }
  // 同意后等待申请方确认才提交。若确认包在断线时丢失，仅用本机已同意的申请补齐。
  function hello(g){
   return g?{branch:branch(g),allowed:g.net.permission?.token,to:g.net.permission?.to}:{branch:''};
  }
  function reconcile(g,m){
   if(!Number.isSafeInteger(m.count)||m.count<0)return null;
   let count=m.count;
   if(m.branch!==branch(g)){
    const r=g.net.permission;
    if(r&&m.branch===r.token&&matches(g,r,3-g.net.my)&&Math.abs(count-r.to)<=1){
     g=rewind(g,r);
    }else if(branch(g)&&m.allowed===branch(g)&&Number.isSafeInteger(m.to)&&m.to>=0&&m.to<count){
     count=m.to;
    }else return null;
   }
   delete g.net.permission;
   return Math.abs(g.net.moves.length-count)<=1?{g,count}:null;
  }
  function packet(t,r){
   const {id,token,branch,count,to}=r;
   return {t,id,token,branch,count,to};
  }
  function send(t,r){
   if(sendNet(packet(t,r)))return true;
   linkError('悔棋消息未送达，请重连房间。');return false;
  }
  function finish(note){
   const g=game();
   if(g.net)delete g.net.permission;
   reset();hide();refresh();save();
   if(note)toast(note);
  }
  function cancel(note){
   if(!pending)return;
   if(pending.phase==='commit')return linkError('悔棋确认尚未送达，请重连同步。');
   if(send(pending.phase==='ask'?'undoCancel':'undoNo',pending))finish(note);
  }
  function prompt(request,outgoing){
   pending={...request,phase:outgoing?'ask':'answer'};
   timer=setTimeout(()=>cancel('本次悔棋申请已超时'),outgoing?45000:30000);
   refresh();
   show(outgoing,request.count-request.to);
  }
  function request(){
   const g=game();
   if(!canRequest(g)||busy())return;
   const r={id:g.net.id,token:freshCode(16),branch:branch(g),count:g.net.moves.length,to:target(g,g.net.my)};
   if(send('undoAsk',r))prompt(r,true);
  }
  function approve(){
   const g=game(),r=pending;
   if(!connected()||r?.phase!=='answer'||!matches(g,r,3-g.net.my))return;
   clearTimeout(timer);r.phase='commit';
   g.net.permission=packet('undoYes',r);
   save();hide();refresh();
   if(send('undoYes',r))timer=setTimeout(()=>cancel(),15000);
  }
  function receive(m){
   const g=game();
   if(m.t==='undoAsk'){
    if(!goodToken(m.token))return;
    if(pending||busy()||!matches(g,m,3-g.net.my)){send('undoNo',m);return}
    prompt(packet('undoAsk',m),false);
    return;
   }
   const r=pending;
   if(!r||m.token!==r.token||m.count!==r.count||m.to!==r.to||m.branch!==r.branch||m.id!==r.id)return;
   const outgoing=r.phase==='ask';
   if(outgoing&&m.t==='undoNo')return finish('对方未同意悔棋，棋局保持不变');
   if(!outgoing&&m.t==='undoCancel')return finish('对方已撤回悔棋申请');
   if(!matches(g,r,outgoing?g.net.my:3-g.net.my))return;
   if(outgoing&&m.t==='undoYes'){
    if(!send('undoCommit',r))return;
   }else if(r.phase!=='commit'||m.t!=='undoCommit')return;
   reset();hide();
   restored(rewind(g,r));
   toast(outgoing?'对方已同意，轮到你重新行动':'悔棋已完成，等待好友行动');
  }
  return {snapshot,remember,canRequest,request,approve,cancel,active,prompting,reset,receive,hello,reconcile,branch};
 };
})();
