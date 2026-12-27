// 流光牌局 · 规则只依赖牌号和局面，和棋社的账号、棋谱、能量系统相互独立。
(function(root){
'use strict';
const suits=['赤日','沧浪','碧竹','紫星','流光'];
const rank=id=>id<96?id%12+1:13;
const suit=id=>Math.floor(id/24);
const title=r=>r<10?String(r):['跳过','逆转','加二','换色'][r-10];
const name=id=>suits[suit(id)]+' '+title(rank(id));
const top=g=>g.pile[g.pile.length-1];
const names='云舟 知夏 星野 青禾 长风 松墨 小满 望月 凌霜 晚照 白露 听雪 南栀 沐雨 春山 铃兰'.split(' ');
function shuffle(a,rng){
 for(let i=a.length-1;i>0;i--){
  const j=Math.floor(rng()*(i+1));[a[i],a[j]]=[a[j],a[i]];
 }
 return a;
}
const sorted=hand=>hand.slice().sort((i,j)=>suit(i)-suit(j)||rank(i)-rank(j)||i-j);
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
function deal(n,h,rng=Math.random){
 if(!integer(n,2,8)||!integer(h,1,n))throw RangeError('席位无效');
 const bag=shuffle(Array.from({length:104},(_,i)=>i),rng);
 const [start]=bag.splice(bag.findIndex(i=>rank(i)<10),1);
 const botNames=shuffle(names.slice(),rng);
 const players=Array.from({length:n},(_,i)=>({
  name:i<h?(h===1?'你':'玩家 '+(i+1)):botNames.pop(),bot:i>=h,hand:[]
 }));
 for(let j=0;j<6;j++)for(const p of players)p.hand.push(bag.pop());
 return {v:1,players,h,bag,pile:[start],turn:Math.floor(rng()*n),dir:1,colour:suit(start),
  phase:'play',drawn:-1,winner:null,plays:0,steps:0,dry:0,logs:['开局翻出 '+name(start)]};
}
function legal(g){
 if(g.phase==='end')return [];
 const a=g.players[g.turn].hand;
 if(g.phase==='chase')return a.filter(i=>suit(i)===g.colour&&rank(i)<=9);
 if(g.phase==='drawn')return [g.drawn];
 return a.filter(i=>suit(i)===4||suit(i)===g.colour||rank(i)===rank(top(g)));
}
const neighbor=(g,n=1)=>(g.turn+g.players.length+n*g.dir)%g.players.length;
function take(g,p,n,rng){
 let cards=[];
 for(let j=0;j<n;j++){
  if(!g.bag.length){
   if(g.pile.length<=1)break;
   g.bag=shuffle(g.pile.splice(0,g.pile.length-1),rng);
  }
  const id=g.bag.pop();p.hand.push(id);cards.push(id);
 }
 return cards;
}
function act(g,cmd,rng=Math.random){
 if(!cmd||g.phase==='end')return null;
 const p=g.players[g.turn],allowed=legal(g),before=top(g);
 const ev={by:g.turn,kind:cmd.kind,prior:before,old:g.colour,target:g.turn,got:[],chase:g.phase==='chase',extra:false};
 let msg=p.name,steps=1,keep=false;
 if(cmd.kind==='play'){
  const id=cmd.id;
  if(!allowed.includes(id))return null;
  const r=rank(id),s=suit(id);
  if(s===4&&!integer(cmd.colour,0,3))return null;
  p.hand.splice(p.hand.indexOf(id),1);g.pile.push(id);g.colour=s===4?cmd.colour:s;
  g.plays++;g.dry=0;ev.id=id;msg+=ev.chase?' 追光打出 ':' 打出 ';msg+=name(id);
  if(r===10||r===12){
   ev.target=neighbor(g);steps=2;
   const victim=g.players[ev.target];
   if(r===12){
    ev.got=take(g,victim,2,rng);
    msg+=' · '+victim.name+' 摸 '+ev.got.length+' 张并跳过';
   }else msg+=' · 跳过'+victim.name;
  }else if(r===11){
   g.dir*=-1;
   if(g.players.length===2)steps=2;
   msg+=steps===2?' · 再出一手':g.dir===1?' · 顺时针':' · 逆时针';
  }else if(r===13)msg+=' · 指定'+suits[g.colour];
  // 接同数字、不同花色时可再打同新花色的数字牌。不能连续触发。
  if(!p.hand.length){g.winner=g.turn;g.phase='end';ev.win=true}
  else if(!g.simple&&!ev.chase&&r<10&&rank(before)===r&&s!==ev.old&&p.hand.some(t=>rank(t)<10&&suit(t)===s)){
   keep=true;ev.extra=true;g.phase='chase';msg+=' · 触发追光';
  }
  if(p.hand.length===1)ev.last=true;
 }else if(cmd.kind==='draw'){
  if(g.phase!=='play'||allowed.length)return null;
  ev.got=take(g,p,1,rng);
  if(ev.got.length){
   g.dry=0;msg+=' 摸了 1 张';
   if(legal(g).includes(ev.got[0])){
    keep=true;g.phase='drawn';g.drawn=ev.got[0];msg+=' · 可打出';
   }
  }else{
   msg+=' 无牌可摸，过牌';
   if(++g.dry>=g.players.length){g.phase='end';g.winner=-1;ev.win=true}
  }
 }else if(cmd.kind==='pass'){
  if(g.phase!=='drawn'&&g.phase!=='chase')return null;
  msg+=ev.chase?' 结束追光':' 保留新牌';
 }else return null;
 if(g.phase!=='drawn'||cmd.kind!=='draw')g.drawn=-1;
 if(!keep&&g.phase!=='end'){g.turn=neighbor(g,steps);g.phase='play'}
 g.steps++;g.logs.unshift(msg);g.logs.length=Math.min(32,g.logs.length);
 return ev;
}
// 电脑不读取任何其他人的手牌。每次从自己的合法选择中随机挑一张。
function bot(g,rng=Math.random){
 if(g.phase==='end')return null;
 const ids=legal(g);
 if(!ids.length)return {kind:g.phase==='play'?'draw':'pass'};
 const id=ids[Math.floor(rng()*ids.length)];
 return {kind:'play',id,colour:suit(id)===4?Math.floor(rng()*4):suit(id)};
}
function valid(g){
 try{
  const n=g.players.length;
  if(g.v!==1||!integer(n,2,8)||!integer(g.h,1,n)||!integer(g.turn,0,n-1)||![1,-1].includes(g.dir)||!integer(g.colour,0,3))return false;
  if(!Array.isArray(g.players)||!Array.isArray(g.pile)||!Array.isArray(g.bag)||!Array.isArray(g.logs)||!g.logs.length||g.logs.length>32)return false;
  if(!['play','drawn','chase'].includes(g.phase)||g.winner!==null||!g.pile.length||!g.logs.every(l=>typeof l==='string'))return false;
  if(!integer(g.steps,0,Number.MAX_SAFE_INTEGER)||!integer(g.plays,0,g.steps)||!integer(g.dry,0,n-1))return false;
  if(suit(top(g))<4&&suit(top(g))!==g.colour)return false;
  if(g.phase!=='drawn'&&g.drawn!==-1)return false;
  if(!g.players.every((p,i)=>typeof p.name==='string'&&p.bot===(i>=g.h)&&Array.isArray(p.hand)&&p.hand.length>0))return false;
  const a=g.players.flatMap(p=>p.hand).concat(g.bag,g.pile);
  if(a.length!==104||new Set(a).size!==104||!a.every(i=>integer(i,0,103)))return false;
  if(g.phase==='drawn'&&(!g.players[g.turn].hand.includes(g.drawn)||!legal({...g,phase:'play'}).includes(g.drawn)))return false;
  return g.phase!=='chase'||legal(g).length>0;
 }catch{return false}
}
root.LG={suits,rank,suit,title,name,top,deal,sorted,legal,act,bot,valid};
})(globalThis);
