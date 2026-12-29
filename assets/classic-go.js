// 松月棋社 · 经典围棋。界面、电脑和联机房主共用同一套规则。
(function classicEngine(root){
'use strict';
const PASS=-1, RESUME=-2, KOMI=7.5, sizes=[9,13,19], tables=new Map();
function grid(n){
 if(!tables.has(n)){
  if(!sizes.includes(n))throw Error('棋盘大小无效');
  const adj=[],diag=[],ring=[],edge=[];
  for(let k=0;k<n*n;k++){
   const x=k%n,y=k/n|0;
   adj[k]=[];diag[k]=[];ring[k]=[];edge[k]=Math.min(x,y,n-1-x,n-1-y);
   for(let dy=-4;dy<=4;dy++)for(let dx=-4;dx<=4;dx++){
    const d=Math.abs(dx)+Math.abs(dy),j=k+dy*n+dx;
    if(!d||d>4||x+dx<0||x+dx>=n||y+dy<0||y+dy>=n)continue;
    if(d===1)adj[k].push(j);
    if(Math.abs(dx)===1&&Math.abs(dy)===1)diag[k].push(j);
    ring[k].push([j,d]);
   }
  }
  tables.set(n,{adj,diag,ring,edge});
 }
 return tables.get(n);
}
function group(b,k,adj){
 const p=b[k],stones=[k],seen=new Set(stones),libs=new Set();
 for(let i=0;i<stones.length;i++)for(const j of adj[stones[i]]){
  if(!b[j])libs.add(j);
  else if(b[j]===p&&!seen.has(j)){stones.push(j);seen.add(j)}
 }
 return {p,stones,libs};
}
function create(n){
 grid(n);
 const b=Array(n*n).fill(0);
 return {n,b,turn:1,log:[],last:[],passes:0,caps:[0,0,0],seen:new Set([b.join('')]),
  phase:'play',dead:new Set(),agreed:0,winner:null,resigned:0};
}
// 先提走邻接的无气棋串，再检查自己的气。仅落子受全局同形限制。
function tryMove(g,k){
 const {n,b,turn:p}=g;
 if(g.phase!=='play')return {err:'当前不能落子'};
 if(!Number.isInteger(k)||k<0||k>=b.length||b[k])return {err:'请选择空交叉点'};
 const {adj}=grid(n),next=b.slice(),taken=[];
 next[k]=p;
 for(const j of adj[k])if(next[j]===3-p){
  const gr=group(next,j,adj);
  if(!gr.libs.size)for(const s of gr.stones){next[s]=0;taken.push(s)}
 }
 const own=group(next,k,adj);
 if(!own.libs.size)return {err:'此处无气，不能自杀'};
 const key=next.join('');
 if(g.seen.has(key))return {err:'这手会重复之前的局面，请先在别处落子'};
 return {b:next,taken,key,own};
}
function move(g,k){
 if(g.phase!=='play')return '当前不能落子';
 const p=g.turn;
 let count=0;
 if(k!==PASS){
  const m=tryMove(g,k);if(m.err)return m.err;
  g.b=m.b;g.seen.add(m.key);g.passes=0;g.last=[k];
  count=m.taken.length;g.caps[p]+=count;
 }else{
  g.last=[];
  if(++g.passes===2)g.phase='score';
 }
 g.log.unshift({k,p,count});g.turn=3-p;
 return '';
}
function resume(g){
 if(g.phase!=='score')return false;
 g.phase='play';g.passes=g.agreed=0;g.dead.clear();
 // 保留虚着记录和行棋方。复弈标记只用于还原棋谱。
 g.log[0].resume=true;
 return true;
}
function mark(g,k){
 if(g.phase!=='score'||!Number.isInteger(k)||!g.b[k])return false;
 const remove=g.dead.has(k);
 for(const s of group(g.b,k,grid(g.n).adj).stones)remove?g.dead.delete(s):g.dead.add(s);
 g.agreed=0;
 return true;
}
// 每块相连的空区只走一次，颜色位掩码 3 表示与黑白双方都有接触。
function regions(b,adj,visit){
 const seen=new Set();
 for(let k=0;k<b.length;k++){
  if(b[k]||seen.has(k))continue;
  const region=[k];seen.add(k);let colors=0;
  for(let i=0;i<region.length;i++)for(const j of adj[region[i]]){
   if(b[j])colors|=b[j];
   else if(!seen.has(j)){seen.add(j);region.push(j)}
  }
  visit(region,colors===3?0:colors);
 }
}
function totals(b,land){
 const stones=[0,0,0],empty=[0,0,0];
 for(let k=0;k<b.length;k++){
  if(b[k])stones[b[k]]++;
  else empty[land[k]]++;
 }
 const black=stones[1]+empty[1],white=stones[2]+empty[2]+KOMI;
 return {stones,empty,land,black,white,diff:Math.abs(black-white),winner:black>white?1:2};
}
// 正式数子只以双方标记的死子和完全围住的空区为准。
function score(g){
 const b=g.b.map((p,k)=>g.dead.has(k)?0:p),land=Array(b.length).fill(0);
 regions(b,grid(g.n).adj,(area,p)=>{for(const k of area)land[k]=p});
 return totals(b,land);
}
// 中盘形势只读盘面。实心标记围空，空心标记尚未围实的潜力点。
// 不移除疑似死子，不采纳提子数，不改变正式计分或电脑的选点。
function estimate(g){
 const {b,n}=g,{adj,ring}=grid(n),land=Array(b.length).fill(0);
 const potential=Array(b.length).fill(0),secure=[0,0,0],likely=[0,0,0];
 regions(b,adj,(area,p)=>{
  // 开局只有一色时，外面整片空盘也可能只接触到它，不能算围空。
  if(!p||area.length>b.length/2)return;
  secure[p]+=area.length;
  for(const k of area)land[k]=p;
 });
 // 黑白取相反符号。棋串是固定边界，气紧的棋向外施加的影响较弱。
 let field=new Float64Array(b.length),next=new Float64Array(b.length);
 const open=[];
 for(let k=0;k<b.length;k++){
  if(!b[k]){if(!land[k])open.push(k);continue}
  if(field[k])continue;
  const c=group(b,k,adj),power=c.libs.size===1 ? .28 : c.libs.size===2 ? .74 : 1;
  for(const j of c.stones)next[j]=field[j]=c.p===1?power:-power;
 }
 // 同步扩散，交界处两侧互相抵消。边角按实际邻点数计算。
 for(let i=0;i<12;i++){
  for(const k of open){
   let sum=0;
   for(const j of adj[k])sum+=field[j];
   next[k]=.9*sum/adj[k].length;
  }
  [field,next]=[next,field];
 }
 for(const k of open){
  if(Math.abs(field[k])<.4)continue;
  const p=field[k]>0?1:2;
  if(adj[k].some(j=>b[j]===3-p))continue;
  // 孤子周边和双方相接处留白，至少要两枚己子在附近呼应。
  let support=0;
  for(const [j] of ring[k])if(b[j]===p&&++support===2)break;
  if(support<2)continue;
  land[k]=potential[k]=p;likely[p]++;
 }
 const {stones,empty,black,white}=totals(b,land);
 return {land,potential,secure,likely,stones,black,white,unsettled:empty[0]};
}
function apply(g,a,p){
 if(!a||g.phase==='end'||(p!==1&&p!==2))return false;
 switch(a.type){
 case 'move':return g.turn===p&&!move(g,a.k);
 case 'resume':return resume(g);
 case 'mark':return mark(g,a.k);
 case 'agree':
  if(g.phase!=='score'||(g.agreed&p))return false;
  g.agreed|=p;
  if(g.agreed===3){g.phase='end';g.winner=score(g).winner}
  return true;
 case 'resign':g.phase='end';g.winner=3-p;g.resigned=p;g.agreed=0;g.dead.clear();return true;
 default:return false;
 }
}
function pack(g){
 const moves=[];
 for(let i=g.log.length-1;i>=0;i--){const m=g.log[i];moves.push(m.k);if(m.resume)moves.push(RESUME)}
 return {n:g.n,moves,dead:[...g.dead],agreed:g.agreed,resigned:g.resigned};
}
function unpack(v){
 if(!v||!sizes.includes(v.n)||!Array.isArray(v.moves)||!Array.isArray(v.dead)||v.dead.length>v.n*v.n)return null;
 const g=create(v.n);
 for(const k of v.moves)if(k===RESUME?!resume(g):move(g,k))return null;
 const dead=new Set(v.dead);
 for(const k of dead)if(!g.dead.has(k)&&!mark(g,k))return null;
 if(g.dead.size!==dead.size||![0,1,2,3].includes(v.agreed))return null;
 for(const p of [1,2])if((v.agreed&p)&&!apply(g,{type:'agree'},p))return null;
 if(v.resigned&&!apply(g,{type:'resign'},v.resigned))return null;
 return g;
}
function undo(g,who){
 if(!g.log.length||g.phase==='end')return false;
 // 人机和联机撤到申请者上一次出手之前，本地只撤一手。
 const ix=who?g.log.findIndex(m=>m.p===who):0;
 if(ix<0)return false;
 const u=create(g.n);
 for(let i=g.log.length-1;i>ix;i--){
  const m=g.log[i];move(u,m.k);if(m.resume)resume(u);
 }
 Object.assign(g,u);return true;
}

// 每个节点只分组一次，候选点先估计局部变化，入选后再按完整规则验证。
function candidates(g,level,random){
 const {b,turn:p,n}=g,q=3-p,{adj,diag,edge,ring}=grid(n),groups=[],out=[];
 for(let i=0;i<b.length;i++)if(b[i]&&!groups[i]){
  const c=group(b,i,adj);
  for(const s of c.stones)groups[s]=c;
 }
 const opening=g.log.length<n*1.4,star=n===19?3:2;
 for(let k=0;k<b.length;k++)if(!b[k]){
  let ally=0,enemy=0,our=0,their=0,free=0,save=0,take=0,press=0,weak=0,
   direct=0,badDiag=0,nearest=5,danger=0;
  const friends=[],opponents=[],libs=new Set();
  for(const j of adj[k]){
   const c=groups[j];
   if(!c){libs.add(j);free++;continue}
   if(c.p===p){
    direct++;if(friends.includes(c))continue;
    friends.push(c);
    for(const l of c.libs)if(l!==k)libs.add(l);
    if(c.libs.size===1)save+=c.stones.length;
    if(c.libs.size===2)weak+=Math.sqrt(c.stones.length);
   }else{
    if(opponents.includes(c))continue;
    opponents.push(c);
    if(c.libs.size===1)take+=c.stones.length;
    else if(c.libs.size===2)press+=Math.sqrt(c.stones.length);
    else if(c.libs.size===3)danger++;
   }
  }
  if(!libs.size&&!take)continue;
  for(const j of diag[k])if(b[j]===q)badDiag++;
  const eye=direct===adj[k].length&&badDiag<=(edge[k]?1:0);
  if(eye&&!save)continue;
  for(const [j,d] of ring[k])if(b[j]){
   nearest=Math.min(nearest,d);
   if(b[j]===p){our+=5-d;if(d<3)ally++}
   else{their+=5-d;if(d<3)enemy++}
  }
  const x=k%n,y=k/n|0,dx=Math.min(x,n-1-x),dy=Math.min(y,n-1-y),r=edge[k];
  const starPoint=dx===star&&dy===star;
  const atari=libs.size===1&&!take;
  if(level===0){
   // 陪练偏爱散落在边线的棋，偶尔补自己的棋，很少主动提子。
   const value=random()*20+(r===0?9:r===1?4:0)+(ally&&!enemy?1:0)
    -enemy*.5-(take?24:0)-(save?4:0)+(atari?4:0);
   out.push({k,value});continue;
  }
  const strong=level>=2;
  const capture=take?28+12*take:0,rescue=save&&!atari?22+11*save:0;
  const fight=press*(strong?7:5)+weak*(strong?4:2)+danger*1.2;
  const join=Math.max(0,friends.length-1),cut=Math.max(0,opponents.length-1);
  const tactics=capture+rescue+fight+join*(strong?5:2)+cut*(strong?4:2);
  const distance=nearest>=3?6:nearest===2?3:0;
  const side=r===0?-10:r===1?-2:r===2?4:r===3?3:0;
  let shape=distance+side+(starPoint?4:0);
  if(opening)shape+=starPoint?7:(r===star&&Math.max(dx,dy)<=star+2?4:0);
  if(strong){
   // 保持棋形舒展，重视边界和双方交汇处，减少深入厚势的孤子。
   shape+=Math.min(our,their)*.8-Math.abs(our-their)*.38;
   if(ally&&enemy)shape+=5;
   if(!ally&&enemy>2)shape-=7;
   if(!enemy&&ally>=3)shape-=5;
   if(nearest>=3&&opening)shape+=8;
   if(free===1&&!take&&!save)shape-=3;
  }else shape+=ally&&enemy?3:0;
  if(!enemy&&!their&&our>7)shape-=18;
  if(!our&&their>9)shape-=18;
  const penalty=atari?24+friends.reduce((s,c)=>s+c.stones.length*8,0):0;
  const value=tactics+shape-penalty+random()*(level===1?16:level===2?9:1.3);
  out.push({k,value,tactics,atari,take,press,save,near:ally&&enemy,free});
 }
 return out.sort((a,b)=>b.value-a.value);
}
function child(g,k){
 const m=tryMove(g,k);
 if(m.err)return null;
 const seen=new Set(g.seen);seen.add(m.key);
 return {...g,b:m.b,turn:3-g.turn,seen};
}
// 困难档会检查对方最强应手，高手多算一回合，优先化解连续叫吃。
function reply(g,level,depth,width){
 const options=candidates(g,level,()=>0);
 let best=0,used=0;
 for(const move of options){
  if(move.value<=best||used>=width)break;
  const next=child(g,move.k);if(!next)continue;
  used++;
  const response=depth>1?reply(next,level,depth-1,1):0;
  best=Math.max(best,move.value-.68*response);
 }
 return best;
}
// 局部追击：被叫吃的一方可以长气，也可能通过提掉身边一串棋获救。
// 只有所有逃法都失败才计作能吃，深度和分支都有上限。
function forced(g,k,depth){
 const {adj}=grid(g.n),p=g.b[k];
 if(!p)return true;
 if(!depth)return false;
 const c=group(g.b,k,adj);
 if(c.libs.size>2)return false;
 if(g.turn!==p){
  if(c.libs.size===1)return !!child(g,c.libs.values().next().value);
  for(const a of c.libs){
   const next=child(g,a);
   if(next&&forced(next,k,depth-1))return true;
  }
  return false;
 }
 if(c.libs.size>1)return false;
 const options=new Set(c.libs),tested=new Set();
 for(const s of c.stones)for(const j of adj[s])if(g.b[j]===3-p&&!tested.has(j)){
  const enemy=group(g.b,j,adj);
  for(const u of enemy.stones)tested.add(u);
  if(enemy.libs.size===1)options.add(enemy.libs.values().next().value);
 }
 if(options.size>3)return false;
 for(const a of options){
  const next=child(g,a);
  if(next&&!forced(next,k,depth-1))return false;
 }
 return true;
}
function reading(next,k){
 const {adj}=grid(next.n),own=group(next.b,k,adj);
 let gain=0;
 if(own.libs.size<=2&&forced(next,k,5))gain-=22+own.stones.length*9;
 const checked=new Set();
 for(const j of adj[k])if(next.b[j]===next.turn&&!checked.has(j)){
  const enemy=group(next.b,j,adj);
  for(const u of enemy.stones)checked.add(u);
  if(enemy.libs.size===1&&forced(next,j,4))gain+=15+enemy.stones.length*6;
 }
 return gain;
}
function choose(g,level,random=Math.random){
 if(g.phase!=='play')return null;
 const list=candidates(g,level,random);
 const moves=g.log.length,n=g.n;
 if(level===0){
  if(g.passes&&moves>=n||moves>n*n*.62&&random()<.5||moves>n*1.5&&random()<.19)return PASS;
  for(const a of list)if(!tryMove(g,a.k).err)return a.k;
  return PASS;
 }
 const options=[];
 for(const a of list){
  if(a.atari&&a.value<18)continue;
  const next=child(g,a.k);if(!next)continue;
  options.push({a,next});
  if(options.length>=(level===1?4:level===2?5:9))break;
 }
 if(!options.length)return PASS;
 const top=options[0].a;
 if(g.passes&&moves>n*n*.52&&!top.take&&!top.save)return PASS;
 if(moves>n*n*.48&&top.value<(level===1?7:1)&&!top.take&&!top.save)return PASS;
 if(level===1){
  // 普通偶尔错过好点，但会抓住明显的吃子机会。
  const idx=top.take||random()<.72?0:Math.floor(random()*options.length);
  return options[idx].a.k;
 }
 let best=-Infinity,k=PASS;
 for(const {a,next} of options){
  const threat=reply(next,level,level===2?1:2,level===2?1:3);
  const value=a.value-(level===2 ? .38 : .92)*threat+(level===3?reading(next,a.k):0);
  if(value>best){best=value;k=a.k}
 }
 return k;
}
const api={sizes,PASS,KOMI,create,tryMove,move,apply,undo,pack,unpack,score,estimate,choose};
if(typeof module==='object'&&module.exports)module.exports=api;
else if(typeof document==='undefined'){
 root.onmessage=e=>{const {game,level}=e.data;root.postMessage(choose(game,level))};
}else{
 const url=document.currentScript?.src;
 api.worker=()=>{
  if(location.protocol!=='file:')return new Worker(url);
  const u=URL.createObjectURL(new Blob(['(',classicEngine.toString(),')(self)'],{type:'text/javascript'}));
  try{return new Worker(u)}finally{URL.revokeObjectURL(u)}
 };
 root.ClassicGo=api;
}
})(globalThis);
