// Same authoritative game for a browser host or a self-hosted room.
(function(L){
'use strict';
const clone=v=>JSON.parse(JSON.stringify(v));
const fail=message=>({error:message});
const blank=n=>Array(n).fill(-1);
function makeRoom(code,host,options={},at=Date.now()){
 const n=Number.isInteger(options.n)&&options.n>=2&&options.n<=8?options.n:4;
 const seats=[];
 let g=null,seq=0,round=0,ev=null,next=0,closed=false,revision=0,alive=at;
 const config={n,simple:options.simple!==false};
 function assign(key,name,t){
  const i=seats.length;
  const clean=String(name||'').replace(/[^\p{L}\p{N}_·-]/gu,'').slice(0,8)||'牌友'+(i+1);
  seats.push({key,name:seats.some(p=>p.name===clean)?clean.slice(0,6)+'·'+(i+1):clean,last:t,live:true,left:false});
  revision++
 }
 assign(host,options.name,at);
 function take(cmd,t){
  const action=L.act(g,cmd);if(!action)return false;
  ev=action;
  seq++;revision++;next=t+1630;return true
 }
 function step(t=Date.now()){
  if(closed)return;
  if(t-alive>1800000){closed=true;return}
  for(const p of seats){
   const live=!p.left&&t-p.last<22000;
   if(p.live!==live){p.live=live;revision++}
  }
  if(!g){
   for(let i=seats.length-1;i>0;i--)if(t-seats[i].last>60000){seats.splice(i,1);revision++}
  }else if(g.phase!=='end'&&t>=next&&(g.players[g.turn].bot||!seats[g.turn]?.live))take(L.bot(g),t)
 }
 function snapshot(i){
  const roster=seats.map(p=>({name:p.name,live:p.live,left:p.left}));
  // Never serialize a raw hand, the draw pile, or the value of anyone else's draw.
  const out={code,config,roster,seat:i,round,seq,revision};
  if(g){
   const players=g.players.map((p,j)=>({name:p.name,bot:p.bot||!!seats[j]?.left,hand:i===j?[...p.hand]:blank(p.hand.length)}));
   out.game={players,h:1,v:g.v,bag:blank(g.bag.length),pile:[...g.pile],turn:g.turn,dir:g.dir,colour:g.colour,phase:g.phase,
    drawn:g.turn===i?g.drawn:-1,winner:g.winner,plays:g.plays,steps:g.steps,logs:[...g.logs],simple:g.simple};
   out.ev=ev?{...ev,got:ev.target===i?[...ev.got]:blank(ev.got.length)}:null
  }
  return clone(out)
 }
 function request(key,m,t=Date.now()){
  if(closed)return fail('房间已关闭');
  if(typeof key!=='string'||!/^[a-f0-9]{32}$/.test(key)||!m||typeof m!=='object')return fail('身份无效');
  let i=seats.findIndex(p=>p.key===key&&!p.left);
  if(i<0){
   if(m.type!=='join')return fail('请重新加入房间');
   if(g)return fail('牌局已开始');
   if(seats.length>=n)return fail('房间已满');
   assign(key,m.name,t);i=seats.length-1
  }
  const p=seats[i];
  if(!p.live)revision++;
  p.last=alive=t;p.live=true;
  step(t);
  switch(m.type){
   case 'join':case 'poll':break;
   case 'start':
    if(i!==0)return fail('请等待房主发牌');
    if(g&&g.phase!=='end')return fail('本局还未结束');
    if(g&&m.round!==round)return fail('请刷新当前房间');
    if(seats.filter(x=>x.live).length<2)return fail('至少需要两名在线玩家');
    for(let j=seats.length-1;j>0;j--)if(!seats[j].live)seats.splice(j,1);
    g=L.deal(n,seats.length);g.simple=config.simple;
    seats.forEach((v,k)=>g.players[k].name=v.name);
    g.players.slice(seats.length).forEach((v,k)=>{if(seats.some(x=>x.name===v.name))v.name='电脑'+(k+1)});
    seq=0;round++;ev=null;revision++;next=t+2100;
    break;
   case 'move':{
    if(!g||g.phase==='end'||g.turn!==i||m.round!==round||m.seq!==seq)return fail('局面已更新，请重试');
    const c=m.cmd;
    if(!c||!['play','draw','pass'].includes(c.kind)||!take({kind:c.kind,id:c.id,colour:c.colour},t))return fail('这手牌不能出');
    break
   }
   case 'leave':
    if(i===0)closed=true;
    else if(!g)seats.splice(i,1);
    else {p.left=true;p.live=false}
    revision++;return {left:true};
   default:return fail('未知指令')
  }
  return m.type==='poll'&&m.revision===revision?{unchanged:true}:snapshot(i)
 }
 return {request,step,get closed(){return closed}}
}
L.makeRoom=makeRoom;
})(globalThis.LG);
