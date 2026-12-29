(function songyueBoard(){

'use strict';
// 棋盘按行编号。对弈界面一次只显示一盘，换档时重建邻接表。
let N,POINTS,ADJ,STARS,chosenSize=9,chosenSteady=false;
const COLS='ABCDEFGHJKLMNOPQRST';
function useSize(n=9){
 if(N===n)return;
 N=n;POINTS=Array.from({length:n*n},(_,i)=>i);
 ADJ=POINTS.map(k=>[k>=n?k-n:-1,k<n*(n-1)?k+n:-1,k%n?k-1:-1,k%n<n-1?k+1:-1].filter(x=>x>=0));
 const d=n===19?3:2,m=(n-1)/2;
 STARS=[d,m,n-1-d].flatMap(y=>[d,m,n-1-d].filter(x=>n!==9||(x===m)===(y===m)).map(x=>y*n+x));
}
useSize();
const SKILLS=[
 ['提子赏金',1,'提子时回 4 能量，再抽一张牌','一网打尽，按劳取酬！'],
 ['双角挂',6,'在两个不同角的 3×3 内各下一子','四个角，我先订两个。'],
 ['长蛇出洞',6,'在上下左右相邻的两点连下两子','我带了一位搭档。'],
 ['弃子腾挪',2,'撤一枚己子，另处落子并抽两张牌','刚才那位演员走错场了。'],
 ['此处包场',4,'落子，封住四邻，限对方下一手','前后左右都有人了！'],
 ['贴身截气',2,'紧贴敌子落子，夺取对手最多 3 能量','你先别急着喘气。'],
 ['绝处逢生',2,'补己方最后一气，再下一子，回 2 能量','这口气总算上来了。'],
 ['叫吃封口',1,'落子使敌串只剩一气，禁用对手技能 3 回合','别说话，先救棋！'],
 ['星位点将',2,'在星位或其周围一格落子，抽两张牌','有请下一位！'],
 ['沿边摆摊',0,'一二线落子，回 3 能量，停回能 2 手','做点小本生意。'],
 ['连成一片',3,'连接至少两串己棋，再在斜邻落一子','认识一下，都是自己人。'],
 ['天降奇兵',4,'落子，再随机补一枚合法三线子','惊喜可能有点偏。'],
 ['借招还招',2,'立即施放对手最近的招式，按原招选点。无记录时落一子并抽一张','这我看一遍就会。'],
 ['金角银边',2,'三线落子，获胜额外得 8 铜钱','边角料也能卖钱。'],
 ['卧薪尝胆',2,'落子，下手若被提，回满能量并借长蛇出洞','我等的就是这一下。'],
 ['劫后反攻',3,'对手上手提过子时，任选两处连下','这还没到谢幕呢。'],
 ['孤军深入',5,'在至少两枚敌子旁打入，再补一子','借过，里面有我的位置。'],
 ['星火燎原',4,'落子后随机补一子，优先星位，再选邻域或全盘','今晚星光灿烂。'],
 ['小飞双翼',5,'以小飞的形状连下两子，横二竖一或横一竖二','这个距离刚刚好。'],
 ['四气通达',2,'落子后该串若至少有四气，随机在其气上补一子','四面八方都能走。'],
 ['天元镜像',2,'落子，若中心对称点合法，再下一子','另一边也有我。'],
 ['趁胜追击',3,'落子提棋后，再任选一点落子','趁热再来一手！'],
 ['妙手回春',6,'补己方最后一气，再任选两处合法位置落子','这一局还可以抢救。'],
 ['闭关谢客',4,'落子后，对方接下来 2 手不能下在四邻，己方可下。禁用对方技能 3 回合','今天只接熟客。'],
 ['三子连城',6,'沿同一横线或竖线，依次连下三枚相邻棋子','一家人要整整齐齐。']
];
const IDS=Array.from({length:13},(_,i)=>i);
const FINISH=[1,2],UNLOCKS={19:30,20:45,21:65,22:100,23:40,24:50};
const STARTERS=[0,3,4,6,7,8,9,10,11,12,13,14,17,18];
const TEMP=[0,4,6,7,8,9,10,11];
const groupDeal=(g,pool,groups,old=[])=>{
 const bag=shuffle(g,pool.slice()).sort((a,b)=>Number(old.includes(a))-Number(old.includes(b)));
 const hand=[];
 for(const group of groups){
  const j=bag.findIndex(k=>!group||group.includes(k));if(j>=0)hand.push(bag.splice(j,1)[0]);
 }
 return shuffle(g,hand);
};
function duelHand(g,p,old=[]){
 const a=g.ps[p],strong=groupDeal(g,FINISH,[null],old)[0];
 a.hand=shuffle(g,[strong,...groupDeal(g,IDS.slice(0).filter(i=>!FINISH.includes(i)),[[8,9,12],[0,4,5,7],null,null],old)]);
 a.bag=shuffle(g,IDS.filter(i=>!a.hand.includes(i)));
}


const MODES=[
 null,
 ['经典提子棋','双人 · 无技能提子赛','grid'],
 ['经典人机','单人 · 四档难度，磨炼棋艺','cpu'],
 ['旧版双人','旧版固定技能池','sword'],
 ['旧版人机','旧版固定技能池','flame'],
 ['技能竞技','随机技能 · 同屏暗牌','sword'],
 ['神仙打架','双人 · 无限能量，技能冷却','bolt'],
 ['奇妙爬塔','三层冒险 · 随机分岔','tower'],
 ['技能人机','四档难度 · 双方暗牌','cards']
];
const LEVELS=['简单','普通','困难','棋圣'], NUM=['一','二','三','四','五'];
// Worker 只负责选点，不领取、结算或展示宝物。
const loot=typeof document==='undefined'?null:window.createTowerRelics('go',draw,SKILLS);
const RELICS=loot?.items||{};
const supportsPool=m=>[3,4,6].includes(m);
const tower=g=>g.mode===7,duel=g=>g.mode===5||g.mode===8;
const isRun=g=>tower(g), vsAI=g=>[2,4,7,8].includes(g.mode), plain=g=>[1,2].includes(g.mode), randomMode=g=>duel(g);
const privateGame=g=>!g.net&&!vsAI(g)&&(duel(g)||g.limited);
const has=(g,id)=>isRun(g)&&g.run.items.includes(id);
const desc=(g,i)=>i===18&&g.n===9?'小飞连下两子，使用后保留此牌':(!randomMode(g)&&!tower(g)&&!g.limited&&({0:'提子点落子并回 4 能量',3:'撤一枚己子，在另一处落子',8:'星位或周围一格落子',12:'立即施放对手最近的招式，无记录时落子封四邻一手'})[i])||SKILLS[i][2];
const priceOf=(g,i)=>SKILLS[i][1];
const {SUPPLIES,supplyIds,supplyNames,wardReady}=loot||{};
const packed=(r,k)=>!!r?.supplies?.includes(k);
const freshRun=()=>({aiStyle:'hunt',step:0,hp:3,items:[],wins:0,casts:0,attempt:1});
const makePlayer=()=>({e:3,hand:[],bag:[],cd:IDS.map(()=>0),used:[],ban:0,debt:0,moves:0,stones:0,casts:0});
const clone=o=>JSON.parse(JSON.stringify(o));
const point=(x,y)=>x<0||x>=N||y<0||y>=N?-1:y*N+x;
const col=i=>i%N,row=i=>Math.floor(i/N),pos=i=>COLS[col(i)]+(row(i)+1);
const near=(k,dx,dy,n=1)=>point(col(k)+dx*n,row(k)+dy*n);
const area=k=>[-1,0,1].flatMap(y=>[-1,0,1].map(x=>near(k,x,y))).filter(j=>j>=0);
const owner=p=>p===1?'黑方':'白方';
function dice(g){g.seed=(Math.imul(1664525,g.seed)+1013904223)>>>0;return g.seed/4294967296}
const pick=(g,a)=>a[Math.floor(dice(g)*a.length)];
function shuffle(g,a){
 for(let n=a.length-1;n>0;n--){let i=Math.floor(dice(g)*(n+1));[a[i],a[n]]=[a[n],a[i]]}return a;
}
function drawEvery(g,p){return isRun(g)?(p===1&&has(g,'scroll')?3:4):5}
function nextDraw(g,p){let d=drawEvery(g,p);return d-g.ps[p].moves%d}
function baseCost(g,i,p=1){
 return Math.max(0,priceOf(g,i)-Number(tower(g)&&p===1&&packed(g.run,'seal')));
}
function cost(g,i,p=g.turn){return Math.max(0,baseCost(g,i,p)-(p===1&&has(g,'flame')&&!g.ps[p].casts?2:0))}
function skillList(g,p){
 return plain(g)?[]:(randomMode(g)||tower(g)||g.limited)?g.ps[p].hand:IDS.filter(i=>g.mode!==6||i!==9);
}
function draw(g,p,count){
 if(g.net&&p!==g.net.my)return [];
 const a=g.ps[p],added=[];
 if(tower(g)&&p===2)return added;
 const pool=tower(g)?TEMP:IDS.filter(i=>g.mode!==6||i!==9);
 for(let n=0;n<count;n++){
  const ok=i=>pool.includes(i)&&!a.hand.includes(i)&&!a.used.includes(i);
  if(!a.bag.some(ok))a.bag=shuffle(g,pool.filter(ok));
  const j=a.bag.findIndex(ok);if(j<0)break;
  const i=a.bag.splice(j,1)[0];a.hand.push(i);added.push(i);
 }
 return added;
}
function deal(g,p,n,exclude=[]){
 const a=g.ps[p],pool=IDS.filter(i=>g.mode!==6||i!==9);
 a.hand=groupDeal(g,pool,[[8,9,11,12],[4,5,7,1,2],...Array(Math.max(0,n-2)).fill(null)].slice(0,n),exclude);
 a.bag=shuffle(g,pool.filter(i=>!a.hand.includes(i)));
}


// 路线在开塔时生成。商店和宝箱在进入时抽取，读档沿用已经抽出的牌。
const FOES={
 easy:{name:'小童',face:1,grade:'简单',level:0,coins:20,xp:20},
 mid:{name:'听泉剑客',face:2,grade:'普通',level:1,coins:30,xp:30},
 fire:{name:'赤焰将军',face:3,grade:'精英',level:1,coins:46,xp:45},
 moon:{name:'幽月仙子',face:4,grade:'精英',level:1,coins:46,xp:45},
 boss:{name:'天元棋圣',face:5,grade:'首领',level:1,coins:0,xp:80}
};
const EVENTS={
 chest:['奇遇宝箱','免费选一招，或折成 12 铜钱','chest'],
 shop:['云游商店','随机三招，可花钱刷新一次','shop'],
 rest:['山间茶馆','回复一条命，或挑一件宝物','tea'],
 relic:['藏宝阁','三件宝物选一件，也可折成铜钱','gem']
};
const relicPool=loot?.pool||[];
const refreshFee=r=>r.items.includes('abacus')&&!r.refreshed?0:8;
const bossNames=['松风棋客','照月仙师','天元棋圣'];
const tier=r=>r.tier||1;
const chapter=r=>'第 '+tier(r)+' 层 · 第 '+(r.floor+1)+' 关';
const cleared=r=>r.phase==='over'&&r.hp>0&&tier(r)===3&&r.foe==='boss';
const foeName=(r,key)=>key==='boss'?bossNames[tier(r)-1]:FOES[key]?.name;
const towerName=g=>foeName(g.run,g.run.foe)||'登塔路线';
const legalNodes=(r,i=r.floor)=>{
 const last=r.paths[i-1]?.[r.trail?.[i-1]];
 return last?.next||r.paths[i].map((_,j)=>j);
};
function buildLayer(g){
 const r=g.run,t=tier(r);
 const n=pick(g,[9,10,11]),ways=pick(g,[3,4,5].filter(w=>w!==r.ways));
 const seen={},split=pick(g,[3,4,5]),junction=ways===4?1:2;
 // At the middle pass the incoming × outgoing route counts are
 // 1×2 + 1×1, 2×2, or 2×2 + 1×1. Links never cross.
 const wide=ways===5?3:2,late=ways===4?2:3;
 const flip=dice(g)<.5;
 const gate=(j,w)=>junction===1?0:flip?Number(j>0):Number(j===w-1);
 const rows=[],events=['chest','shop','relic','rest'];
 const firstGift=pick(g,['relic','chest']),hard=pick(g,['fire','moon']);
 const mid=shuffle(g,['shop',firstGift==='relic'?'chest':'relic',t===1?'mid':hard,...(n>=10?['mid']:[]),...(n===11?[pick(g,events)]:[])]);
 const plan=[t===1?'easy':'mid',firstGift,'mid',...mid,hard,'rest','boss'];
 for(let i=0;i<n;i++){
  const width=i===0||i===n-1?1:i<split?wide:i===split?junction:late;
  let key=plan[i],pool;
  if(i===0||i===n-1)pool=[key];
  else if(i===1)pool=[key,key==='relic'?'chest':'relic','shop'];
  else if(i===n-2)pool=['rest','shop','chest'];
  else if(FOES[key])pool=[key,key==='mid'?(t===1?'easy':hard):'mid',key==='moon'?'fire':'moon'];
  else pool=[key,...shuffle(g,events.filter(e=>e!==key))];
  // On a fork a battle can be traded for supplies, or the reverse.
  if(i>2&&i<n-2&&width>1&&dice(g)<.62){
   const choices=FOES[key]?events:['mid','fire','moon'];
   pool[width-1]=pick(g,choices);
  }
  const keys=shuffle(g,pool.slice(0,width));
  rows.push(keys.map((key,j)=>{
   const grade=FOES[key]?.grade,skills=grade?enemyKit(g,key,seen[grade]):[];
   if(grade)seen[grade]=[...(seen[grade]||[]),...skills];
   if(key==='boss')skills.length=t;
   const next=i===n-1?[]:i===n-2?[0]:i===0?Array.from({length:wide},(_,k)=>k):
    i===split-1?[gate(j,wide)]:i===split?Array.from({length:late},(_,k)=>k).filter(k=>gate(k,late)===j):[j];
   return {key,skills,next};
  }));
 }
 Object.assign(r,{tier:t,ways,paths:rows,trail:[],route:[],floor:0});
}
function enemyKit(g,key,avoid=[]){
 if(key==='easy')return [];
 const pools={mid:[[0,4,7,8,9,11,12]],elite:[[1,2,4,6,10,11],[0,7,8,9,12]],boss:[[1,2],[4,6,10,11],[0,7,8]]};
 const groups=pools[key]||pools.elite;
 const used=new Set(avoid);
 return shuffle(g,groups.map(pool=>{
  const fresh=pool.filter(id=>!used.has(id));
  return pick(g,fresh.length?fresh:pool);
 }));
}
function rollStarter(g,old=[]){
 const groups=[[4,6,7],[8,9,11,12],[13,14,17,18],null];
 if(packed(g.run,'manual'))groups.push(null,null);
 return groupDeal(g,STARTERS,groups,old);
}
function initTower(g){
 const r=g.run;
 if(!r.phase){
  loot.startRun(g,data.meta.max,shuffle);
  buildLayer(g);
  r.kit=rollStarter(g);
 }
 if(r.phase!=='fight')return;
 const f=FOES[r.foe];
 g.level=f.level;g.ps[1].hand=r.kit.slice();g.ps[2].hand=r.enemy.slice();
 g.ps[1].e=loot.startingEnergy(g);
 g.ps[2].e=r.foe==='boss'?4:3;
 loot.start(g);
}
const enemyDelay=3;
function waitToCast(g){
 const a=g.ps[2];
 if(a.castAt==null)return Math.max(0,(g.run.foe==='boss'?3:2)-a.moves);
 // Old saves reference the action number before it was incremented.
 return a.cooldown??Math.max(0,a.castAt+1+enemyDelay-a.moves);
}
const repeatDelay=key=>key==='boss'?5:['fire','moon'].includes(key)?4:3;
function repeatLeft(g,card){
 const a=g.ps[2];
 if(a.bySkill)return a.bySkill[card]||0;
 if(a.castAt==null)return 0;
 // Recover remaining turns for a V5.1 fight from the public log.
 let elapsed=0;
 for(const m of g.log){
  if(m.continued)continue;
  if(m.p===2&&m.skill>=0&&(m.via??m.skill)===card)return Math.max(0,repeatDelay(g.run.foe)-elapsed);
  if(m.p===2||m.skill===26)elapsed++;
  if(elapsed>=5)break;
 }
 return 0;
}
function skillWait(g,id){return Math.max(waitToCast(g),repeatLeft(g,id))}
function tickEnemy(g,card){
 const enemy=g.ps[2];
 const next={};
 for(const id of enemy.hand){
  const left=card===id?repeatDelay(g.run.foe):repeatLeft(g,id)-1;
  if(left>0)next[id]=left;
 }
 enemy.bySkill=next;
 if(card>=0){enemy.castAt=enemy.moves;enemy.cooldown=enemyDelay}
 else if(enemy.castAt!=null)enemy.cooldown=Math.max(0,waitToCast(g)-1);
}
function restoreEnemy(g){
 if(!tower(g)||!Array.isArray(g.run.enemy))return false;
 const a=g.ps[2];
 if(a.hand.join()===g.run.enemy.join())return false;
 a.hand=g.run.enemy.slice();return true;
}
function finishFight(g,w){
 g.run.borrowed=[...new Set([...(g.run.borrowed||[]),...g.ps[1].hand.filter(i=>!g.run.kit.includes(i))])];
 const r=g.run,f=FOES[r.foe];
 const success=w===1;
 if(success){
  r.wins++;loot.heal(g);
 }else if(w===2)loot.lose(g);
 const final=success&&r.foe==='boss'&&tier(r)===3;
 const player=g.ps[1],effort=Math.min(6,Math.floor(player.moves/2)),craft=Math.min(3,player.casts);
 const technique=Math.min(8,g.caps[1]);
 const base=success?f.xp:0;
 const merit=g.log[0]?.text==='认输'?0:effort+craft+technique;
 const payout=base+merit;
 g.merit=merit;
 g.gained={xp:payout,coins:success?f.coins+(has(g,'purse')?6:0)+(g.bonus||0)+(r.foe==='boss'&&!final?35:0):0};
 r.coins+=g.gained.coins;
 if(final){
  g.cashout={coins:r.coins,xp:Math.floor(r.coins/5)};
  g.gained.xp+=g.cashout.xp;r.coins=0;
 }
 r.xp+=g.gained.xp;
 r.phase=!r.hp||final?'over':'result';
}
function retryBattle(g){
 if(g.run.phase!=='result'||g.winner===1)return null;
 const r=clone(g.run);r.phase='fight';r.attempt++;
 return newGame(7,0,r,undefined,false,g.n,g.steady);
}
function distinctStock(r,offer){
 const held=new Set([...r.kit,...(r.borrowed||[])].map(Number)),names=new Set([...held].map(i=>SKILLS[i]?.[0]));
 return (offer||[]).map(Number).filter(i=>{
  if(i===5||!SKILLS[i]||names.has(SKILLS[i][0]))return false;
  names.add(SKILLS[i][0]);return true;
 });
}
function makeOffer(g){
 const r=g.run,available=distinctStock(r,SKILLS.map((_,i)=>i)).filter(i=>!r.offer?.includes(i)&&(!(i in UNLOCKS)||data.meta.unlocked.includes(i)));
 const specials=available.filter(i=>[1,2,6,16,19,20,21,23,24].includes(i));
 const fresh=available.filter(i=>data.meta.unlocked.includes(i));
 const picks=groupDeal(g,available,[fresh.length&&dice(g)<.4?fresh:specials.length?specials:null,null,null]);
 return shuffle(g,picks);
}
const shopCost=(i,r)=>{
 const base=[1,2,16,20,21,24].includes(i)?35:priceOf({mode:7},i)>=4?26:20;
 return base-(r.items.includes('coupon')?8:0);
};
function enterNode(j){
 const r=G.run,node=r.paths[r.floor]?.[j];
 if(!tower(G)||r.phase!=='map'||!node||!legalNodes(r).includes(j))return;
 (r.trail??=[])[r.floor]=j;
 r.route.push(node.key);r.attempt=1;r.mulligan=0;
 r.foe=FOES[node.key]?node.key:null;r.enemy=node.skills.slice();
 r.phase=r.foe?'fight':node.key;
 if(r.foe){begin(newGame(7,0,clone(r),undefined,false,G.n,G.steady));return}
 if(['shop','chest'].includes(r.phase)){r.offer=makeOffer(G);r.refresh=1}
 else{
  r.refreshed=false;
  r.relics=shuffle(G,relicPool.filter(id=>!r.items.includes(id))).slice(0,r.phase==='relic'?3:2);
 }
 tone(528);tone(790,.22,.13);save();render();
}
function advance(){
 const r=G.run;
 if(r.floor===r.paths.length-1){
  if(r.foe!=='boss'||G.winner!==1||tier(r)>=3)return;
  r.tier=tier(r)+1;buildLayer(G);
 }else r.floor++;
 r.phase='map';r.foe=null;r.offer=[];r.relics=[];r.enemy=[];r.attempt=1;
 begin(newGame(7,0,clone(r),undefined,false,G.n,G.steady));
}
function towerAction(action,v){
 const r=G.run,phase=r.phase;
 if(!tower(G)||view!=='route')return;
 if(action==='roll'&&phase==='map'&&r.mulligan){
  r.mulligan--;r.kit=rollStarter(G,r.kit);save();render();tone(640);return;
 }
 if(action==='node'&&phase==='map'){enterNode(+v);return}
 if(!EVENTS[phase])return;
 let msg='';
 if(action==='relicRoll'&&['rest','relic'].includes(phase)&&r.coins>=refreshFee(r)){
  const other=shuffle(G,relicPool.filter(k=>!r.items.includes(k)&&!r.relics.includes(k)));
  if(!other.length){toast('暂无其他宝物，未扣铜钱');return}
  r.relics=other.concat(r.relics).slice(0,phase==='relic'?3:2);r.coins-=refreshFee(r);r.refreshed=true;
  save();render();tone(640);return;
 }
 if(action==='refresh'&&phase==='shop'&&r.refresh&&r.coins>=8){
  const nextBatch=makeOffer(G);
  if(!nextBatch.length){toast('暂时没有其他招式，未扣铜钱');return}
  r.coins-=8;r.refresh=0;r.offer=nextBatch;save();render();tone(640);return;
 }
 if(action==='learn'&&['shop','chest'].includes(phase)&&distinctStock(r,r.offer).includes(+v)){
  const cost=phase==='shop'?shopCost(+v,r):0;
  if(r.coins<cost||r.kit.includes(+v))return;
  r.coins-=cost;r.kit.push(+v);msg='习得「'+SKILLS[+v][0]+'」';
 }else if(action==='take'&&['rest','relic'].includes(phase)&&relicPool.includes(v)&&r.relics.includes(v)&&!r.items.includes(v)){
  r.items.push(v);msg='获得「'+RELICS[v][0]+'」';
 }else if(action==='heal'&&phase==='rest'&&r.hp<r.max){
  r.hp++;msg='喝完这杯茶，恢复 1 条命';
 }else if(action==='skip'){
  if(phase==='chest'||phase==='relic'){r.coins+=12;msg='折成 12 铜钱'}
 }else return;
 advance();tone(587);tone(784,.18,.09);if(msg)toast(msg);
}
// 长局的临时支援不会加入行囊，对局结束即失效。
const encoreIn=g=>12-g.ps[1].moves%12;
function encore(g){
 const a=g.ps[1],available=[2,6,18].filter(i=>!a.hand.includes(i));
 if(available.length){
  const i=pick(g,available);
  a.hand.unshift(i);g.newCards.push(i);
 }
 a.e=Math.min(8,a.e+2);
}

function newGame(mode=8,level=1,run=freshRun(),seed=Math.floor(Math.random()*4294967296),limited=false,size=9,steady=false){
 useSize(size);
 const g={mode,level,seed,run,n:N,steady:steady===true,limited:limited&&supportsPool(mode),b:POINTS.map(()=>0),turn:1,ps:[null,makePlayer(),makePlayer()],
  rerolls:0,undos:1,last:[],log:[],winner:null,reward:[],newCards:[],effects:[],lastCast:null,passes:0,seals:[],blocked:[],history:['0'.repeat(N*N)],removed:[],caps:[0,0,0],score:null};
 if(tower(g))initTower(g);
 else if(duel(g)){for(const p of [1,2]){g.ps[p].mulligan=1;duelHand(g,p)}}
 else if(g.limited)for(let p of [1,2])deal(g,p,5);
 if(plain(g)){
  g.opening=steady?'asymmetric':'symmetric';
  delete g.steady;
  if(g.opening==='symmetric')skirmish(g);
 }else if(!steadyGame(g))skirmish(g);
 return g;
}
// 对角对称、黑白换位的短兵阵。各组对角归同一方，每子起始恰好两气。
function skirmish(g){
 const corners=N===9?[1,N-3]:[1,5,N-3];
 for(let row0 of corners)for(let col0 of corners){
  const y=row0+(row0===5&&N===13&&col0===10?1:0),x=col0+(col0===5&&N===13&&row0===10?1:0);
  if(N===13&&x===5&&y===5)continue;
  const p=(y*N+x)*2<(N-2)*(N+1)?1:2;
  g.b[point(x,y)]=g.b[point(x+1,y+1)]=p;
  g.b[point(x+1,y)]=g.b[point(x,y+1)]=3-p;
 }
 g.history=[g.b.join('')];
}


function reroll(g){
 if(waiting(g))return false;
 if(duel(g)){
  const a=g.ps[g.turn];if(!a.mulligan||a.moves||g.winner!==null)return false;
  a.mulligan--;duelHand(g,g.turn,a.hand);return true;
 }
 return false;
}
// 一串棋只沿正交方向连通，共同的气只数一次。
function chain(b,k){
 const p=b[k],stones=[k],seen=new Set(stones),libs=new Set();
 for(let j=0;j<stones.length;j++)for(const n of ADJ[stones[j]]){
  if(!b[n])libs.add(n);
  else if(b[n]===p&&!seen.has(n)){seen.add(n);stones.push(n)}
 }
 return {stones,libs,p};
}
function around(b,k,p){
 const seen=new Set(),out=[];
 for(const n of ADJ[k])if(b[n]===p&&!seen.has(n)){
  const c=chain(b,n);for(const s of c.stones)seen.add(s);
  out.push(c);
 }
 return out;
}
const isAtari=c=>c.libs.size===1;
// 旧存档没有 steady 标记，沿用原有目标与回能。
// 经典玩法只选开局。保留两个存档槽及联机布尔字段，旧局不改盘面或胜负目标。
const steadyGame=g=>g.opening?g.opening==='asymmetric':g.steady===true;
const oldClassic=g=>plain(g)&&!g.opening&&Array.isArray(g.b);
const classicName=v=>v?'非对称':'对称';
const slotKey=g=>g.mode+(steadyGame(g)?10:0);
const paceName=g=>oldClassic(g)?'旧局 · 空盘':classicName(steadyGame(g));
const goal=g=>((plain(g)&&!oldClassic(g))||steadyGame(g))?(g.n===9?7:11):(g.n===9?10:15);
const classicRules='经典提子棋和经典人机只选开局阵型。对称开局预置黑白各半的棋子，非对称从空盘开始。两种新局均为 9 路先提 7 子、13 路先提 11 子。预置子不计入提子数。';
const sprint=g=>g.n===9?24:38;
const rush=g=>!steadyGame(g)&&!plain(g)&&g.mode!==6&&g.log.length>=sprint(g);
const edge=k=>Math.min(col(k),row(k),N-1-col(k),N-1-row(k));
const corner=k=>Math.min(col(k),N-1-col(k))<3&&Math.min(row(k),N-1-row(k))<3?(col(k)<3?0:1)+(row(k)<3?0:2):-1;
const stageOf=g=>({b:g.b,keys:[],takes:[],placed:[]});
// 每颗子单独判提、禁自杀和全局同形。整招走完再提交，不消耗无效操作的能量。
// Single-hand restrictions live in blocked. Longer seals tick only on the restricted side's completed turns.
function sealedFor(g,side){
 return (g.seals||[]).filter(s=>s.target===side).flatMap(s=>s.points);
}
function place(g,state,k,p=g.turn){
 if(!Number.isInteger(k)||k<0||k>=g.b.length)return {err:'请点棋盘上的交叉点'};
 if(state.b[k])return {err:'这里已经有棋子'};
 if(g.blocked.includes(k))return {err:sealedFor(g,p).includes(k)?'闭关谢客生效中，请换个落点':'此点本手被封，下手恢复'};
 const b=state.b.slice();b[k]=p;
 const captured=[];
 for(const n of ADJ[k])if(b[n]===3-p){
  const c=chain(b,n);
  if(!c.libs.size)for(const x of c.stones){captured.push(x);b[x]=0}
 }
 const own=chain(b,k);
 if(!own.libs.size)return {err:'这里是禁入点，落子后无气且不能提子'};
 const key=b.join('');
 if(g.history.includes(key)||state.keys.includes(key))return {err:'劫争或全局同形，请先到别处落子'};
 return {b,own,keys:[...state.keys,key],takes:state.takes.concat(captured),placed:[...state.placed,k],captured};
}
// 用公开战报解析实际效果。费用、弃牌和冷却仍归来源牌。
function goEffectOf(g,card,p=g.turn){
 if(card!==12)return card;
 const last=g.log.find(m=>m.p===3-p&&m.skill>=0);
 return last&&SKILLS[last.skill]?last.skill:12;
}
function goSpell(card,i){
 return (card===12&&i!==12?'借招还招 · ':'')+SKILLS[i][0]
}
function goTip(g,card,i){
 if(card!==12)return desc(g,card);
 if(i===12)return randomMode(g)||tower(g)||g.limited?'无可借招式，落一子并抽一张':'无可借招式，落子封四邻一手';
 return i===18?'按小飞形状连下两子':desc(g,i)
}
function steps(g,i){
 if(i===12&&!g.log)return ['按被模仿招式选点'];
 i=goEffectOf(g,i);
 if(i===-2)return [];
 return ({
  0:['提子点'],1:['第一个角','另一个角'],2:['第一子','上下左右的邻点'],3:['撤回的己子','另一个空点'],
  5:['紧贴敌子的空点'],6:['己串最后一气','第二子'],7:['叫吃点'],8:['星位或周围一格'],9:['一二线空点'],
  10:['连接两串的空点','斜邻点'],13:['三线空点'],15:['第一子','第二子'],16:['两枚敌子旁的空点','第二子'],
  18:['第一子','小飞点'],21:['提子点','第二子'],22:['己串最后一气','任选第二子','任选第三子'],24:['第一子','相邻第二子','直线第三子']
 })[i]||['落子点'];
}
function starField(){return [...new Set(STARS.flatMap(area))]}
function stepGo(g,i,k,prev,st){
 i=goEffectOf(g,i);
 const p=g.turn,q=3-p,b=st.b,first=prev[0],n=prev.length;
 if(!Number.isInteger(k)||!ADJ[k])return {err:'请选择交叉点'};
 if(prev.includes(k))return {err:'请另选一点'};
 if(i===3&&!n){
  if(b[k]!==p)return {err:'请先选一颗自己的棋子'};
  const copy=b.slice();copy[k]=0;return {...st,b:copy};
 }
 if(b[k])return {err:'这里已经有棋子'};
 if(i===1&&(corner(k)===-1||n&&corner(k)===corner(first)))return {err:'请选不同角上的 3×3 区域'};
 if(n){
  const dx=Math.abs(col(k)-col(first)),dy=Math.abs(row(k)-row(first));
  if((i===2||i===24&&n===1)&&dx+dy!==1)return {err:'上下左右紧挨着落子'};
  if(i===10&&(dx!==1||dy!==1))return {err:'请在第一子的斜邻落子'};
  if(i===18&&dx*dy!==2)return {err:'小飞需要横二竖一或横一竖二'};
  if(i===24&&n===2&&k!==point(2*col(prev[1])-col(first),2*row(prev[1])-row(first)))return {err:'沿相同的方向再下一子'};
 }else{
  if(i===5&&!ADJ[k].some(x=>b[x]===q))return {err:'要紧贴一枚敌子'};
  if((i===6||i===22)&&!around(b,k,p).some(isAtari))return {err:'请救只剩一气的己串'};
  if(i===8&&!starField().includes(k))return {err:'请落在星位或周围一格'};
  if(i===9&&edge(k)>1)return {err:'只能在一二线上落子'};
  if(i===10&&around(b,k,p).length<2)return {err:'需连接两串分开的己棋'};
  if(i===13&&edge(k)!==2)return {err:'请在第三线上落子'};
  if(i===16&&ADJ[k].filter(s=>b[s]===q).length<2)return {err:'落点必须紧贴至少两枚敌子'};
  if((i===0||i===21)&&!around(b,k,q).some(isAtari))return {err:'请选择能提子的点'};
  if(i===7&&!ADJ[k].some(s=>b[s]===q))return {err:'此处不能叫吃'};
 }
 const r=place(g,st,k);
 if(!r.err&&i===7&&!around(r.b,k,q).some(isAtari))return {err:'要让对方棋串只剩一气'};
 return r;
}
function playThrough(g,i,pts){
 i=goEffectOf(g,i);
 let st=stageOf(g),prev=[];
 for(const k of pts){
  st=stepGo(g,i,k,prev,st);if(st.err)return st;
  prev.push(k);
 }
 return st;
}
function optionsFor(g,i,prev=[]){
 i=goEffectOf(g,i);
 if(!prev.length){
  if(i===3)return POINTS.filter(k=>g.b[k]===g.turn);
  if(i===8)return starField();
  if(i===1)return POINTS.filter(k=>corner(k)!==-1);
  return POINTS;
 }
 const x=col(prev[0]),y=row(prev[0]);
 if(i===2||i===24&&prev.length===1)return ADJ[prev[0]];
 if(i===24)return [point(col(prev[1])*2-x,row(prev[1])*2-y)].filter(k=>k>=0);
 if(i===10)return [-1,1].flatMap(a=>[-1,1].map(b=>point(x+a,y+b))).filter(k=>k>=0);
 if(i===18)return [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]].map(([a,b])=>point(x+a,y+b)).filter(k=>k>=0);
 return POINTS;
}
function finishable(g,i,prev,st){
 i=goEffectOf(g,i);
 if(st.err)return false;
 if(prev.length===steps(g,i).length)return true;
 return optionsFor(g,i,prev).some(k=>finishable(g,i,[...prev,k],stepGo(g,i,k,prev,st)));
}
function validTarget(g,i,k,prev=[]){
 const st=playThrough(g,i,[...prev,k]);
 return finishable(g,i,[...prev,k],st);
}
function requirement(g,i){
 const p=g.turn,a=g.ps[p];
 if(g.winner!==null)return '对局已结束';
 if(tower(g)&&g.run.phase!=='fight')return '尚未开战';
 if(i===-1||i===-2)return '';
 if(tower(g)&&goEffectOf(g,i)===5)return '贴身截气仅限塔外';
 if(!skillList(g,p).includes(i))return '手中没有这张牌';
 if(a.ban)return '本手被禁言，可以落子或虚着';
 if(tower(g)&&p===2&&skillWait(g,i))return '尚未解禁';
 if(duel(g)&&FINISH.includes(goEffectOf(g,i))&&a.moves<3)return '第 4 次行动起才能出这张牌';
 if(g.mode===6){if(a.cd[i])return '还需冷却 '+a.cd[i]+' 手'}
 else{
  if(!tower(g)&&!randomMode(g)&&a.used.includes(i))return '本局已用过';
  if(a.e<cost(g,i))return '还差 '+(cost(g,i)-a.e)+' 点能量';
 }
 if(goEffectOf(g,i)===15&&!g.removed.length)return '对手上手没有提子';
 return '';
}
function why(g,i){
 const reason=requirement(g,i);
 if(reason||i<0)return reason;
 return finishable(g,i,[],stageOf(g))?'':'当前没有合适的'+steps(g,i)[0];
}
const canPlay=(g,i)=>!why(g,i);


function settle(g,w){
 if(g.winner!==null)return;
 g.winner=w;
 g.excess=w?Math.max(0,g.caps[w]-goal(g)):0;
 if(tower(g)){finishFight(g,w);return}
}
function move(g,card,targets=[]){
 const i=goEffectOf(g,card);
 if(requirement(g,card)||steps(g,i).length!==targets.length)return false;
 const p=g.turn,q=3-p,a=g.ps[p],opp=g.ps[q];
 
 let state=playThrough(g,i,targets);if(state.err)return false;
 const [x]=targets;
 const bonus=(pool,random=true)=>{
  const opts=pool.filter(k=>!state.b[k]&&!place(g,state,k).err);
  if(opts.length)state=place(g,state,random?pick(publicRoll(g),opts):opts[0]);
 };
 if(i===11)bonus(POINTS.filter(k=>edge(k)===2));
 if(i===17){bonus(STARS);if(state.placed.length===1)bonus(starField());if(state.placed.length===1)bonus(POINTS)}
 if(i===19&&state.own.libs.size>=4)bonus([...state.own.libs]);
 if(i===20)bonus([N*N-1-x],false);
 // 仅为已验证的普通落子比较落子前后棋形。试算、虚着和预置子都不触发宝物。
 const shape=tower(g)&&p===1&&i===-1?{
  star:STARS.includes(x),
  joined:has(g,'bridge')&&around(g.b,x,p).length>=2,
  atari:has(g,'lasso')&&around(state.b,x,q).some(isAtari),
  rescue:has(g,'needle')&&state.own.libs.size>=2&&around(g.b,x,p).some(isAtari),
  border:edge(x)===0?ADJ[x].filter(k=>!state.b[k]&&edge(k)===0):null,
  liberties:state.own.libs.size,
  invasion:ADJ[x].filter(k=>g.b[k]===q).length>=2,
  eye:has(g,'eye')&&ADJ[x].some(k=>!state.b[k]&&ADJ[k].length===4&&ADJ[k].every(j=>state.b[j]===p))
 }:undefined;
 g.last=state.placed;g.effects=state.placed.concat(state.takes);
 g.b=state.b;g.history.push(...state.keys);g.removed=state.takes;g.caps[p]+=state.takes.length;
 g.seals=(g.seals||[]).map(s=>s.target===p?{...s,left:s.left-1}:s).filter(s=>s.left>0);
 if(i===23)g.seals.push({target:q,left:2,points:ADJ[x].slice()});
 g.blocked=[];g.newCards=[];g.lastCast=i>=0?i:null;
 const gain=n=>a.e=Math.min(8,a.e+n);
 const extra=n=>{if(randomMode(g)||tower(g)||g.limited)g.newCards.push(...draw(g,p,n));else if(g.mode!==6)gain(n)};
 if(i===-1){
  a.stones++;
  if(p===1&&has(g,'shield')&&a.stones%3===0)g.blocked=ADJ[x].filter(k=>g.b[k]===0);
 }else if(i>=0){
  const first=p===1&&!a.casts;
  if(g.mode===6)a.cd[card]=4;
  else{
   a.e-=cost(g,card);
   if(randomMode(g)||tower(g)){
    if(!(tower(g)&&p===2)&&!(first&&has(g,'bell'))&&!(card===18&&g.n===9))a.hand=a.hand.filter(k=>k!==card)
   }else a.used.push(card);
  }
  if(i===7||i===23)opp.ban=3;
  else if(first&&has(g,'silence'))opp.ban=Math.max(1,Number(opp.ban||0));
  if(i===4||i===12&&!randomMode(g)&&!tower(g)&&!g.limited)g.blocked=ADJ[x].filter(k=>g.b[k]===0);
  if(i===0){gain(4);extra(1)}
  if(i===6)gain(2);
  if(i===3||i===8)extra(2);
  if(i===5){const amount=Math.min(opp.e,3);opp.e-=amount;gain(amount)}
  if(i===9){gain(3);a.debt=2}
  if(i===12&&(randomMode(g)||tower(g)||g.limited))extra(1);
  if(i===13)g.bonus=8;
  if(i===14)a.trap=true;

  a.casts++;if(isRun(g)&&p===1)g.run.casts++;
 }
 if(opp.trap){
  if(state.takes.length){opp.e=8;if(!(tower(g)&&q===2)&&!opp.hand.includes(2))opp.hand.unshift(2)}
  opp.trap=false;
 }
 if(tower(g)&&p===2)tickEnemy(g,card);
 if(i!==-2)a.moves++;a.ban=Math.max(0,Number(a.ban||0)-1);
 g.passes=i===-2?g.passes+1:0;
 const label=i===-2?(g.passes===2?'同意数子':'虚着 · 提议数子'):i<0?'落子':goSpell(card,i);
 const cellText=(i===3?'撤 '+pos(x)+' → ':'')+state.placed.map(pos).join('、');
 g.log.unshift({p,text:label,address:cellText+(state.takes.length?' · 提 '+state.takes.length:''),skill:i,...(card===12&&i!==12?{via:12}:{})});
 if(tower(g))loot.trigger(g,p,i,x,shape);
 if(g.caps[p]>=goal(g))settle(g,p);
 else if(g.passes>=2){
  g.counted=true;settle(g,g.caps[1]===g.caps[2]?0:g.caps[1]>g.caps[2]?1:2);
 }
 else{
  if(i!==-2&&tower(g)&&p===1&&encoreIn(g)===12)encore(g);
  if(i!==-2&&randomMode(g)&&a.moves%drawEvery(g,p)===0)extra(1);
  if(g.seals.length)g.blocked=[...new Set(g.blocked.concat(sealedFor(g,q)))];
  g.turn=q;
  if(opp.debt>0)opp.debt--;else if(!plain(g)&&g.mode!==6)opp.e=Math.min(8,opp.e+(rush(g)?2:1));
  opp.cd=opp.cd.map(c=>Math.max(0,c-1));
 }
 return true;
}
function hasMove(g){
 return POINTS.some(k=>!g.b[k]&&!place(g,stageOf(g),k).err);
}

// 对每个候选点统计提子、解救、叫吃及自身气数。电脑从不读取对手手牌。
function moveValue(g,b,k,out,p){
 const d=g.level,lib=out.own.libs.size,evade=around(b,k,p).filter(isAtari).reduce((n,c)=>n+c.stones.length,0);
 const enemy=around(out.b,k,3-p);
 const pressure=enemy.reduce((n,c)=>n+(isAtari(c)?5+Math.min(4,c.stones.length)*1.5:c.libs.size===2?2:.4),0);
 let v=out.captured.length*33+pressure+(lib>1?evade*(d===0?4:14):0)+Math.min(lib,5)*1.1;
 if(out.captured.length+g.caps[p]>=goal(g))v+=4000;
 if(lib===1)v-=Math.min(65,(d===0?3:9)*out.own.stones.length);
 const touch=ADJ[k].filter(j=>b[j]===3-p).length;
 v+=touch*1.4+(edge(k)===2?1:edge(k)===0?-2:0)+(STARS.includes(k)?.9:0);
 if(!touch&&ADJ[k].every(j=>b[j]===p)&&!evade)v-=26;
 if(!touch&&!ADJ[k].some(j=>b[j]===p)){
  const nearby=area(k).some(j=>b[j]===3-p);v+=nearby?2:0;
 }
 return v;
}
function rankGo(g,p){
 const list=[];
 for(const k of POINTS){
  if(g.b[k])continue;
  const out=place(g,stageOf(g),k,p);if(out.err)continue;
  list.push({k,out,v:moveValue(g,g.b,k,out,p)+dice(g)*[7,3,1.4,.45][g.level]});
 }
 return list.sort((a,b)=>b.v-a.v);
}
// 提子型按整手评估。先尝试直接达标，再比较对方下一手能提走的串。
// 搜索只用公开棋盘、己方手牌和对手的提子数。
function huntAI(g){
 const p=g.turn,q=3-p,d=g.level,need=goal(g)-g.caps[p],oppNeed=goal(g)-g.caps[q];
 const bias=[4,2.2,1,.25][d];
 const legal=rankGo(g,p);
 if(!legal.length)return [-2,[]];
 const win=legal.filter(m=>m.out.takes.length>=need).sort((a,b)=>b.out.takes.length-a.out.takes.length)[0];
 if(win)return [-1,[win.k]];
 const late=g.log.length>=(N===9?36:62);
 if(g.passes===1&&!legal.some(m=>m.out.takes.length)&&
  ((late&&g.caps[p]>=g.caps[q])||legal.length<=Math.ceil(N*.6)||g.log.length>=N*N))return [-2,[]];
 const candidates=[];
 function value(st,k,out){
  const lib=out.own.libs.size,chains=around(out.b,k,q);
  let v=out.captured.length*102;
  for(const c of around(st.b,k,p))if(isAtari(c)&&lib>1)v+=Math.min(6,c.stones.length)*35;
  let threats=0;
  for(const c of chains){
   if(c.libs.size===1){threats++;v+=12+Math.min(6,c.stones.length)*5}
   else if(c.libs.size===2)v+=7+c.stones.length;
   else v+=1.4;
  }
  if(threats>1)v+=30;
  if(lib===1)v-=Math.min(92,out.own.stones.length*35);
  else if(lib===2)v-=3;
  if(!chains.length&&!out.captured.length&&area(k).some(j=>st.b[j]===q))v+=2;
  return v+Math.min(4,lib)+dice(g)*bias;
 }
 const first=legal.map(m=>({...m,v:value(stageOf(g),m.k,m.out)})).sort((a,b)=>b.v-a.v);
 for(const m of first)candidates.push({i:-1,ts:[m.k],st:m.out,v:m.v});
 if(!plain(g)&&!g.ps[p].ban)for(const card of skillList(g,p)){
  const i=goEffectOf(g,card);
  if(requirement(g,card)||i===3)continue;
  const count=steps(g,i).length;
  let frontier=[{ts:[],st:stageOf(g),v:0}];
  for(let j=0;j<count;j++){
   const next=[];
   for(const line of frontier){
    const opts=j?optionsFor(g,i,line.ts):first.map(m=>m.k);
    let kept=0;
    for(const k of opts){
     const st=stepGo(g,i,k,line.ts,line.st);if(st.err)continue;
     const v=line.v+value(line.st,k,st);
     next.push({i,card,ts:[...line.ts,k],st,v});
     if(!j&&++kept>=8)break;
    }
   }
   frontier=next.sort((a,b)=>b.v-a.v).slice(0,6);
  }
  for(const line of frontier){
   line.v+=({0:13,4:12,5:7,6:15,7:19,8:4,9:3,11:9,12:6,23:24}[i]||0)-cost(g,card)*1.6;
   candidates.push(line);
  }
 }
 const wins=candidates.filter(m=>m.st.takes.length>=need).sort((a,b)=>b.st.takes.length-a.st.takes.length||b.v-a.v);
 if(wins.length)return [wins[0].card??wins[0].i,wins[0].ts];
 // Each liberty shared by several endangered strings is one possible reply.
 function danger(m){
  const b=m.st.b,seen=new Set(),risks=new Set();
  const block=[4,23].includes(m.i)?ADJ[m.ts[0]]:[];
  for(const k of POINTS)if(b[k]===p&&!seen.has(k)){
   const c=chain(b,k);c.stones.forEach(j=>seen.add(j));
   if(c.libs.size===1)risks.add([...c.libs][0]);
  }
  let result=0;
  const after={...g,b,blocked:block.concat(sealedFor(g,q)),history:g.history.concat(m.st.keys)};
  for(const k of risks){
   const r=place(after,stageOf(after),k,q);
   if(!r.err)result=Math.max(result,r.takes.length>=oppNeed?10000:r.takes.length*[37,72,92,105][d]);
  }
  return result;
 }
 const ordered=candidates.sort((a,b)=>b.v-a.v);
 let best=null;
 for(const m of ordered){
  if(best&&m.v<best.score)break;
  const score=m.v-danger(m);
  if(!best||score>best.score)best={score,m};
 }
 const m=best.m;
 return [m.card??m.i,m.ts];
}
function planAI(g){
 return g.run.aiStyle==='classic'?classicAI(g):huntAI(g);
}

function classicAI(g){
 const p=g.turn,d=g.level,a=g.ps[p],ranked=rankGo(g,p);
 if(!ranked.length)return [-2,[]];
 if(g.passes===1){
  const late=g.log.length>=(g.n===9?36:62);
  const quiet=!g.log.slice(1,9).some(x=>x.address?.includes('提 '));
  const safe=ranked.every(x=>!x.out.captured.length);
  if((late&&quiet&&safe)||g.log.length>=g.n*g.n||ranked.length<=Math.ceil(g.n*.6))return [-2,[]];
 }
 const top=ranked[0];
 if(top.v>2000)return [-1,[top.k]];
 if(!plain(g)&&!a.ban){
  const candidates=skillList(g,p).filter(i=>!requirement(g,i));
  let best=null;
  for(const card of candidates){
   const i=goEffectOf(g,card);
   if([3,13,14,15,16,17,18,19,20,21,22,23,24].includes(i))continue;
   let tries=0;
   for(const m of ranked){
    if(tries>=5||m.v<top.v-15)break;
    const out=stepGo(g,i,m.k,[],stageOf(g));if(out.err)continue;
    tries++;
    const two=steps(g,i).length===2;
    let val=m.v+({0:8,4:4,5:4,7:7,8:3,9:3,11:7,12:4}[i]||0),ts=[m.k];
    if(two){
     let next=-Infinity,k2;
     for(const k of optionsFor(g,i,ts)){
      const out2=stepGo(g,i,k,ts,out);if(out2.err)continue;
      const score=moveValue(g,out.b,k,out2,p);
      if(score>next){next=score;k2=k}
     }
     if(k2===undefined)continue;
     val+=next*.86;ts.push(k2);
    }
    if(!best||best.v<val)best={i:card,v:val,ts};
   }
  }
  const chance=tower(g)?(g.run.foe==='boss'?.66:.5):[.3,.5,.67,.8][d];
  if(best&&best.v>=top.v-2&&(best.v>top.v+23||dice(g)<chance))return [best.i,best.ts];
 }
 if(d===0&&dice(g)<.39)return [-1,[pick(g,ranked.slice(0,8)).k]];
 if(d===1&&dice(g)<.23&&top.v<33)return [-1,[pick(g,ranked.slice(0,4)).k]];
 if(d>=2){
  for(const m of ranked.slice(0,d===2?5:9)){
   const after={...g,b:m.out.b,history:g.history.concat(m.out.keys),blocked:sealedFor(g,3-p)};
   let risk=0;
   for(const k of POINTS){
    if(after.b[k]||!ADJ[k].some(x=>after.b[x]===p))continue;
    const enemy=place(after,stageOf(after),k,3-p);
    if(!enemy.err)risk=Math.max(risk,moveValue(after,after.b,k,enemy,3-p));
   }
   m.safe=m.v-risk*(d===2?.48:.83);
  }
  return [-1,[ranked.filter(m=>m.safe!==undefined).sort((a,b)=>b.safe-a.safe)[0].k]];
 }
 return [-1,[top.k]];
}


// Worker and UI share the exact same rules and seeded random generator.
// The worker only gets a snapshot. Never apply a late reply to a different turn.
if(typeof document==='undefined'){
 self.onmessage=({data:{id,game}})=>{
  if(typeof useSize==='function')useSize(game.n);
  const move=planAI(game);
  self.postMessage({id,move,seed:game.seed});
 };
 return;
}
const engineURL=document.currentScript?.src;
let thinker=null,job=0,watchdog=0;
let threaded=!!engineURL&&typeof Worker==='function'&&(/^https?:$/.test(location.protocol)||
 (location.protocol==='file:'&&window.songyueBoss&&typeof Blob==='function'&&typeof URL.createObjectURL==='function'));
function aiWorker(){
 if(location.protocol!=='file:')return new Worker(engineURL);
 // Use the already loaded rules when local-file workers cannot import scripts.
 const source=new Blob(['(',songyueBoard.toString(),')()'],{type:'text/javascript'});
 const url=URL.createObjectURL(source);
 try{return new Worker(url)}finally{URL.revokeObjectURL(url)}
}
function cancelAI(release=false){
 ++job;
 clearTimeout(watchdog);
 if(release&&thinker){thinker.terminate();thinker=null}
}
function think(commit){
 const id=++job,game=G,ply=G.log.length,seed=G.seed;
 const valid=()=>id===job&&view==='game'&&!dlg.open&&game===G&&G.log.length===ply&&G.seed===seed&&botTurn();
 if(!threaded){commit(planAI(G));return}
 const fallback=()=>{
  if(id!==job)return;
  threaded=false;
  clearTimeout(watchdog);
  if(thinker){thinker.terminate();thinker=null}
  if(valid()){++job;commit(planAI(G))}
 };
 try{
  if(!thinker)thinker=aiWorker();
  thinker.onmessage=({data:result})=>{
   if(result.id!==id||!valid())return;
   if(!Number.isInteger(result.seed))return fallback();
   clearTimeout(watchdog);++job;
   G.seed=result.seed;
   commit(result.move);
  };
  thinker.onerror=e=>{e.preventDefault();fallback()};
  thinker.onmessageerror=fallback;
  watchdog=setTimeout(fallback,window.songyueBoss?12000:1450);
  thinker.postMessage({id,game});
 }catch{fallback()}
}

const $=id=>document.getElementById(id),canvas=$('board');let ctx=null;
const ICONS={globe:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c-7 6-7 14 0 20 7-6 7-14 0-20', tower:'M12 1v3M4 9Q9 8 12 4Q15 8 20 9H4ZM7 9v3m10-3v3M2 15l5-3h10l5 3H2ZM6 15v6m12-6v6M3 21h18m-11 0v-4h4v4',
 shop:'M3 10h18l-2-6H5ZM3 10q2 6 6 0 3 6 6 0 4 6 6 0M5 13v8h14v-8M10 21v-5h4v5',
 chest:'M3 19h18V9q0-4-4-4H7Q3 5 3 9ZM3 11h7m4 0h7m-11-1h4v4h-4zM7 5v14M17 5v14',
 tea:'M3 10h15v4q0 5-5 5H8q-5 0-5-5ZM18 11h1a3 3 0 1 1 0 6h-2M7 7c2-2-2-2 0-4M12 7c2-2-2-2 0-4',
 eye:'M2 12Q12-3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 hide:'M3 3l18 18M6 6Q3 8 2 12q6 9 14 6M10 5q7-1 12 7l-3 4M9 9a4 4 0 0 0 6 6',
 coin:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9h6v6H9Z',
 home:'M3 10l9-7 9 7m-16-1v12h14V9m-9 12v-8h4v8',
 back:'M20 12H4m6-6-6 6 6 6',


 mountain:'M2 19 9 6l4 7 3-5 6 11ZM6.5 11l2.5 2 2-2M15 4h.1',
 cards:'m7 6 10 2-3 14-10-2z M11 5l.7-3 10 2-3 14-2-.4M8 13l2.5-2 1.5 3-2.5 2Z',
 goPair:'M15 9A6.5 6.5 0 1 0 9 15M22 15.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z',
 grid:'M3 3h18v18H3ZM9 3v18M15 3v18M3 9h18M3 15h18',
 cpu:'M6 5h12q1 0 1 1v12q0 1-1 1H6q-1 0-1-1V6q0-1 1-1ZM9 9h6v6H9ZM9 2v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M9 19v3m6-3v3',
 sword:'M4 3l4 1 13 16-1 1L4 7ZM14 19l5-5M3 21l6-6M5 14l5 5M14 8l4-4 3-1-1 4-4 4',
 flame:'M13 2c2 6-6 6-4 11-3-1-3-4-3-4-5 6-1 13 6 13s11-7 6-14c0 2-1 3-2 3 .5-4-1-7-3-9ZM12 14c-1 3-4 4-1 7m2 0c3-2 1-5-1-7',
 bolt:'M14 2 4 14h7l-1 8 10-13h-7Z',
 down:'m6 9 6 6 6-6',arrow:'m9 5 7 7-7 7',
 medal:'M7 3h10v5a5 5 0 0 1-10 0V3ZM7 5H3c0 5 2 6 5 6m9-6h4c0 5-2 6-5 6m-4 2v5m-4 3h8M9 18h6',
 book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
 sound:'M3 9h4l5-4v14l-5-4H3ZM16 8q4 4 0 8m3-11q7 7 0 14',mute:'M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5',
 undo:'M4 4v6h6M4 10a8 8 0 1 1 2 8',
 restart:'M20 5v5h-5m5 0a8 8 0 1 0-2 8',
 dice:'M3 7v4h4M3 11Q7-1 18 6l2 2m1 9v-4h-4m4 0Q17 25 6 18l-2-2',
 gem:'m2 9 5-6h10l5 6-10 12ZM2 9h20M9 3 7 9l5 12 5-12-2-6',
 log:'M5 4a2 2 0 0 1 2-2h12v16a3 3 0 0 0 3 3H6a3 3 0 0 1-3-3v-1h12v1a3 3 0 0 0 3 3M6 17V3M10 7h5m-5 5h5',
 heart:'M12 21 3.7 13a6.1 6.1 0 0 1 8.3-9 6.1 6.1 0 0 1 8.3 9Z',
 crown:'M3 6l5 5 4-8 4 8 5-5-2 11H5ZM6 21h12',
 close:'M5 5l14 14M19 5 5 19',
 time:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
 info:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v5m0-9v.2',
 check:'M4 12l5 5L20 6'
};
const icon=(id,cl='')=>'<svg class="ico '+cl+'" viewBox="0 0 24 24" aria-hidden="true"><path d="'+ICONS[id]+'"/></svg>';
const pic=i=>'<span aria-hidden="true" class="picture sigilArt" style="background-position:'+((i%8)*100/7)+'% '+(Math.floor(i/8)*100/7)+'%"></span>';
const relicPic=k=>loot.picture(k,pic);
const skillPic=i=>pic(28+i);
const stone=p=>'<i class="stone '+(p===2?'white':'')+'"></i>';
const avatar=(i,p)=>'<span class="avatar" style="background-position:'+(i%3)*50+'% '+(i>2?100:0)+'%">'+stone(p)+'</span>';
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const titleOf=g=>tower(g)?chapter(g.run)+' · '+towerName(g):MODES[g.mode][0];
const botTurn=()=>vsAI(G)&&G.turn===2&&G.winner===null;
const hpView=g=>'<span class="hp line" aria-label="剩余 '+g.run.hp+' 条命" title="剩余 '+g.run.hp+' 条命">'+repeat(g.run.max||3,k=>icon('heart',k<g.run.hp?'':'empty'))+'</span>';
const boardSize=1200,offset=72;let space;
const center=k=>[offset+col(k)*space,offset+row(k)*space];
// All game coordinates remain in the original 1200-unit space.
// Allocate the physical buffers only when a match is actually visible.
let backing=null, surfaceSize=0, surfaceGrid=0;
const table=window.SongStoneTable?.mount(canvas,$('stoneStage'),paint,activeFX,effectAudio,toast,{anchored:true});
let useMesh=false;
const pieceSprites=[],shell=$('goShell');
shell?.addEventListener('load',()=>{
 // A slow image decode should not hold up the first turn.
 pieceSprites.length=0;
 if(view==='game'&&ctx)paint();
},{once:true});
function sizeBoard(){
 const rect=canvas.getBoundingClientRect();
 const w=rect.width||Math.min(640,window.innerWidth||640);
 const pixels=Math.min(2400,Math.max(720,Math.ceil(w*Math.max(2,window.devicePixelRatio||1))));
 if(pixels===surfaceSize&&surfaceGrid===N)return;
 surfaceSize=pixels;surfaceGrid=N;
 if(!backing)backing=document.createElement('canvas');
 backing.width=backing.height=canvas.width=canvas.height=pixels;
 ctx=canvas.getContext('2d');
 ctx.setTransform(pixels/boardSize,0,0,pixels/boardSize,0,0);
 pieceSprites.length=0;
 wood();
}
function releaseBoard(){window.inkFX?.stop(true);
 cancelAI(true);table?.release();useMesh=false;
 if(!backing)return;
 canvas.width=canvas.height=backing.width=backing.height=1;
 backing=null;ctx=null;surfaceGrid=surfaceSize=0;pieceSprites.length=0;
}
let resizeTicket=0;
window.addEventListener('resize',()=>{
 if(view!=='game'||resizeTicket)return;
 window.inkFX?.stop(true);
 resizeTicket=requestAnimationFrame(()=>{
  resizeTicket=0;if(view!=='game')return;
  const old=surfaceSize;
  sizeBoard();if(old!==surfaceSize){clearPreview();paint()}
 });
},{passive:true});
function stoneBase(x,y,r,p,k,pose){
 if(useMesh){table.add(k,x,y,p,ctx.globalAlpha,pose);return}
 // One atlas, four grain directions. The 1.4-radius margin includes the contact shadow.
 if(shell?.naturalWidth>0&&shell.naturalHeight===shell.naturalWidth/2){
  const variant=((k*173+Math.floor(k/N)*29)^(k>>>2))&3,slot=3+(p-1)*4+variant;
  const side=r*2.8;
  let tile=pieceSprites[slot];
  if(!tile){
   tile=document.createElement('canvas');
   tile.width=tile.height=Math.ceil(side*surfaceSize/boardSize);
   const c=tile.getContext('2d'),unit=shell.naturalWidth/4;
   c.imageSmoothingQuality='high';
   c.drawImage(shell,variant*unit,(p-1)*unit,unit,unit,0,0,tile.width,tile.height);
   pieceSprites[slot]=tile;
  }
  ctx.drawImage(tile,x-side/2,y-side/2,side,side);return;
 }
 // Keep the original vector fallback for missing or still-loading textures.
 const span=2*r+40;
 let sprite=pieceSprites[p];
 if(!sprite){
  sprite=document.createElement('canvas');sprite.width=sprite.height=Math.ceil(span);
  const c=sprite.getContext('2d'),mid=span/2;
  const grad=c.createRadialGradient(mid-11,mid-13,1,mid,mid,r);
  (p===1?['#676d72','#353d43','#181d22','#090d11','#272626']:['#ffffff','#fffef9','#f9f6ef','#cbc7c0','#eeece5']).forEach((v,i)=>grad.addColorStop([0,.25,.63,.94,1][i],v));
  c.save();c.shadowColor='#341b0da8';c.shadowOffsetY=5;c.shadowBlur=7;circle(c,mid,mid,r,grad);c.restore();
  circle(c,mid,mid,r,p===1?'#080b0c':'#a39884',1.7);
  pieceSprites[p]=sprite;
 }
 ctx.drawImage(sprite,x-span/2,y-span/2);
}

function path(c,x,y,X,Y,color,width=2){
 c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
}
function circle(c,x,y,r,color,stroke=0){
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);
 if(stroke){c.lineWidth=stroke;c.strokeStyle=color;c.stroke()}else{c.fillStyle=color;c.fill()}
}
// 把木纹、线和坐标烘焙到独立画布，指针移动时只重画棋子及选中提示。
function wood(){
 space=(boardSize-offset*2)/(N-1);
 const c=backing.getContext('2d'),W=boardSize;
 c.setTransform(surfaceSize/W,0,0,surfaceSize/W,0,0);
 c.save();c.shadowColor='#5a2707c0';c.shadowBlur=17;c.strokeStyle='#874713';c.lineWidth=7;c.strokeRect(0,0,W,W);c.restore();
 c.lineWidth=2;c.strokeStyle='#874713a3';c.strokeRect(12,12,W-24,W-24);
 c.fillStyle='#553018';c.font='500 23px Georgia,serif';c.textAlign='center';c.textBaseline='middle';
 for(let j=0;j<N;j++){
  const at=offset+j*space,lw=j===0||j===N-1?3:1.8;
  path(c,offset,at,W-offset,at,'#39200ff2',lw);path(c,at,offset,at,W-offset,'#39200ff2',lw);
  for(let side of [35,W-35]){c.fillText(COLS[j],at,side);c.fillText(j+1,side,at+1)}
 }
 const hoshi=classic.active&&N===13?[42,48,84,120,126]:STARS;
 for(let k of hoshi)circle(c,...center(k),N===19?6.6:10,'#2f1b0f');
 for(let i=0;i<4;i++){
  c.save();c.translate(i===1||i===2?W:0,i>=2?W:0);c.rotate(Math.PI*i/2);
  c.translate(12,12);c.scale(.59,.59);c.translate(-12,-12);c.lineWidth=4;c.strokeStyle='#794015c9';c.beginPath();c.moveTo(12,76);c.lineTo(26,76);c.lineTo(26,27);c.lineTo(46,27);c.lineTo(46,45);c.lineTo(36,45);c.lineTo(36,36);c.lineTo(76,36);c.lineTo(76,12);c.stroke();c.restore();
 }
}
function pieceCenter(k){
 const [x,y]=center(k),pose=table?.pose(k,x,y,G.b[k],1);
 return pose?[x+pose.dx*space*.435,y+pose.dy*space*.435]:[x,y];
}
function drawStone(k,p){
 let [x,y]=center(k);const r=space*.435;
 const pose=table?.pose(k,x,y,p,ctx.globalAlpha);
 if(pose){
  x+=pose.dx*r;y+=pose.dy*r;
  if(!useMesh)table.flat(ctx,x,y,r,pose);
 }
 stoneBase(x,y,r,p,k,pose);
 if(!useMesh&&ctx.globalAlpha>=.99)table?.light?.(ctx,x,y,r,p);
 if(pose&&!useMesh)ctx.restore();
 if(G.last.includes(k))circle(ctx,x,y,r*.22,p===1?'#ffd085':'#c04124');
}
let inspect=-1,hintMap=null;
function paint(){
 if(view!=='game')return;
 if(!ctx||surfaceGrid!==N)sizeBoard();
 ctx.clearRect(0,0,boardSize,boardSize);
 useMesh=table?.begin(backing,N,space,G)||false;
 if(!useMesh)ctx.drawImage(backing,0,0,boardSize,boardSize);
 paintMarks();
 if(useMesh)table.finish()
}
function paintClassic(){
 const r=space*.435,score=classic.report,estimate=classic.outlook,checked=new Set();
 if(estimate){
  // 标记落在空点上，落子预览、查气和实子始终在前景。
  const aiming=classic.canAim(),outline=Math.max(2.25,space*.029);
  ctx.save();
  for(const k of POINTS){
   const p=estimate.land[k];
   if(!p||G.b[k]||(aiming&&k===hover))continue;
   const [x,y]=center(k),hollow=estimate.potential[k];
   const a=space*(N===19 ? .17 : .145);
   const ink=p===1?'#142326':'#fffdf3',rim=p===1?'#ffdfaa':'#624825';
   ctx.fillStyle=hollow?'#e8b879':ink;
   ctx.fillRect(x-a,y-a,a*2,a*2);
   ctx.strokeStyle=rim;ctx.lineWidth=hollow?outline*2.6:outline;
   ctx.strokeRect(x-a,y-a,a*2,a*2);
   if(hollow){
    ctx.strokeStyle=ink;ctx.lineWidth=outline*1.65;
    ctx.strokeRect(x-a,y-a,a*2,a*2);
   }
  }
  ctx.restore();
 }
 for(const k of POINTS)if(G.b[k]){
  drawStone(k,G.b[k]);
  if(G.phase==='play'&&!checked.has(k)){
   const c=chain(G.b,k);for(const s of c.stones)checked.add(s);
   if(c.libs.size===1)for(const s of c.stones)circle(ctx,...pieceCenter(s),r*.75,'#ec6036',Math.max(3,space*.05));
  }
  if(G.dead.has(k)){
   const [x,y]=pieceCenter(k),a=r*.61;
   for(const sign of [-1,1])path(ctx,x-a,y-sign*a,x+a,y+sign*a,'#ed5233',r*.16);
  }
 }
 if(score){
  const a=r*.32;
  for(const k of POINTS)if(score.land[k]){
   const [x,y]=center(k);
   ctx.fillStyle=score.land[k]===1?'#152226':'#fffdf0';
   ctx.strokeStyle=score.land[k]===1?'#f4daaa':'#654823';ctx.lineWidth=1.8;
   ctx.fillRect(x-a,y-a,2*a,2*a);ctx.strokeRect(x-a,y-a,2*a,2*a);
  }
  if(G.phase==='score'&&hover>=0)circle(ctx,...center(hover),r,'#07856d',4);
  return;
 }
 if(G.phase!=='play')return;
 if(inspect>=0&&G.b[inspect]){
  const a=chain(G.b,inspect);
  for(const k of a.stones)circle(ctx,...pieceCenter(k),r,'#0a7264',4);
  for(const k of a.libs){circle(ctx,...center(k),r*.35,'#117363');circle(ctx,...center(k),r*.34,'#c2ffe7',3)}
 }
 if(!classic.canAim())return;
 if(classic.hint>=0){
  const [x,y]=center(classic.hint);
  circle(ctx,x,y,r*.76,'#fff4be',r*.22);circle(ctx,x,y,r*.76,'#06766c',r*.13);
  circle(ctx,x,y,r*.17,'#06766c');
 }
 if(hover>=0&&!G.b[hover]){
  ctx.globalAlpha=.55;drawStone(hover,G.turn);ctx.globalAlpha=1;
  if(touchPick)drawTouchRing();
 }else if(hover>=0)circle(ctx,...center(hover),r,'#0a7264',4);
}
function paintMarks(){
 if(classic.active)return paintClassic();
 const r=space*.43,partial=sel>=0&&targets.length?playThrough(G,sel,targets):null;
 const b=partial&&!partial.err?partial.b:G.b;
 const marked=new Set();
 for(const k of POINTS)if(b[k]){
  drawStone(k,b[k]);
  if(!marked.has(k)){
   const c=chain(b,k);
   for(const j of c.stones)marked.add(j);
   if(isAtari(c))for(const j of c.stones)circle(ctx,...pieceCenter(j),r*.77,'#f05a31',Math.max(4,space*.05));
  }
 }
 if(G.winner===null)for(const k of sealedFor(G,3-G.turn)){
  if(!b[k]&&!G.blocked.includes(k))circle(ctx,...center(k),r*.42,'#146861',4);
 }
 for(const k of G.blocked)if(!b[k]&&G.winner===null){
  const [x,y]=center(k),d=r*.42;path(ctx,x-d,y-d,x+d,y+d,'#9f361c',6);path(ctx,x-d,y+d,x+d,y-d,'#9f361c',6);
 }
 if(G.winner!==null)return;
 if(sel<0&&inspect>=0&&b[inspect]){
  const a=chain(b,inspect);
  for(const k of a.stones)circle(ctx,...pieceCenter(k),r+1,'#146861',5);
  for(const k of a.libs){circle(ctx,...center(k),r*.38,'#137568');circle(ctx,...center(k),r*.36,'#bef8df',3)}
 }
 if(botTurn()||waiting(G))return;
 if(sel>=0){
  if(!hintMap){
   hintMap=new Set();
   for(const k of optionsFor(G,sel,targets))if(validTarget(G,sel,k,targets))hintMap.add(k);
  }
  for(const k of hintMap){
   if(b[k])circle(ctx,...pieceCenter(k),r+2,'#ffe995',5);
   else circle(ctx,...center(k),space*.079,'#12625daf');
  }
  for(const k of targets)circle(ctx,...center(k),r,'#ffdc79',5);
 }
 if(hover>=0&&!b[hover]&&(sel>=0?hintMap.has(hover):!place(G,stageOf(G),hover).err)){
  ctx.globalAlpha=.51;drawStone(hover,G.turn);ctx.globalAlpha=1;
  const out=playThrough(G,sel,[...targets,hover]);
  if(!out.err)for(const j of out.captured||[])circle(ctx,...pieceCenter(j),r,'#fc5536',7);
 }
 drawTouchRing();
}
function act(k){
 if(classic.active){
  if(!canAim()||k<0)return;
  if(G.phase==='play'&&G.b[k]){
   inspect=inspect===k?-1:k;
   if(inspect!==-1){const c=chain(G.b,k);toast(owner(c.p)+' · '+c.stones.length+' 子 · '+c.libs.size+' 口气')}
   paint();return;
  }
  classic.play(k);return;
 }
 if(view!=='game'||G.winner!==null||botTurn()||waiting(G)||dlg.open||k<0)return;
 if(sel<0&&G.b[k]){
  inspect=inspect===k?-1:k;
  if(inspect!==-1){const c=chain(G.b,k);toast(owner(c.p)+' · '+c.stones.length+' 子 · '+c.libs.size+' 口气'+(isAtari(c)?' · 被叫吃':''))}
  paint();return;
 }
 if(!validTarget(G,sel,k,targets)){
  if(targets.includes(k)){targets=[];hintMap=null;paint();statusView();return}
  toast(playThrough(G,sel,[...targets,k]).err||'这一步无法完成整招，请换个位置');return;
 }
 const ts=targets.concat(k);
 if(ts.length<steps(G,sel).length){targets=ts;hover=-1;hintMap=null;paint();statusView();tone(500,.085);return}
 execute(sel,ts);
}
function huntSummary(g){
 return (g.counted?'<p class="flavor">双方虚着 · 按提子数结算</p>':'')+(g.extraXP?'<p class="summary">超额提子 '+g.excess+' 枚 · 局外经验 +'+g.extraXP+(tower(g)?'（已计入）':'')+'</p>':'')+'<div class="captureEnd">'+stone(1)+' 黑方提 '+g.caps[1]+' 子　'+stone(2)+' 白方提 '+g.caps[2]+' 子</div>';
}


function stageView(){

 const badge='<span class="huntTag '+(rush(G)?'hot':'')+'">'+paceName(G)+' · '+N+' 路 · 提 '+goal(G)+' 子</span>';
 if(tower(G)){
  $('stage').innerHTML='<button data-do="journey" class="line stageName"><span class="chapter serif">'+chapter(G.run)+'</span><h2>'+towerName(G)+'</h2>'+icon('down')+'</button>'+badge+hpView(G);
  return;
 }
 $('stage').innerHTML= '<div class="line stageName"><span class="chapter serif">'+(vsAI(G)?LEVELS[G.level]:'双人')+'</span><h2>'+MODES[G.mode][0]+'</h2></div>'+badge;
}
function playerView(p){
 let a=G.ps[p],me=G.turn===p&&G.winner===null,ai=p===2&&vsAI(G),face=p===1?0:tower(G)?FOES[G.run.foe].face:vsAI(G)?1+G.level:2;
 let name=G.net?(G.net.my===p?'我方':'好友'):vsAI(G)?ai?(tower(G)?towerName(G):'电脑 · '+LEVELS[G.level]):'我方':'玩家'+NUM[p-1];
 let tag=me?(ai?'思考中':'行动中'):p===1?'黑方':'白方';
 if(tower(G)&&ai&&!me)tag=FOES[G.run.foe].grade+' · 白方';
 if(a.ban)tag='禁言 '+Number(a.ban)+' 回合';else if(a.debt)tag='停回能 '+a.debt;
 return '<div class="player '+(me?'turn':'')+'"><div class="line">'+avatar(face,p)+'<div><strong>'+name+'</strong><small class="'+(me?'turnTag':'')+'">'+(ai?'AI · ':'')+tag+'</small></div></div>'+
 '<div class="hunt '+(goal(G)-G.caps[p]<=3?'nearWin':'')+'"><span>已提 <b>'+G.caps[p]+'</b> / '+goal(G)+'</span><i><em style="width:'+Math.min(100,G.caps[p]*100/goal(G))+'%"></em></i></div>'+
 (plain(G)?'':'<div class="energy" aria-label="能量 '+a.e+' 点">'+icon('bolt')+'<div class="pips">'+repeat(8,j=>'<i class="'+(j<a.e||G.mode===6?'lit':'')+'"></i>')+'</div><span>'+(G.mode===6?'∞':'<b>'+a.e+'</b> / 8')+'</span></div>')+'</div>';
}
function escapeEntry(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
function entries(){
 return G.log.map(({p,text,relics,address},i)=>'<div class="entry"><small>'+(G.log.length-i)+'</small>'+stone(p)+'<span>'+escapeEntry(text)+'</span><small>'+escapeEntry(address)+(relics?'<br><span class="relicNote">'+escapeEntry(relics)+'</span>':'')+'</small></div>').join('')||'<div class="emptylog">'+icon('grid')+'黑方先行，提够目标子数获胜</div>';
}
function cardHTML(i,p){
 let a=G.ps[p],spent=a.used.includes(i)||G.mode===6&&a.cd[i]>0,c=cost(G,i,p);
 const effect=goEffectOf(G,i,p),sealed=duel(G)&&FINISH.includes(effect)&&a.moves<3;
 const tip=(effect!==i?'立即施放「'+SKILLS[effect][0]+'」 · ':'')+goTip(G,i,effect);
 let price=sealed?'<label>4 手起</label>':spent?'<label>'+(G.mode===6?'冷却 '+a.cd[i]:'已用')+'</label>':G.mode===6?'':icon('bolt')+c;
 return '<button data-skill="'+i+'" class="card '+(spent?'spent ':'')+(sealed?'sealed ':'')+(a.e<c&&G.mode!==6?'needEnergy ':'')+(sel===i?'selected':'')+'" aria-pressed="'+(sel===i)+'" title="'+((botTurn()||waiting(G))?'等待对方行动':requirement(G,i)||tip)+'">'+skillPic(i)+'<span class="words"><strong>'+SKILLS[i][0]+'</strong><small>'+tip+'</small></span><span class="cost '+(a.e<c?'low':'')+'">'+price+'</span></button>';
}
function maskHand(){
 visibleHand=false;
 if(privateGame(G)){
  $('toast').classList.remove('show');$('toast').textContent='';
  $('cards').scrollTop=0;
 }
}
function hidePrivate(){
 if(view!=='game'||!privateGame(G)||!visibleHand)return;
 if(modalKind==='confirm'&&dlg.querySelector('.picture'))closeBox();
 clearPick();maskHand();render();
}
function toggleHand(){
 clearPreview(true);
 if(!privateGame(G)||G.winner!==null)return;
 if(visibleHand){hidePrivate();return}
 visibleHand=true;cardsView();reveal();
}
function enemyBar(){
 const el=$('forecast');el.hidden=!tower(G);
 if(!tower(G)){el.innerHTML='';return}
 const a=G.ps[2],left=waitToCast(G),ready=a.hand.filter(i=>!skillWait(G,i));
 const tag=!a.hand.length?'无技能':left&&a.castAt!=null?'冷却 '+left+' 回合':a.ban?'禁言 '+Number(a.ban)+' 回合':left?'再下 '+left+' 手解禁':!ready.length?'单招冷却中':ready.some(i=>cost(G,i,2)<=Math.min(8,a.e+(G.turn===1?1:0)))?'已解禁':'蓄能中';
 el.innerHTML='<span>'+icon('eye')+' 对手明牌 <small>'+tag+'</small>'+icon('arrow')+'</span>'+
 (a.hand.length?'<span class="foeSpells">'+a.hand.map(i=>'<b>'+skillPic(i)+SKILLS[i][0]+(repeatLeft(G,i)?' · '+repeatLeft(G,i)+'回合':'')+'</b>').join('')+'</span>':'');
}
function cardsView(){
 enemyBar();
 let p=G.net?.my||(vsAI(G)?1:G.turn),a=G.ps[p],cards=$('cards');
 const masked=privateGame(G)&&(!visibleHand||G.winner!==null),ids=masked?[]:skillList(G,p);
 const rolls=duel(G)?a.mulligan:G.rerolls;
 const canRoll=!waiting(G)&&!masked&&duel(G)&&!a.moves&&G.winner===null;
 $('handTitle').innerHTML=icon(plain(G)?'log':'cards')+(plain(G)?'对局记录':tower(G)?'我的招式':randomMode(G)?(privateGame(G)?owner(p):'我的')+'手牌':G.limited?'随机招式':'全部招式')+(ids.length?'<small class="count">'+ids.length+'</small>':'');
 $('reroll').hidden=!canRoll;$('reroll').disabled=!rolls;
 $('reroll').innerHTML=icon('dice')+(rolls?'换一批 · '+rolls:'已换牌');
 cards.classList.toggle('many',ids.length>4||tower(G));cards.classList.toggle('history',plain(G));cards.classList.toggle('masked',masked);
 cards.innerHTML=masked?'<div class="privacy">'+cardBacks()+'<strong>'+(G.winner===null?'请交给'+owner(p):'对局结束')+'</strong>'+(G.winner===null?'<button data-do="cover" class="primary">'+stone(p)+' 我是'+owner(p)+'，查看手牌</button><small>也可以直接在棋盘上落子</small>':'<small>双方未用手牌继续保密</small>')+'</div>':
 plain(G)?entries():ids.map(i=>cardHTML(i,p)).join('')||'<div class="emptylog">'+icon('cards')+(tower(G)?'招式用完了，下一战恢复':'暂时没有手牌')+'</div>';
 const foot=G.winner!==null?'本局已结束':plain(G)?'点棋子查气 · 红圈表示只剩一气':tower(G)?'再行动 <b>'+encoreIn(G)+'</b> 次观众救场':randomMode(G)?'再行动 <b>'+nextDraw(G,p)+'</b> 次抽牌':G.mode===6?'每个技能冷却 3 回合':'每种技能每局限用 1 次';
 $('handFoot').innerHTML=icon('time')+'<span>'+foot+'</span>'+(tower(G)?'<button data-do="journey">'+icon('tower')+'路线</button>':privateGame(G)&&!masked?'<button data-do="cover">'+icon('hide')+'收起手牌</button>':duel(G)?'<small>'+icon('hide')+' 双方暗牌</small>':'');
}
function cardBacks(){
 return '<div class="backs">'+repeat(3,()=>'<i>'+icon('cards')+'</i>')+'</div>';
}

function statusView(){
 const last=G.log[0];
 const hint=last&&(G.net&&last.p!==G.net.my||vsAI(G)&&last.p===2||privateGame(G))?'对手'+escapeEntry(last.text)+(last.address?' '+escapeEntry(last.address):''):'点棋子查气 · 红圈只剩一气';
 const ai=botTurn(),done=G.winner!==null,a=G.ps[G.turn],act=G.net?'轮到你':vsAI(G)?'轮到你':'轮到'+owner(G.turn);
 let status=G.net&&netUndo.active()?'正在确认悔棋…':done?G.winner===0?'平局':owner(G.winner)+'获胜':waiting(G)?(connected()?'等待好友落子…':'等待重新连接…'):ai?'对手思考中…':a.ban?'已被禁言，请普通落子':sel>=0?goSpell(sel,goEffectOf(G,sel))+' · 请选择'+steps(G,sel)[targets.length]:'<b>'+act+'</b><small>'+hint+'</small>';
 if(!done&&G.seals?.length){
  const seal=G.seals[G.seals.length-1];
  status+='<br>'+owner(seal.target)+'禁入四邻剩 '+seal.left+' 手';
 }
 const round=1+Math.floor(G.log.reduce((n,m)=>n+(m.continued?0:m.skill===26?2:1),0)/2);
 $('status').innerHTML='<i class="statusDot"></i><span>'+(done?'':'第 '+round+' 回合 · ')+status+'</span>';
 $('passBtn').hidden=done||ai||waiting(G)||sel>=0;
 $('passBtn').textContent=G.passes?'同意数子':tower(G)?'提议数子':'虚着';
 $('passBtn').title=G.passes?'双方各虚一手，立即按已提子数结算':'放弃本手，请对方按提子数结算';
 $('undo').hidden=sel>=0||done;$('cancel').hidden=sel<0;$('resultBtn').hidden=!done;
 $('undo').disabled=G.net?!netUndo.canRequest(G):!undoList.length||isRun(G)&&!G.undos;
 $('undo').innerHTML=icon('undo')+(G.net?'申请悔棋':'悔棋')+(isRun(G)?' '+G.undos:'');
 const climbBtn=$('climbNext'),review=done&&tower(G)&&G.run.phase==='result';
 climbBtn.hidden=!review;
 if(review){
  climbBtn.dataset.do=G.winner===1?'advance':'retry';
  climbBtn.textContent=G.winner===1?'继续爬塔':'再战本关';
 }
 $('restart').hidden=!!G.net||review;$('restart').innerHTML=icon('restart')+'重开';
 $('wood').classList.toggle('busy',ai||done||waiting(G));
}
function render(){
 topBar();
 if(view==='hall'){hallView();return}
 if(view==='route'){routeView();return}
 
 $('players').innerHTML=playerView(1)+playerView(2);
 stageView();statusView();cardsView();
 $('loot').classList.toggle('plain',!isRun(G));
 $('items').innerHTML=isRun(G)?icon('gem')+'宝物'+(G.run.items.length?G.run.items.map(k=>relicPic(k)).join(''):'<small>过关后可选取</small>'):'<small>'+icon('time')+' 第 '+(G.log.length+Number(G.winner===null))+' 手</small>';
 if(tower(G))$('items').innerHTML=icon('gem')+'行囊 <small>'+G.run.kit.length+' 招 · '+G.run.items.length+' 宝物</small>';
 $('items').disabled=!isRun(G);
 $('logBtn').innerHTML=icon('log')+'战报'+icon('arrow');
 $('statsBtn').innerHTML=icon('medal')+'<span>战绩</span>';$('help').innerHTML=icon('book')+'<span>玩法</span>';
 soundView();paint();
}

// 新旧版本保留独立存档，若浏览器能读到旧版，则首次复制其已有棋局和战绩。
const KEY='skillGo.capture.v1';
let memoryOK=true;
function read(key){try{if(window.songSave?.signed)return key===KEY?window.songSave.read(KEY):null;return JSON.parse(localStorage.getItem(key))}catch{return null}}
const usable=g=>g&&MODES[g.mode]&&g.ps?.length===3&&[9,13].includes(g.n)&&g.b?.length===g.n*g.n&&Array.isArray(g.caps)&&Array.isArray(g.run?.items)&&Array.isArray(g.log)&&(!tower(g)||[9,10,11].includes(g.run.paths?.length)&&!!g.run.paths[g.run.floor]);
const ongoing=g=>usable(g)&&(isRun(g)?g.run.hp>0&&g.run.phase!=='over':g.winner===null);
function upgradeGo(g){
 if(!usable(g))return false;
 let changed=false;
 if(!g.run.aiStyle){g.run.aiStyle='classic';changed=true}
 if(!tower(g))return changed;
 const remove=(array,exclude=[])=>{
  if(!array?.includes(5))return;
  const id=[7,4,8,11,9,0,6,10,12,13,14,17,18].find(k=>!array.includes(k)&&!exclude.includes(k));
  if(id==null)array.splice(array.indexOf(5),1);else array[array.indexOf(5)]=id;
  changed=true;
 };
 const r=g.run;
 remove(r.kit);remove(r.borrowed,r.kit);remove(r.offer,[...r.kit,...(r.borrowed||[])]);
 remove(r.enemy);for(const path of r.paths)for(const node of path)remove(node.skills);
 remove(g.ps[1].hand);remove(g.ps[2].hand);
 if(restoreEnemy(g))changed=true;
 return changed;
}
let upgradedSave=false;
function loadData(){
let data=read(KEY);
if(data?.v!==5||!data.slots||!data.stats||!data.meta){
 const old=null,o={},num=k=>Number.isSafeInteger(o[k])&&o[k]>0?o[k]:0;
 data={v:5,slots:{},active:false,last:8,sound:true,stats:{games:num('games'),black:num('black'),white:num('white'),draw:num('draw'),skills:num('skills'),clears:0,runs:0,best:0},
  meta:{xp:0,total:0,max:3,unlocked:[],best:0,clears:0,runs:0}};
 if(old?.v===4&&old.slots&&old.stats){
  upgradedSave=true;Object.assign(data.stats,old.stats);data.sound=old.sound!==false;
  for(const k of Object.keys(old.slots))if(+k<=6&&usable(old.slots[k].g))data.slots[k]=old.slots[k];
  if(usable(data.slots[old.last]?.g))data.last=old.last;
 }
}
if(window.songSave?.signed)Object.assign(data,window.songSave.device?.(KEY)||{});
data.meta.nextRun=supplyIds(data.meta.nextRun);

 if(!usable(data.slots[data.last]?.g))data.last=8;
for(const slot of Object.values(data.slots))for(const g of [slot?.g,slot?.prev])if(upgradeGo(g))upgradedSave=true;
 return data;
}
let data=loadData();
const resume=data.slots[data.last]?.g;
let G=usable(resume)?resume:newGame(8);
let undoList=usable(data.slots[slotKey(G)]?.prev)?[data.slots[slotKey(G)].prev]:[];
let limited=true,visibleHand=false,view='hall';
let sel=-1,targets=[],hover=-1,audio=null,timer=0,toastTimer,decision=null,modalKind='',chosen=G.mode,difficulty=G.level;
const dlg=$('dialog');
dlg.addEventListener('close',()=>{if(!dlg.open)document.documentElement.classList.remove('dialogOpen')});
function save(initial=false){
 if(classic.active){
  // 经典围棋另存棋谱，共用的声音设置仍写入原来的偏好。
  try{if(window.songSave?.signed)window.songSave.write(KEY,data);else localStorage.setItem(KEY,JSON.stringify(data))}catch{}
  return;
 }
 data.active=view!=='hall';
 if(data.active&&G.net){data.room=G}
 else if(data.active){
  data.last=slotKey(G);
  data.slots[slotKey(G)]={g:G,prev:undoList.length?undoList[undoList.length-1]:null};
 }
 try{if(window.songSave?.signed){
   window.songSave.write(KEY,data,initial===true);
   if(!initial&&view==='hall')window.songSave.hall();
  }else localStorage.setItem(KEY,JSON.stringify(data));
  memoryOK=true}
 catch{if(memoryOK)toast('浏览器无法存档，本次进度仅在当前页面保留');memoryOK=false}
}

function toast(s){
 clearTimeout(toastTimer);$('toast').textContent=s;$('toast').classList.add('show');
 toastTimer=setTimeout(()=>$('toast').classList.remove('show'),2200);
}
function soundView(){
 const label=data.sound?'关闭音效':'开启音效';
 $('sound').title=label;$('sound').setAttribute('aria-label',label);$('sound').innerHTML=icon(data.sound?'sound':'mute');
}
function placedStone(){return G.last.some(k=>G.b[k]===1||G.b[k]===2)}
function effectAudio(){
 if(!data.sound||window.songyueBoss?.hidden||document.hidden)return null;
 audio=audio||new (window.AudioContext||window.webkitAudioContext)();
 if(audio.state==='suspended'||audio.state==='interrupted')audio.resume().catch(()=>{});
 return audio;
}
// 开局按钮或开启体感的点击可以解锁音频，传感器事件本身不能。
window.addEventListener('click',()=>{
 if(view==='game'&&audio?.state!=='running')try{effectAudio()}catch{}
},{passive:true});
function tone(n,len=.16,delay=0,kind='sine'){
 try{
  if(!effectAudio())return;
  const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+delay;
  o.type=kind;o.frequency.setValueAtTime(n,t);o.frequency.exponentialRampToValueAtTime(n*.93,t+len);
  v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.075,t+.007);v.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+len+.01);
 }catch{}
}
let spellTimer;
function hideCast(){clearTimeout(spellTimer);$('spellNotice').hidden=true}
function castNotice(p,i){
 if(!SKILLS[i])return;
 const foe=G.net?p!==G.net.my:vsAI(G)&&p===2;
 const who=G.net?(foe?'好友':'我方'):vsAI(G)?(foe?(tower(G)?towerName(G):'电脑'):'我方'):owner(p);
 const box=$('spellNotice'),last=G.log[0];
 hideCast();box.classList.toggle('foe',foe);
 box.innerHTML=skillPic(last.skill)+'<span><small>'+who+' · '+owner(p)+'施法</small><strong>'+goSpell(i,last.skill)+'</strong><span>'+goTip(G,i,last.skill)+'</span>'+(last?.address?'<em>'+escapeEntry(last.address)+'</em>':'')+'</span><b>×</b>';
 box.hidden=false;box.onclick=hideCast;
 spellTimer=setTimeout(hideCast,foe?3600:2300);
}
function flash(html){
 const f=$('fx');f.innerHTML=html;f.classList.remove('flash');void f.offsetWidth;f.classList.add('flash');
}
function reveal(){
 $('cards').classList.remove('drawn');void $('cards').offsetWidth;$('cards').classList.add('drawn');
 tone(528,.13);tone(704,.17,.075);
}
function clearPick(){clearPreview();sel=-1;targets=[];hover=-1;inspect=-1;hintMap=null}
function cancelPick(){
 if(classic.outlook)return classic.toggleEstimate();
 if(classic.active){clearPick();paint();return}
 clearPick();statusView();paint();$('cards').querySelectorAll('.selected').forEach(el=>{el.classList.remove('selected');el.setAttribute('aria-pressed','false')});
}
function schedule(){
 if(classic.active)return classic.schedule();
 clearTimeout(timer);cancelAI();
 if(window.songyueBoss?.hidden)return;
 if(view!=='game'||dlg.open||G.winner!==null||!botTurn())return;
 timer=setTimeout(()=>{
  if(!botTurn()||dlg.open||view!=='game')return;
  think(m=>{
  if(!m||!execute(...m)){
   const k=POINTS.find(k=>!place(G,stageOf(G),k).err);
   if(k===undefined)execute(-2,[]);else execute(-1,[k]);
  }
  });
 },$('spellNotice').hidden?640:2350);
}
function recordResult(){
 if(G.recorded||G.winner===null)return;
 G.recorded=true;
 let s=data.stats,w=G.winner;
 if(G.excess>0&&(G.net?w===G.net.my:!vsAI(G)||w===1)){
  G.extraXP=G.excess;
  if(tower(G)){G.gained.xp+=G.extraXP;G.run.xp+=G.extraXP}
  else{data.meta.xp+=G.extraXP;data.meta.total+=G.extraXP}
 }
 s.games++;s[w===1?'black':w===2?'white':'draw']++;
 if(tower(G)){
  const m=data.meta;
  m.xp+=G.gained.xp;m.total+=G.gained.xp;m.best=Math.max(m.best,G.run.wins);
  if(G.run.phase==='over'){m.runs++;if(cleared(G.run))m.clears++}
 }
}
// 只向绘制层传入公开的对局结果。技能变更前保留一份盘面，便于演示消除与移子。
function activeFX(){return !window.songyueBoss?.hidden && window.inkFX && window.inkEnabled?.() && !document.hidden}
function previousBoard(i){
 return i>=0&&activeFX()?{b:G.b.slice(),shield:G.shield?.slice()}:null;
}
function verdict(){
 if(G.winner===0)return 'draw';
 return (G.net?G.net.my===G.winner:!vsAI(G)||G.winner===1)?'win':'loss';
}
function playScene(before,points=[]){
 if(!activeFX())return 0;
 const last=G.log[0];
 if(!last)return 0;
 const final=G.winner!==null;
 if(!final&&last.skill<0&&!G.removed?.length&&!Number.isInteger(G.changedMark)){
  window.inkFX.stop();return 0
 }
 const conceded=last.text==='认输';
 const finale=final&&G.winner===1&&isRun(G)&&cleared(G.run);
 return window.inkFX.play({
  go:ISGO,n:N,center,space,old:before,i:last.skill,p:last.p,points,
  pieces:G.b,shield:G.shield,mark:G.mark?.k,changed:conceded?null:G.changedMark,
  last:G.last||[],effects:G.effects||[],removed:conceded?[]:G.removed||[],blocked:G.blocked||[],
  line:G.win||[],winner:G.winner,verdict:final?verdict():'',finale,
  climb:tower(G),counted:G.counted,caps:G.caps,excess:G.excess,
  conceded
 });
}
function endEvent(before,points){
 recordResult();save();render();clearTimeout(timer);
 const showTime=playScene(before,points);
 const good=G.winner===1||!vsAI(G)&&G.winner!==0;
 (good?[392,494,587,784]:[392,330,262]).forEach((v,i)=>tone(v,.38,i*.115));
 timer=setTimeout(()=>{if(!dlg.open&&view==='game')results()},showTime||($('spellNotice').hidden?700:3200));
}
function remember(){
 if(isRun(G)&&!G.undos)return;
 undoList.push(clone(G));if(undoList.length>120)undoList.shift();
}
function execute(i,points){
 if(waiting(G)||G.winner!==null)return false;
 const p=G.turn,human=!botTurn();
 if(human&&!G.net)remember();
 const before=previousBoard(i),prior=G.net&&netUndo.snapshot(G);
 if(!move(G,i,points)){if(human&&!G.net&&(!isRun(G)||G.undos))undoList.pop();return false}
 if(G.net){netUndo.remember(G,prior);transmit(i,points)}
 
 if(i!==-2&&G.log[1]?.skill===-2&&vsAI(G)&&p===2)toast('对方选择继续对局');
 clearPick();maskHand();
 if(i===-2&&G.passes===1)toast('已虚着，等待对方回应');
 if(i>=0){
  data.stats.skills++;
  if(!placedStone()){tone(285+i*21,.23);tone(570+i*21,.28,.09)}
  if(G.effects.length&&!activeFX())showLastPoint(true);
  castNotice(p,i);
 }else{
  if(i===-2)tone(420,.10);
  else if(p===2&&vsAI(G))showLastPoint();
 }
 const notice=G.log[0].relics||'';
 if(i!==-2&&tower(G)&&human&&!G.log[0].continued&&G.winner===null&&encoreIn(G)===12){
  $('cards').scrollTop=0;
  toast((notice?notice+'　':'')+'观众救场！回能 2 点'+(G.newCards.length?' · 获得「'+G.newCards.map(k=>SKILLS[k][0]).join('」「')+'」':''));
 }else if(notice)toast(notice);
 else if(G.newCards.length&&human&&vsAI(G))toast('抽到「'+G.newCards.map(k=>SKILLS[k][0]).join('」「')+'」');
 if(i<0&&G.removed.length)flash(stone(p)+'<span>'+owner(p)+'提 '+G.removed.length+' 子<small>已提 '+G.caps[p]+' / '+goal(G)+' 子</small></span>');
 if(G.winner!==null){endEvent(before,points);return true}
 render();save();playScene(before,points);schedule();
 if(!isRun(G)&&randomMode(G))$('cards').scrollTop=0;
 return true;
}
function showLastPoint(spell=false){
 if(!canvas.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 for(const a of (spell?G.effects:G.last)){
 const [x,y]=center(a),ring=document.createElement('span');
 Object.assign(ring.style,{position:'absolute',pointerEvents:'none',border:spell?'3px solid #ffe591':'2px solid #bb481c',boxShadow:spell?'0 0 10px #ea8022,inset 0 0 10px #ea8022':'none',borderRadius:'50%',width:(88/(G.n-1))+'%',aspectRatio:'1',left:(canvas.offsetLeft+canvas.clientWidth*x/1200)+'px',top:(canvas.offsetTop+canvas.clientHeight*y/1200)+'px'});
 $('wood').append(ring);
 ring.animate([{opacity:.9,transform:'translate(-50%,-50%) scale(1)'},{opacity:0,transform:'translate(-50%,-50%) scale(1.8)'}],{duration:620,fill:'both'}).onfinish=()=>ring.remove();
 }
}
function chooseSkill(i){
 if(view!=='game'||dlg.open||G.winner!==null||privateGame(G)&&!visibleHand)return;
 if(botTurn()||waiting(G)){toast('请等待对方行动');return}
 if(sel===i){cancelPick();return}
 const reason=why(G,i);
 if(reason){cancelPick();toast(reason);return}
 cancelPick();
 if(!steps(G,i).length){
  const text=desc(G,i)+(i===9?'。本次实际获得 '+Math.min(8-G.ps[G.turn].e,4)+' 点能量':'');
  confirmBox(SKILLS[i][0],text+'。施法会结束本手。','确认施法',()=>execute(i,[]),false,skillPic(i));
  return;
 }
 sel=i;statusView();paint();
 let b=document.querySelector('[data-skill="'+i+'"]');if(b){b.classList.add('selected');b.setAttribute('aria-pressed','true')}
 tone(570,.08);
 if($('wood').getBoundingClientRect().top<75)$('wood').scrollIntoView({block:'start',behavior:'smooth'});
}

function undo(){
 if(G.net)return netUndo.request();
 window.inkFX?.stop(true);
 hideCast();
 if(!undoList.length||isRun(G)&&!G.undos||G.winner!==null)return;
 clearTimeout(timer);
 const prev=undoList.pop();
 data.stats.skills=Math.max(0,data.stats.skills-G.ps[1].casts-G.ps[2].casts+prev.ps[1].casts+prev.ps[2].casts);
 if(isRun(G))prev.undos=Math.max(0,G.undos-1);
 G=prev;maskHand();
 clearPick();$('fx').classList.remove('flash');render();save();tone(362);schedule();
}
function begin(g,prev=null){window.inkFX?.stop(true);
 hideCast();
 useSize(g.n);chosenStyle=g.run.aiStyle||'hunt';
 if(dlg.open)closeBox();
 view=tower(g)&&!['fight','result','over'].includes(g.run.phase)?'route':'game';
 if(view==='route')releaseBoard();
 visibleHand=false;
 clearTimeout(timer);clearPick();$('fx').classList.remove('flash');$('toast').classList.remove('show');G=g;
 undoList=usable(prev)?[prev]:[];
 $('cards').scrollTop=0;render();save();
 if((randomMode(G)&&!privateGame(G))||(tower(G)&&view==='game'))reveal();
 if(G.winner!==null){if(G.net&&!G.recorded){recordResult();save()}results()}else schedule();
 if(document.body.scrollTop>0)document.body.scrollTop=0;
 if(window.scrollY>45)window.scrollTo(0,0);
}
function openBox(kind,title,body){
 if(classic.active)classic.cancel();
 if(kind==='result'){dlg.dataset.verdict=verdict();window.inkFX?.stop()}
 else delete dlg.dataset.verdict;
 cancelAI();clearPreview(true);
 // 改选阵型、棋盘等设置时保留原来的滚动位置。
 const samePanel=dlg.open&&kind===modalKind&&(kind==='mode'||kind==='netmenu');
 const scroll=samePanel?dlg.scrollTop:0,optionsScroll=samePanel?dlg.querySelector('.setupOptions')?.scrollTop:0;
 clearTimeout(timer);modalKind=kind;dlg.dataset.kind=kind;
 $('content').innerHTML='<button class="close" aria-label="关闭" data-do="close">'+icon('close')+'</button><h2 id="dialogTitle">'+title+'</h2>'+body+(view==='hall'||body.includes('data-do="mode"')?'':'<button class="minor leaveHome" data-do="mode">'+icon('home')+' 返回大厅</button>');
 if(!dlg.open){
  document.documentElement.classList.add('dialogOpen');
  dlg.showModal();
 }
 dlg.scrollTop=scroll;
 if(optionsScroll)dlg.querySelector('.setupOptions').scrollTop=optionsScroll;
}
function closeBox(){
 if(modalKind==='takeback'&&netUndo.prompting())return netUndo.cancel();
 if(modalKind==='netwait'&&!link?.live)stopLink();
 if(dlg.open)dlg.close();
 modalKind='';decision=null;schedule();
}
function confirmBox(title,text,ok,fn,danger=false,art=''){
 decision=fn;
 openBox('confirm',title,art+'<p>'+text+'</p><div class="dialogActions"><button data-do="close">取消</button><button class="'+(danger?'danger':'primary')+'" data-do="confirm">'+ok+'</button></div>');
}
const coins=n=>'<span class="coins">'+icon('coin')+n+'<small> 铜钱</small></span>';
const level=()=>1+Math.floor(data.meta.total/100);
function topBar(){
 document.body.dataset.view=view;
 $('home').title=view==='hall'?'切换棋种':'返回大厅';$('home').setAttribute('aria-label',$('home').title);
 const net=view==='game'&&G.net;
 document.body.classList.toggle('inRoom',!!net);
 $('roomInfo').hidden=!net;
 $('roomInfo').innerHTML=net?'<i></i>'+net.code+' · 我执'+(net.my===1?'黑':'白')+'<small>第 '+net.round+' 局</small>':'';
 $('game').hidden=view!=='game';$('hall').hidden=view!=='hall';$('route').hidden=view!=='route';
 $('mode').hidden=view==='hall';
 $('mode').innerHTML=icon('back')+'返回大厅';
 $('mode').setAttribute('aria-label','返回大厅');
 $('shop').innerHTML=icon('shop')+'<span>局外商店</span>';
 $('statsBtn').innerHTML=icon('medal')+'<span>战绩</span>';$('help').innerHTML=icon('book')+'<span>玩法</span>';
 soundView();
}
function goHome(){
 if(classic.active)return classic.leave();
 hideCast();
 stopLink();
 if(view==='hall'){if(dlg.open)closeBox();return}
 clearTimeout(timer);
 if(dlg.open){dlg.close();modalKind='';decision=null}
 save();
 clearTimeout(timer);clearPick();maskHand();
 $('cards').innerHTML='';$('toast').classList.remove('show');$('fx').classList.remove('flash');
 view='hall';releaseBoard();save();render();document.body.scrollTop=0;window.scrollTo(0,0);
}
function savedInfo(g){
 return (vsAI(g)?styleName(g.run)+' · ':'')+(tower(g)?g.n+' 路 · ':'')+paceName(g)+' · 提 '+goal(g)+' 子 · '+savedProgress(g);
}
function savedProgress(g){
 if(tower(g)){
  const r=g.run,part=r.phase==='fight'?'对战 '+g.log.length+' 手':r.phase==='result'?(g.winner===1?'待前进':'待重试'):EVENTS[r.phase]?.[0]||'选路线';
  return chapter(r)+' · '+r.hp+' 条命 · '+part;
 }

 return g.n+' 路 · '+(vsAI(g)?LEVELS[g.level]+' · ':'')+(g.limited?'随机 5 招 · ':'')+g.log.length+' 手';
}
function saveList(){
 const list=Object.values(data.slots).filter(s=>ongoing(s?.g)).sort((x,y)=>Number(slotKey(y.g)===data.last)-Number(slotKey(x.g)===data.last));
 const note=memoryOK?'不同开局分开保存':'浏览器未开放存储 · 只在本页保留';
 if(!list.length)return memoryOK?'':'<p class="memoryWarn">'+note+'</p>';
 return '<section class="saveBox" aria-label="未完成的进度"><div class="row"><h3>'+icon('time')+'游戏进度</h3><small>'+note+'</small></div><div class="saveScroll">'+
 list.map(({g})=>'<div class="saveSlot"><div class="saveName">'+icon(MODES[g.mode][2])+'<strong>'+MODES[g.mode][0]+'</strong><small>'+savedInfo(g)+'</small></div>'+
 '<div class="saveButtons"><button class="primary" data-resume="'+slotKey(g)+'">继续'+(tower(g)?'爬塔':'对局')+'</button><button class="soft" data-reset="'+slotKey(g)+'">重新开始</button><button class="dropSave" data-drop="'+slotKey(g)+'" aria-label="删除'+MODES[g.mode][0]+'进度">删除</button></div></div>').join('')+'</div></section>';
}

function preferredGame(m){
 const last=data.slots[data.last]?.g,a=data.slots[m]?.g,b=data.slots[m+10]?.g;
 if(last?.mode===m&&ongoing(last))return last;
 if(ongoing(a)||ongoing(b))return ongoing(a)?a:b;
 return last?.mode===m?last:(a||b);
}
function hallView(){
 const major=[5,8,7],minor=[1,2,6];
 const list=saveList();$('hall').classList.toggle('hasSaves',!!list);
 $('hall').innerHTML='<div class="mast"><div class="bigTitle"><h2>技能围棋</h2><i class="seal">提子<br>为王</i></div></div>'+
 roomListing()+list+'<div class="modes">'+major.map(m=>{
  const [name,detail,mark]=MODES[m],game=preferredGame(m);
  return '<button class="feature mode'+m+'" data-mode="'+m+'"><span class="scene"></span><span class="filigree"></span><span class="featureLabel"><span class="sigil">'+icon(mark)+'</span><strong>'+name+'</strong><small>'+detail+'</small></span>'+(ongoing(game)?'<span class="resume">可继续</span>':'')+'</button>';
 }).join('')+'</div><div class="overline otherTitle">更多玩法</div>'+
 '<div class="minorModes">'+minor.map(m=>'<button data-mode="'+m+'" title="'+MODES[m][1]+'">'+icon(MODES[m][2])+MODES[m][0]+(ongoing(preferredGame(m))?'<i></i>':'')+'</button>').join('')+
 '<button id="classicGo" data-do="classic" title="9、13、19 路 · 人机、本地双人">'+icon('goPair')+'经典围棋</button></div>'+
 '<div class="hallFoot"><button data-do="shop">'+icon('shop')+' 局外商店 <span>'+data.meta.xp+' 经验</span></button>'+
 '<small>黑方先手 · 率先提够目标子数获胜</small>'+'</div>';
}
function pacePicker(steady,net,m,n){
 const field=net?'netpace':'pace',fixed=m===0;
 if(plain({mode:m})){
  const button=(v,hint)=>'<button type="button" data-'+field+'="'+Number(v)+'" class="'+(steady===v?'picked':'')+'" aria-pressed="'+(steady===v)+'">'+classicName(v)+'<small>'+hint+'</small></button>';
  return '<h3>开局阵型</h3><div class="pacePicker" role="group" aria-label="开局阵型">'+button(false,'预置黑白各 '+(n===9?8:16)+' 子')+button(true,'空盘开局')+'</div><p class="paceHelp">黑先白后，双方从 0 提开始。'+n+' 路先提 '+goal({mode:m,n,steady})+' 子获胜。</p>';
 }
 const button=v=>'<button type="button" data-'+field+'="'+Number(v)+'" class="'+(steady===v?'picked':'')+'" aria-pressed="'+(steady===v)+'">'+classicName(v)+'<small>'+(v?'空盘':'黑白各 '+(n===9?8:16)+' 子')+' · 提 '+goal({mode:m,n,steady:v})+' 子</small></button>';
 const hint=m===6?'本玩法无能量消耗。':steady?'空盘开局，每次轮到自己恢复 1 能量。':'对称开局，第 '+sprint({n})+' 手后自然回能升至 2 点。';
 return '<h3>开局阵型</h3><div class="pacePicker" role="group" aria-label="开局阵型">'+button(false)+button(true)+'</div><p class="paceHelp">'+hint+'</p>';
}
let chosenStyle='hunt';
const styleName=r=>r?.aiStyle==='classic'?'传统型':'提子型';
function stylePicker(v,live=false){
 const attr=live?'liveai':'styleai';
 return '<h3>电脑下法</h3><div class="pacePicker">'+[['hunt','提子型','抢提子、追击与救串'],['classic','传统型','沿用原版综合判断']].map(([id,title,note])=>'<button data-'+attr+'="'+id+'" class="'+(v===id?'picked':'')+'" aria-pressed="'+(v===id)+'">'+title+'<small>'+note+'</small></button>').join('')+'</div><p class="paceHelp">两种下法都按提子数决胜。对局中可在「玩法」里切换。</p>';
}
function setup(m){
 if(!MODES[m])return;
 const prev=preferredGame(m);
 chosenStyle=prev?.run?.aiStyle||'hunt';chosenSize=prev?.n||9;chosen=m;chosenSteady=prev?steadyGame(prev):true;limited=prev?.limited??true;difficulty=prev?.level??1;
 showSetup();
}
function showSetup(){
 const m=chosen,slot=data.slots[slotKey({mode:m,steady:chosenSteady})]?.g,exists=ongoing(slot);
 let body='<p>'+MODES[m][1]+'</p>';
 if(m===5||m===8)body='<p>双方各抽 5 张暗牌，首手前可换一批。每行动 5 次再抽 1 张，出牌算一手。'+(m===5?'换人时自动藏牌，请交给对方再点开。':'你执黑先手，电脑的手牌保密。')+'</p><div class="summary">'+icon('cards')+' 每方起手各有一招「双角挂」或「长蛇出洞」，第 4 次行动起解禁。</div>';
 if(m===7){
  const list=data.meta.nextRun;
  body='<p>共三层，每层 9–11 关、3–5 条路线。每战恢复全部招式，整趟沿用所选棋盘和开局方式。</p>'+
   '<div class="summary">新旅程 · '+data.meta.max+' 条命 · '+(list.includes('purse')?92:12)+' 铜钱 · 起手 '+(list.includes('manual')?6:4)+' 招<br>'+
   (list.length?'下次新开围棋爬塔自动使用 · '+supplyNames(list)+(exists?'<br>继续旧旅程不会消耗。':''):'战斗赚经验，可到局外商店购买一次性道具。')+'</div>';
 }
 body+=pacePicker(chosenSteady,false,m,chosenSize);
 if(vsAI({mode:m}))body+=stylePicker(chosenStyle);
 if(m!==0){
  body+='<h3>新局棋盘</h3><div id="sizes">'+[9,13].map(n=>'<button class="'+(n===chosenSize?'picked':'')+'" data-size="'+n+'">'+(n===9?'简单':'普通')+' · '+n+'×'+n+'<small>先提 '+goal({mode:m,n,steady:chosenSteady})+' 子获胜</small></button>').join('')+'</div>';
 }else body+='<p class="flavor">9×9 · 先提 '+goal({n:9,steady:chosenSteady})+' 子获胜</p>';
 if([2,4,8].includes(m))body+='<h3>人机难度</h3><div id="levels">'+LEVELS.map((n,j)=>'<button data-level="'+j+'" class="'+(difficulty===j?'picked':'')+'">'+n+'</button>').join('')+'</div>';
 if(supportsPool(m))body+='<h3>新局技能池</h3><div id="pools"><button data-pool="1" class="'+(limited?'picked':'')+'">双方各随机 5 招</button><button data-pool="0" class="'+(!limited?'picked':'')+'">全部招式</button></div><p>本模式不补牌。持续抽牌请选「'+(m===4?'技能人机':'技能竞技')+'」。</p>';
 if(exists)body+='<p class="flavor">已保存 · '+savedInfo(slot)+'</p>';
 openBox('mode',MODES[m][0],'<div class="setupOptions">'+body+'<p id="tapTip">触屏先点预览，再点原位确认。点别处可改选。</p></div>'+'<div class="dialogActions">'+(exists?'<button data-do="continue" class="primary">继续'+(m===7?'爬塔':'对局')+'</button>':'')+'<button class="'+(exists?'':'primary')+'" data-do="new">'+(exists?'重新开始':m===7?'开始新旅程':'开始新局')+'</button></div>');
}
function startNew(m,l,pool=false,size=G.n||9,steady=steadyGame(G)){
 const prev=data.slots[slotKey({mode:m,steady})]?.g,launch=()=>{
  const r={...freshRun(),aiStyle:chosenStyle};
  if(m===7)r.supplies=supplyIds(data.meta.nextRun);
  const next=newGame(m,l,r,undefined,pool,size,steady);
  // 两种开局共用围棋商店，只有确认新开旅程才消耗道具。
  if(m===7)data.meta.nextRun=[];
  begin(next);
 };
 if(ongoing(prev)){
  confirmBox('重新开始？','会替换「'+MODES[m][0]+' · '+paceName(prev)+'」的进度。另一种开局的存档会保留。'+(tower(prev)?'已获得的经验与永久解锁会保留。'+(prev.run.supplies?.length?'当前旅程的限定道具将失效。':'')+(data.meta.nextRun.length?'新旅程将使用「'+supplyNames(data.meta.nextRun)+'」。':''):'其他模式的进度不受影响。'),'确认重新开始',launch,true);
 }else launch();
}
function restart(){
 if(!isRun(G)||!G.run.hp||cleared(G.run)){startNew(G.mode,G.level,G.limited);return}
 openBox('restart','重开选项','<p>'+titleOf(G)+'，剩余 '+G.run.hp+' 条命。</p><div class="dialogActions"><button data-do="fresh" class="danger">'+'重新爬塔'+'</button>'+(G.winner===null?'<button class="primary" data-do="forfeit">本局认输</button>':'<button class="primary" data-do="result">查看结算</button>')+'</div><button data-do="close" class="minor">继续当前进度</button>');
}

function relicView(k,active=false,inBag=false){
 const status=inBag?loot.status(G,k):'';
 const [title,text]=RELICS[k],tag=active?'button':'div';
 return '<'+tag+(active?' data-prize="'+k+'"':'')+' class="opt line">'+relicPic(k)+'<span><strong>'+title+'</strong>'+(status?'<span class="relicStatus">'+status+'</span>':'')+'<small>'+text+'</small></span>'+(active?icon('arrow'):'')+'</'+tag+'>';
}
function results(){
 if(G.winner===null)return;
 if(G.net){netResults();return}
 if(tower(G)){towerResult();return}
 let r=G.run,w=G.winner,title=w===0?'平局':owner(w)+'获胜',body='',action='';
 const recap=huntSummary(G)+'<div class="summary">'+titleOf(G)+' · 共 '+G.log.length+' 手 · 施法 '+(G.ps[1].casts+G.ps[2].casts)+' 次</div>';
 {body=recap;action='<button data-do="fresh" class="primary">再来一局</button>'}
 openBox('result',title,(isRun(G)?huntSummary(G):'')+body+'<div class="dialogActions"><button data-do="close">查看棋盘</button>'+action+'</div>');
}
const skillRow=(i,g=G,quote=false,side=1)=>'<div class="opt line">'+skillPic(i)+'<span><strong>'+SKILLS[i][0]+(g.mode===6?'':' · '+baseCost(g,i,side))+'</strong><small>'+desc(g,i)+'</small>'+(quote?'<em class="quip">「'+SKILLS[i][3]+'」</em>':'')+'</span></div>';
function resources(){
 const r=G.run;
 return '<div class="resources">'+hpView(G)+coins(r.coins)+'<button data-do="bag">'+icon('cards')+' 行囊 · '+r.kit.length+' 招 '+icon('arrow')+'</button></div>';
}
function road(){
 const r=G.run;
 const centerX=(i,k)=>100*(k+.5)/r.paths[i].length;
 const name={fire:'将军',moon:'仙子',easy:'小童',mid:'剑客',boss:'首领',shop:'商店',relic:'藏宝阁',rest:'茶馆',chest:'宝箱'};
 let html='<div class="trailMap"><div class="mapLegend">'+(r.ways?r.ways+' 条路线':'旧版路线')+' · '+r.paths.length+' 关　<span>金色可选</span> · <b>青色已走</b></div>';
 r.paths.forEach((nodes,i)=>{
  const selected=r.trail?.[i]??nodes.findIndex(v=>v.key===r.route[i]);
  html+='<div class="trailRow"><small>'+String(i+1).padStart(2,'0')+'</small>';
  nodes.forEach(({key},k)=>{
   const open=i===r.floor&&selected<0&&legalNodes(r).includes(k);
   const f=FOES[key],text=key==='boss'?foeName(r,key):name[key];
   html+='<span class="'+(selected===k?'visited':open?'choiceNow':i<=r.floor?'muted':'')+'">'+icon(f?(key==='boss'?'crown':'sword'):EVENTS[key][2])+text+'</span>';
  });
  html+='</div>';
  if(i===r.paths.length-1)return;
  html+='<svg class="links" viewBox="0 0 100 14" preserveAspectRatio="none">';
  nodes.forEach((node,k)=>{
   for(const j of node.next||r.paths[i+1].map((_,j)=>j)){
    const live=selected===k&&(r.trail?.[i+1]==null||r.trail[i+1]===j);
    html+='<line vector-effect="non-scaling-stroke" x1="'+centerX(i,k)+'" y1="0" x2="'+centerX(i+1,j)+'" y2="14" stroke="'+(live?'#77d6ac':'#907b51')+'" stroke-width="'+(live?2:1.2)+'"/>';
   }
  });
  html+='</svg>';
 });
 return html+'</div>';
}
function routePreview(r,j){
 if(legalNodes(r).length<2||!r.ways)return '';
 const names=[];let i=r.floor;
 while(names.length<2&&i<r.paths.length-1){
  const edges=r.paths[i][j].next;
  if(edges.length!==1){names.push('岔路');break}
  j=edges[0];const k=r.paths[++i][j].key;
  names.push(foeName(r,k)||EVENTS[k][0]);
 }
 return names.length?'<small class="ahead">前方 · '+names.join(' → ')+'</small>':'';
}
function routeChoices(r){
 const pre=r.floor===0&&tier(r)===1;
 const heading=pre?'本次起手招式':'随身招式';
 return '<div class="row"><h3>'+icon('cards')+heading+'</h3>'+(pre?'<button class="soft" data-act="roll" '+(r.mulligan?'':'disabled')+'>'+icon('dice')+(r.mulligan?'换一批 · '+r.mulligan:'已换牌')+'</button>':'<button class="soft" data-do="bag">查看详情</button>')+'</div>'+
 (pre&&r.supplies?.length?'<div class="provisions">'+icon('chest')+' 本次已启用 · '+supplyNames(r.supplies)+(packed(r,'treasure')?'<br>奇珍匣开出 · '+r.items.map(k=>RELICS[k][0]).join('、'):'')+'</div>':'')+
 (pre?'<div class="shortList">'+r.kit.map(i=>skillRow(i)).join('')+'</div>':'<div class="chips">'+r.kit.map(i=>'<span>'+skillPic(i)+SKILLS[i][0]+'</span>').join('')+'</div>')+
 '<h3>'+icon('tower')+(r.floor===r.paths.length-1?'首领战':pre?'第一战':'选择去处')+'</h3>'+
 r.paths[r.floor].map(({key,skills},j)=>{
  if(!legalNodes(r).includes(j))return '';
  const f=FOES[key],e=EVENTS[key];
  const tag=f?f.grade+' · '+foeName(r,key):e[0],desc=f?(skills.length?'明牌 · '+skills.map(i=>SKILLS[i][0]).join('、'):'只会下棋，没有技能'):e[1];
  return '<div class="choice"><button data-node="'+j+'">'+(f?avatar(f.face,2):pic(({rest:60,chest:61,shop:62,relic:53})[key]))+
  '<span><strong>'+tag+'</strong><small>'+desc+'</small>'+routePreview(r,j)+(f?'<small class="earn">'+(key==='boss'&&tier(r)<3?'35 铜钱 · ':f.coins?f.coins+' 铜钱 · ':'')+f.xp+' 基础经验</small>':'')+'</span><b>'+(f?'迎战':'进入')+icon('arrow')+'</b></button>'+(f&&skills.length?'<button data-view="'+j+'">'+icon('eye')+' 查看对手招式</button>':'')+'</div>';
 }).join('')+'<small>'+(pre?'每战恢复所有招式。战败后若还有生命，可原地再战。':'根据地图连线选择下一关，战斗另计表现经验。')+'</small>';
}
function eventView(r){
 if(r.phase==='shop'||r.phase==='chest'){
  const clean=distinctStock(r,r.offer);
  if(clean.length!==r.offer?.length)r.offer=makeOffer(G);
 }
 const fee=refreshFee(r);
 const freshRelic=relicPool.some(k=>!r.items.includes(k)&&!r.relics?.includes(k));
 const shop=r.phase==='shop',rest=r.phase==='rest',learn=shop||r.phase==='chest';
 return '<div class="row"><h3>'+icon(EVENTS[r.phase][2])+EVENTS[r.phase][0]+'</h3>'+(!learn?'<button class="soft" data-act="relicRoll" '+(r.coins<fee||!freshRelic?'disabled':'')+'>'+icon('dice')+(freshRelic?(fee?'刷新 · 8 铜钱':'免费刷新'):'无新宝物')+'</button>':shop?'<button class="soft" data-act="refresh" '+(!r.refresh||r.coins<8?'disabled':'')+'>'+icon('dice')+(r.refresh?'刷新 · 8 铜钱':'已刷新')+'</button>':'')+'</div>'+
 '<p>'+(learn&&!r.offer.length?'本次可用的新招式已领完，可直接离开。':learn?(shop?(r.items.includes('coupon')?'折桂签生效 · 每招已减 8 铜钱。可买一招或跳过。':'选购一招，或留下铜钱继续登塔。'):'任选一招带走，也可将宝箱折成铜钱。'):!r.relics.length?'宝物已集齐，可离开。':'选一项带走，宝物在本次登塔中持续生效。')+'</p><div class="stack">'+
 (learn?r.offer.map(i=>{
  const fee=shop?shopCost(i,r):0;
  return '<button class="opt line" data-act="learn" data-val="'+i+'" '+(r.coins<fee?'disabled':'')+'>'+skillPic(i)+'<span><strong>'+SKILLS[i][0]+' · '+baseCost(G,i)+' 能量</strong><small>'+desc(G,i)+'</small></span><b>'+(shop?coins(fee):'习得')+'</b></button>';
 }).join(''):(rest?'<button class="opt line" data-act="heal" '+(r.hp>=r.max?'disabled':'')+'>'+pic(60)+'<span><strong>再续一杯</strong><small>'+(r.hp>=r.max?'生命已满':'恢复 1 条命')+'</small></span></button>':'')+
 r.relics.map(k=>'<button class="opt line" data-act="take" data-val="'+k+'">'+relicPic(k)+'<span><strong>'+RELICS[k][0]+'</strong><small>'+RELICS[k][1]+'</small></span>'+icon('arrow')+'</button>').join(''))+
 '</div><button class="soft leave" data-act="skip">'+(shop?'不买了，离开':rest?'跳过休整':'跳过，获得 12 铜钱')+icon('arrow')+'</button>';
}
function routeView(){
 const r=G.run;
 $('route').innerHTML='<div class="routeHeader"><h2>'+icon('tower')+' 奇妙爬塔 <small>'+tier(r)+' / 3 层 · '+(r.floor+1)+' / '+r.paths.length+' 关</small></h2>'+resources()+'</div><div class="travel"><aside class="panel"><div class="row"><h3>登塔路线</h3><small>已胜 '+r.wins+' 战</small></div>'+road()+'<div class="row"><small>已入账 · '+r.xp+' 经验</small><button data-do="fresh">'+icon('restart')+'重开</button></div></aside><section class="panel">'+(r.phase==='map'?routeChoices(r):eventView(r))+'</section></div><button class="soft mobileRoad" data-do="journey">'+icon('tower')+' 查看路线 · '+tier(r)+' / 3 层 · '+(r.ways||'多')+' 条路线</button>';
}
function showBag(){
 if(!tower(G))return;
 const r=G.run;
 openBox('bag','随身行囊','<p>'+r.hp+' / '+r.max+' 条命 · '+r.coins+' 铜钱 · 本次获得 '+r.xp+' 经验</p>'+(r.supplies?.length?'<h3>本次旅程限定</h3><div class="stack">'+supplyIds(r.supplies).map(k=>supplyRow(k,r)).join('')+'</div>':'')+'<h3>招式 · 每战恢复</h3><div class="stack">'+r.kit.map(i=>skillRow(i)).join('')+'</div><h3>宝物 · 持续生效</h3><div class="stack">'+(r.items.map(k=>relicView(k,false,true)+(k==='phoenix'&&r.featherUsed?'<small>本趟已触发，羽毛已耗尽</small>':'')).join('')||'<p>前往藏宝阁或山间茶馆寻找宝物。</p>')+'</div>');
}
function previewEnemy(j){
 if(!tower(G))return;
 const n=G.run.paths[G.run.floor][j];if(!n||!FOES[n.key])return;
 foeInfo(n.key,n.skills);
}
function foeInfo(key,skills,live=false){
 const f=FOES[key],boss=key==='boss',a=G.ps[2];
 openBox('enemy',foeName(G.run,key)+' · '+f.grade,'<p>电脑下法 · '+styleName(G.run)+'　棋力 · '+LEVELS[f.level]+(live?'　当前能量 '+a.e+' / 8':'')+'</p><p>'+
 (!skills.length?'这位小童只会普通落子。':'对手第 '+(boss?4:3)+' 次行动起可施法，所有招式用后保留，共享 3 回合冷却。同一招冷却 '+repeatDelay(key)+' 回合，两者同时计时。冷却结束仍需满足能量与落点条件。')+
 (['fire','moon'].includes(key)?'注意对方的两张明牌。':'')+'</p><div class="relicopts">'+skills.map(i=>'<div>'+skillRow(i,G,false,2)+(live&&repeatLeft(G,i)?'<small>本招还需冷却 '+repeatLeft(G,i)+' 回合</small>':'')+'</div>').join('')+'</div>'+(live&&skills.length?'<p>'+(waitToCast(G)?(a.castAt==null?'首次施法还需行动 '+waitToCast(G)+' 次':'全套招式冷却剩余 '+waitToCast(G)+' 回合'):'共享冷却已结束')+'</p>':''));
}
function towerResult(){
 const r=G.run,over=r.phase==='over',win=G.winner===1,clear=cleared(r);
 const title=clear?'登顶成功！':!r.hp?'本次旅程结束':win?'击败了'+towerName(G):G.winner===0?'平局，再来一盘':G.wardSaved?'护心灯生效，本层首次战败不扣命':G.revived?'涅槃羽护住了最后一条命':'惜败，失去一条命';
 const msg=over?'本次共赢下 '+r.wins+' 战，获得 '+r.xp+' 经验。解锁与经验会保留。':win?'带着全部招式与宝物，前往第 '+(r.foe==='boss'?(tier(r)+1)+' 层':(r.floor+2)+' 关')+'。':'重试保留招式、宝物和本次旅程道具。下局初始能量 '+loot.startingEnergy(G,r.attempt+1)+' / 8。';
 openBox('result',title,huntSummary(G)+'<div class="line resultInfo">'+hpView(G)+'<span>+'+G.gained.xp+' 经验'+(G.merit?'（含表现 '+G.merit+'）':'')+(G.gained.coins?'　+'+G.gained.coins+' 铜钱'+(has(G,'purse')?'（含聚宝盆 +6）':''):'')+(G.healed?'　+'+G.healed+' 条命'+(G.drumHeal?'（凯旋鼓 +1）':''):'')+'</span></div>'+(G.merit?'<p class="flavor">表现经验已入账 · 行动 +'+Math.min(6,Math.floor(G.ps[1].moves/2))+' · 施法 +'+Math.min(3,G.ps[1].casts)+' · 提子 +'+(G.merit-Math.min(6,Math.floor(G.ps[1].moves/2))-Math.min(3,G.ps[1].casts))+'</p>':'')+(G.cashout?'<p class="summary">通关结余 '+G.cashout.coins+' 铜钱，折合 '+G.cashout.xp+' 经验（已计入）</p>':'')+'<p class="flavor">'+msg+'</p><p>'+titleOf(G)+' · 共 '+G.log.length+' 手 · 我方施法 '+G.ps[1].casts+' 次</p>'+
 '<div class="dialogActions">'+(over?'<button data-do="shop">局外商店</button><button class="primary" data-do="fresh">重新爬塔</button>':'<button data-do="close">查看棋盘</button><button class="primary" data-do="'+(win?'advance':'retry')+'">'+(win?'继续爬塔':'再战本关')+'</button>')+'</div><button class="minor" data-do="mode">返回大厅</button>');
}

const supplyRow=(k,r)=>loot.supplyRow(k,r,data.meta,icon);
function showShop(message='',tab){
 const top=modalKind==='shop'&&dlg.open&&message&&typeof message==='string'?dlg.scrollTop:0;
 openBox('shop','局外商店',loot.shopView(data.meta,UNLOCKS,{pic,skillPic,icon},message,tab));
 if(top)dlg.scrollTop=top;
}
function buy(k){
 if(modalKind!=='shop'||!dlg.open)return;
 const result=loot.purchase(data.meta,UNLOCKS,k);
 if(!result)return;
 save();if(view==='hall')hallView();tone(660);tone(880,.2,.1);
 showShop(...result);
}

function showJourney(){
 if(tower(G)){
  openBox('map','登塔路线',resources()+road()+ (G.run.foe?'<button class="minor" data-do="enemy">查看本关对手</button>':''));
  return;
 }

}
function showStats(){
 const s=data.stats,nums=(a,b)=>'<div class="nums">'+a.map((v,i)=>'<div><strong>'+v+'</strong><small>'+b[i]+'</small></div>').join('')+'</div>';
 openBox('stats','生涯战绩','<h3>奇妙爬塔</h3>'+nums([data.meta.best,data.meta.clears,data.meta.total],['最多胜场','成功登顶','累计经验'])+'<h3>全部模式</h3>'+nums([s.black,s.white,s.draw],['黑方获胜','白方获胜','平局'])+'<div class="summary">累计对局 '+s.games+' 局　·　双方施法 '+s.skills+' 次'+(s.skills>=10?'<br>已达成「法术学徒」':'')+'</div><p>'+(memoryOK?'各模式自动保存在本机。换设备前请点「存档与同步」，确认已上传或导出备份。':'浏览器未允许本地存储，关闭页面后进度会丢失。')+'</p>');
}
const bookIds=g=>tower(g)?SKILLS.map((_,i)=>i).filter(i=>i!==5):IDS.filter(i=>g.mode!==6||i!==9);
function showHelp(){
 const game=view!=='hall';
 const m=game?G.mode:8;
 const intro=game&&plain(G)?'<p><strong>本局 · '+paceName(G)+' · '+G.n+' 路先提 '+goal(G)+' 子</strong></p><p>'+classicRules+' 黑先白后，只比提子。点棋子查气，堵住一串棋的最后一气即可提走。禁止自杀和全局同形。连续两手虚着按提子数结算，同数为和棋。超提每子奖励 1 点局外经验。</p>':'<p>'+(game?'<strong>本局 · '+paceName(G)+' · '+G.n+' 路先提 '+goal(G)+' 子</strong><br>':'')+classicRules+' 其他玩法的非对称模式下，简单 9 路先提 7 子，普通 13 路先提 11 子。对称模式下，分别先提 10 子和 15 子。黑先白后，不比地盘。技能竞技、技能人机和爬塔，对称开局摆对称阵，非对称开局为空盘。神仙打架也可以选择阵型。贴身截气不进塔，9 路小飞双翼可重复用。点任意棋子查看整串的气，红圈表示只剩一气。</p><p>上下左右相连的同色棋为一串，紧邻的空点是气。堵完最后一气就提走整串。禁止自杀和全局同形，劫争须先在别处行棋。多子招式逐颗判定，整招结算后达标即胜。轮到你时可点「虚着」，爬塔点「提议数子」。连续两手虚着立即比较双方提子数，同数为和棋。电脑在中后盘平静时接受，继续落子代表拒绝。超出提子目标时，胜方每超 1 子得 1 点局外经验。</p><p>非对称模式全程每回合自然回能 1 点。对称模式在 9 路第 24 手、13 路第 38 手后改为自然回能 2 点。神仙打架不消耗能量。青绿色点提示技能可落位置，红叉表示本手封锁。</p>';
 const section=(h,p)=>'<h3>'+h+'</h3><p>'+p+'</p>';
 const dark=section('技能竞技 · 技能人机','各自随机抽 5 张牌，首手前可换一批。用完弃掉，每行动 5 次补 1 张。双方起手各有一张强牌，自己的第 4 次行动起才能使用。双方手牌保密，已出过的招式可在战报中查看。同屏时请在换人后再查看手牌。');
 const climb=section('奇妙爬塔','三层地图，每层 9–11 关，3–5 条路线。顺着连线前进，击败第三层首领登顶。藏宝阁三选一，茶馆二选一。每次刷新宝物花 8 铜钱，持有如意算盘时每处首次刷新免费。临时借牌仅本战有效，基础牌已齐时不再补发。默认起手 4 招，第一战前可换一批。围棋局外商店的「一次性道具」适用于两种阵型和棋盘尺寸。只在下次新开的围棋爬塔使用，继续旧档不消耗，重试与换层保留效果。在行囊里可查看本次道具。玩家的一般招式每战限用一次，临时借来的招式只在当局有效。借招还招会当场施放对手最近的招式，按原招选点，基础消耗 2 能量，不额外落子。对手技能随机生成并公开，同关重试不换招。怪物施法后保留技能，全部招式共享 3 回合冷却。同一招在精英怪手中冷却 4 回合，首领冷却 5 回合，两种冷却同时计时。9 路的「小飞双翼」打出后保留。')+
 '<p>观众救场 · 每行动 12 次，回复 2 点能量，从「长蛇出洞」「绝处逢生」「小飞双翼」中随机借一招。若三招都在手里，就只回能量。</p><p>输棋通常扣一条命，平局不扣命。护心灯每层可免去一次扣命，最后一条命优先用护心灯，再用涅槃羽。原地再战时，初始能量每次增加 1 点，最多加 2 点，总能量上限 8。每战能悔棋一次，持回梦枕可悔两次。每战根据胜负、施法和棋局表现发经验，直接计入局外商店。主动认输不计。</p>'+
 '<p>登顶后每 5 枚剩余铜钱折合 1 点局外经验。岔路处可选择去向。宝箱和商店随机给出三招，可选一招或跳过。铜钱只供本次登塔使用。局外商店可用经验解锁新招、增加初始生命，或购买一次性道具。累计每 100 经验升一级。</p>';
 const old=['','两人同屏对弈，轮流落子。','你执黑先手，可以在开局时选择电脑难度。','两人同屏轮流行动，每招限用一次。','你执黑先手，双方每招限用一次。','','无限能量，不含沿边摆摊。每次施法后，再行动 3 次才能重用。'];
 const catalog=loot.catalogue(relicView);
 const details=game?(tower(G)?climb+catalog:duel(G)?dark:section(MODES[m][0],old[m]+(supportsPool(m)?(G.limited?'双方各随机获得 5 招，不补牌。':'双方均可使用全部招式。'):''))):dark+climb+catalog;
 const index=g=>{const ids=bookIds(g);return '<details><summary>'+MODES[g.mode][0]+' · 技能图鉴 · '+ids.length+' 招</summary><div class="stack">'+ids.map(i=>skillRow(i,g,true)).join('')+'</div></details>'};
 openBox('help','玩法说明 <small class="release">v6.9.1</small>',(!game?section('经典围棋','在「更多玩法」里点「经典围棋」，选择人机或本地双人。9、13、19 路都从空盘开始，黑先白后。点「形势」查看占地，实心方块表示围空，空心方块表示潜力，未定空点留白。双方连续虚着后点棋串标死子，双方确认或继续下。活子和围空各计 1 点，白贴 7.5 点。进度仅在本机保存。')+'<h3>提子赛</h3>':'')+(game&&vsAI(G)?stylePicker(G.run.aiStyle||'hunt',true):'')+intro+details+(!game||!plain(G)?section('落子与施法','双方各行动一手为一个回合。连落多子只算一手。点击技能，按提示在棋盘选点，再点技能或按 Esc 取消。技能落子也须遵守提子和禁入规则。')+(m===6?'':'<p>闪电数字为能量消耗。通常初始 3 点，换手时接手方恢复 1 点，最多 8 点。非对称模式不会提高自然回能。禁言持续 3 个己方回合，期间可普通落子或虚着。锁魂链单独触发只封一手。</p>')+(game?index(G):index({mode:5})+index({mode:7})):'')+
 section('好友联机','要和好友下经典围棋，在大厅点「好友联机」，再选右下角的「经典围棋」。房主选好玩法和路数后建房，把邀请链接或 7 位房间码发给好友。对局中点「申请悔棋」，经对方同意后退回你上次行动前，之后的应手也会撤回。拒绝、关闭或超时都保留原局面。两人同意再战后自动换先手。返回大厅会断开连接，先由房主重连房间，好友再用原设备重连。')+section('棋子动效','开启特效后，移动鼠标或轻轻倾斜手机时只有光影变化，剧烈晃动才会带动棋子并触发沙沙声。手机如显示「开启体感」，请点按并允许访问运动与方向。晃动只改变显示，实际落点不变。系统的减少动态效果会停用此功能。')+section('进度与操作','点顶部「返回大厅」保存离开。大厅列出未完成的进度，可直接继续或重新开始。同一玩法的两种开局分别存档。手机先点交叉点预览，再点同一点确认。点别处改选，按「取消预览」清除。多步技能逐点确认。鼠标单击落子，也可用方向键移动，回车落子。结算后不能悔棋。换设备可用「存档与同步」迁移进度。')+'<hr><small>技能围棋 · 提子为王　松月棋社</small>');
}
function showEnemy(){
 if(tower(G)&&G.run.foe)return foeInfo(G.run.foe,G.run.enemy,true);

}

// 房间信令只负责找到对手。只同步公开棋步，两端分别持有自己的暗牌和抽牌序列。
const NETGAME='go',ISGO=NETGAME==='go',VERSION='qipan-540-'+NETGAME;
// 经典围棋只在配对时使用此编号，不传入技能棋引擎。
const CLASSIC=9,roomModes=[5,1,6,CLASSIC];
let weiSize=9;
const hostSize=()=>roomMode===CLASSIC?weiSize:roomSize;
let link=null,roomMode=5,roomSize=9,roomSteady=true,peerLoading=null;
const codes='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const freshCode=(length=7)=>Array.from(crypto.getRandomValues(new Uint8Array(length)),v=>codes[v%32]).join('');
const goodCode=c=>typeof c==='string'&&/^[A-HJ-NP-Z2-9]{7}$/.test(c);
const goodToken=t=>typeof t==='string'&&/^[A-HJ-NP-Z2-9]{16}$/.test(t);
const goodRoom=g=>usable(g)&&g.net&&goodCode(g.net.code)&&goodToken(g.net.id)&&Array.isArray(g.net.moves);
const connected=()=>!!(link?.live&&link.conn?.open);
const waiting=g=>!!g.net&&(!connected()||netUndo.active()||g.net.my!==g.turn);
const netUndo=window.createOnlineUndo({
 game:()=>G,connected,sendNet,freshCode,goodToken,save,toast,linkError,stats:()=>data.stats,
 busy:()=>dlg.open||!!document.querySelector('#cloudBox[open]'),
 refresh:()=>{clearPreview();render()},
 show:(outgoing,n)=>{
  const entry=G.log[n-1];
  const moveName=entry?escapeEntry(entry.text+(entry.address?' · '+entry.address:'')):'上一次操作';
  const text=outgoing?'等待对方同意。':'好友想退回上次操作前。';
  const note=outgoing?'同意后由你重新行动。':'30 秒内未同意，棋局保持不变。';
  const actions=outgoing?'<button data-do="close">撤回申请</button>':
   '<button data-do="close">拒绝</button><button data-do="agreeUndo" class="primary">同意悔棋</button>';
  openBox('takeback',outgoing?'已申请悔棋':'好友申请悔棋','<p>'+text+'将撤销最近 '+n+' 次操作，双方棋盘和资源同步恢复。</p>'+
   '<div class="summary">从这一步起撤销<br><b>'+moveName+'</b></div><p>'+note+'</p><div class="dialogActions">'+actions+'</div>');
 },
 hide:()=>{if(modalKind==='takeback')closeBox()},
 restored:previous=>{
  window.inkFX?.stop(true);hideCast();clearPick();maskHand();
  $('fx').classList.remove('flash');
  G=previous;render();save();tone(362);
 }
});
const publicRoll=g=>g.net?{seed:(g.net.roll+Math.imul(g.net.moves.length+1,2654435761))>>>0}:g;
const roomModeName=m=>({[CLASSIC]:'经典围棋',1:'经典提子棋',3:'旧版双人',5:'技能竞技',6:'神仙打架'})[m];
const roomSubtitle=(m,n,steady)=>m===CLASSIC?'经典围棋 · '+n+' 路 · 白贴 7.5 点':roomModeName(m)+' · '+paceName({mode:m,steady})+' · '+n+' 路 · 提 '+goal({mode:m,n,steady})+' 子';
function roomListing(){
 const g=data.room;
 return '<section class="onlineStrip"><button data-do="online" class="playNet">'+icon('globe')+' 好友联机 '+icon('arrow')+'</button>'+
 (goodRoom(g)?'<button class="roomResume" data-do="reconnect">'+icon('restart')+' '+(g.winner===null?'继续联机':'重返房间')+' · '+g.net.code+'</button><button class="dropRoom" data-drop-room="1">删除房间</button>':'<small>创建房间，邀请好友在线对弈</small>')+'</section>';
}
function hostOptions(){
 if(roomMode===CLASSIC){
  return '<h3>棋盘大小</h3><div id="sizes" class="weiSizes">'+
   window.ClassicGo.sizes.map((n,i)=>'<button data-netsize="'+n+'" aria-pressed="'+(n===weiSize)+'" class="'+(n===weiSize?'picked':'')+'">'+n+' 路<small>'+['小盘练习','中盘对局','全盘对弈'][i]+'</small></button>').join('')+
   '</div><p class="weiRules">空盘开局，房主首局执黑，白贴 7.5 点。双方连续虚着后标记死子，按活子和围空计分。</p>';
 }
 return pacePicker(roomSteady,true,roomMode,roomSize)+
  '<div id="sizes">'+[9,13].map(n=>'<button data-netsize="'+n+'" class="'+(roomSize===n?'picked':'')+'">'+(n===9?'简单':'普通')+' · '+n+' 路<small>先提 '+goal({mode:roomMode,n,steady:roomSteady})+' 子</small></button>').join('')+'</div>';
}
function netMenu(prefill='',invited=false){
 const wei=classic.savedRoom();
 const config='<p>'+(invited?'已填入好友的房间码，点击「加入房间」即可。棋盘和模式由房主决定。':'房主选择玩法和棋盘。加入好友的房间只需输入房间码，玩法和路数自动匹配。')+'</p><div class="roomOptions" '+(invited?'hidden':'')+'>'+
 '<div class="netChoices" role="group" aria-label="联机玩法">'+roomModes.map(m=>'<button class="'+(m===roomMode?'picked':'')+'" aria-pressed="'+(m===roomMode)+'" data-netmode="'+m+'">'+roomModeName(m)+'</button>').join('')+'</div>'+
 hostOptions()+'<button data-do="host" class="primary netWide">创建房间</button></div><hr>'+
 '<div class="joinRow"><input id="roomInput" maxlength="7" autocorrect="off" spellcheck="false" autocomplete="off" autocapitalize="characters" placeholder="输入 7 位房间码" aria-label="房间码"><button class="soft" data-do="join">加入房间</button></div><p id="netNote" role="status"></p>'+
 (goodRoom(data.room)?'<button class="minor" data-do="reconnect">重连'+roomModeName(data.room.mode)+' · '+data.room.net.code+'</button>':'')+
 (wei?'<button class="minor" data-do="reconnectClassic">重连经典围棋 · '+wei.game.n+' 路 · '+wei.code+'</button>':'')+
 '<p class="netTip">房间码通过 PeerJS 配对。双方需保持联网。房间服务不可用时，可手动直连。</p><button class="minor manualEntry" data-do="direct">手动直连 · 交换邀请和回信</button>';
 openBox('netmenu','围棋 · 好友联机',config);
 const field=$('roomInput');
 if(field){
  field.value=prefill;
  field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();joinRoom()}};
 }
}
function joinRoom(){enterOnline(false,$('roomInput').value.trim().toUpperCase())}
function getPeer(){
 if(window.Peer||window.peerjs?.Peer)return Promise.resolve(window.Peer||window.peerjs.Peer);
 if(peerLoading)return peerLoading;
 peerLoading=new Promise((resolve,reject)=>{
  const urls=['https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js','https://cdnjs.cloudflare.com/ajax/libs/peerjs/1.5.5/peerjs.min.js','https://unpkg.com/peerjs@1.5.5/dist/peerjs.min.js'];
  function load(){
   if(window.Peer||window.peerjs?.Peer)return resolve(window.Peer||window.peerjs.Peer);
   if(!urls.length)return reject(new Error('无法下载联机组件，请检查网络后重试。'));
   const tag=document.createElement('script');tag.src=urls.shift();tag.async=true;tag.referrerPolicy='no-referrer';
   const t=setTimeout(next,4400);
   function next(){clearTimeout(t);tag.onerror=tag.onload=null;tag.remove();load()}
   tag.onload=()=>{clearTimeout(t);if(window.Peer||window.peerjs?.Peer)resolve(window.Peer||window.peerjs.Peer);else next()};
   tag.onerror=next;document.head.appendChild(tag);
  }
  load();
 }).catch(e=>{peerLoading=null;throw e});
 return peerLoading;
}
function stopLink(){
 netUndo.reset();
 const ctx=link;link=null;
 if(!ctx)return;
 clearTimeout(ctx.timeout);clearInterval(ctx.heartbeat);
 try{ctx.conn?.close()}catch{}try{ctx.peer?.destroy()}catch{}try{ctx.pc?.close()}catch{}
}
function linkError(message){
 const id=link?.code;
 stopLink();
 if(classic.active)return classic.disconnected(message);
 if(view==='game'&&G.net){clearPick();clearTimeout(timer);render()}
 openBox('netfail','联机已暂停','<p>'+message+'</p><p>房主先进入房间，另一方再加入。若网络不支持直连，可换用手机热点。</p>'+
 (view==='hall'?'<button class="primary netWide" data-do="direct">改用手动直连</button>':'')+
 '<div class="dialogActions"><button data-do="'+(view==='hall'?'online':'mode')+'">'+(view==='hall'?'联机大厅':'返回大厅')+'</button>'+
 (goodRoom(data.room)&&data.room.net.code===id?'<button class="primary" data-do="reconnect">重连房间</button>':'')+'</div>');
}
function sendNet(m){
 try{if(link?.conn?.open){link.conn.send(m);return true}}catch{}
 return false;
}
function inviteText(code){
 if(typeof location!=='undefined'&&/^https?:$/.test(location.protocol))return location.href.split('#')[0]+'#room='+code;
 return code;
}
async function copyRoom(){
 if(!link)return;
 const text=inviteText(link.code),status=$('copyStatus'),el=$('invite');
 try{await navigator.clipboard.writeText(text);status.textContent='已复制，发给好友即可。'}
 catch{if(el){el.hidden=false;el.value=text;el.select()}status.textContent='请手动复制上方内容。'}
}
function roomWait(ctx,msg){
 const code=ctx.code;
 openBox('netwait',ctx.host?'等待好友加入':'加入好友房间','<div class="roomCode">'+code+'</div><p id="netNote" role="status">'+msg+'</p>'+
 (ctx.host?'<div class="summary">'+roomSubtitle(ctx.mode,ctx.n,ctx.steady)+'</div><button class="primary netWide" data-do="copyInvite">'+(inviteText(code)===code?'复制房间码':'复制邀请链接')+'</button><input id="invite" hidden readonly><p id="copyStatus"></p>':'')+
 (classic.active?'':'<button class="minor" data-do="direct">改用手动直连</button>')+'<button class="minor" data-do="close">取消连接</button>');
}
function enterOnline(host,code,reuse=false){
 if(!goodCode(code)){const el=$('netNote');if(el)el.textContent='房间码应为 7 位字母或数字。';return}
 const old=data.room,wei=classic.savedRoom();
 if(!host&&wei?.code===code)return resumeClassic(wei);
 if(host&&roomMode===CLASSIC)return launchPeer(true,code);
 if(goodRoom(old)&&old.net.code===code){if(old.net.manual){resumeRoom();return}reuse=true}
 const start=()=>launchPeer(host,code,reuse?old:null);
 if(!reuse&&goodRoom(old)&&old.winner===null){
  confirmBox('换一个房间？','若加入其他技能或提子房间，将替换上次同类联机进度。经典围棋与本地对局单独保存。','继续',start,true);
 }else start();
}
function resumeRoom(){
 if(!goodRoom(data.room))return;
 const g=data.room;if(g.net.manual){if(g.net.host)directStart(true,true);else acceptInvitation();return}launchPeer(g.net.host,g.net.code,g);
}
function resumeClassic(wei=classic.savedRoom()){
 if(!wei)return;
 roomMode=CLASSIC;weiSize=wei.game.n;
 if(wei.manual)return wei.host?directStart(true,true,wei):acceptInvitation();
 launchPeer(wei.host,wei.code,null,wei);
}
function connection(host,code,old,wei,manual){
 stopLink();
 return link={host:old?old.net.host:host,code,manual,old,wei,mode:wei?CLASSIC:old?.mode??roomMode,
  n:wei?.game.n||old?.n||hostSize(),steady:old?steadyGame(old):roomSteady,
  guest:wei?.token||old?.net.guest||freshCode(16),live:false,ready:false,other:false,lastSeen:Date.now()};
}
async function launchPeer(host,code,old=null,wei=null){
 const ctx=connection(host,code,old,wei,false);
 roomWait(ctx,'正在连接配对服务…');
 const fail=m=>{if(link===ctx)linkError(m)};
 try{
  const PeerJS=await getPeer();if(link!==ctx)return;
  const peerName=VERSION+'-'+code;
  const peer=ctx.peer=new PeerJS(ctx.host?peerName:VERSION+'-guest-'+freshCode(16),{secure:true,debug:0});
  ctx.timeout=setTimeout(()=>fail('配对服务连接超时，请稍后重试。'),24000);
  peer.on('error',e=>{
   if(link!==ctx)return;
   if(ctx.live&&ctx.conn?.open&&['network','disconnected','socket-closed','server-error'].includes(e.type))return;
   fail(({ 'unavailable-id':'房间码已被占用。若刚离开房间，请稍候几秒重连。','peer-unavailable':'没找到房间，请检查房间码、游戏版本和房主状态。','browser-incompatible':'请改用支持 WebRTC 的浏览器。'})[e.type]||'无法连接对手或配对服务。');
  });
  peer.on('open',()=>{
   if(link!==ctx)return;
   clearTimeout(ctx.timeout);
   if(ctx.host){$('netNote').textContent='房间已创建，请把房间码或链接发给好友。';return}
   $('netNote').textContent='正在与房主建立直连…';
   bindConnection(ctx,peer.connect(peerName,{reliable:true,serialization:'json'}));
  });
  peer.on('connection',conn=>{
   if(link!==ctx||!ctx.host||ctx.conn){conn.on('open',()=>conn.close());return}
   bindConnection(ctx,conn);
  });
 }catch{fail('联机组件加载失败。请确认已联网，并允许加载 PeerJS。')}
}
function bindConnection(ctx,conn){
 ctx.conn=conn;ctx.timeout=setTimeout(()=>{if(link===ctx&&!ctx.live)linkError('连接超时，可能是网络限制了点对点连接。')},ctx.manual?240000:22000);
 conn.on('open',()=>{
  if(link!==ctx)return;
  if(!ctx.host)sendNet({t:'join',v:VERSION,classic:true,guest:ctx.guest,id:ctx.old?.net.id||'',count:ctx.old?.net.moves.length||0,...netUndo.hello(ctx.old)});
 });
 conn.on('data',msg=>{
  if(link!==ctx)return;
  ctx.lastSeen=Date.now();
  try{netReceive(ctx,msg)}catch{if(link===ctx)linkError('收到无法识别的棋局数据，已保留当前进度。')}
 });
 const gone=()=>{if(link===ctx)linkError('连接已断开。已保存最后收到的棋步。')};
 conn.on('close',gone);conn.on('error',gone);
}
function makeMatch(ctx,info){
 const g=newGame(info.mode,1,freshRun(),undefined,false,info.n,info.steady);
 g.net={host:ctx.host,manual:!!ctx.manual,code:ctx.code,id:info.id,guest:ctx.guest,round:info.round,roll:info.roll,my:(ctx.host===(info.round%2===1))?1:2,moves:[]};
 const other=g.ps[3-g.net.my];other.hand=[];other.bag=[];other.mulligan=0;
 return g;
}
function matchInfo(ctx,round){
 return {id:freshCode(16),round,mode:ctx.mode,n:ctx.n,steady:ctx.steady,roll:crypto.getRandomValues(new Uint32Array(1))[0]};
}
function startHeartbeat(ctx){
 clearTimeout(ctx.timeout);ctx.live=true;ctx.ready=false;ctx.other=false;ctx.lastSeen=Date.now();
 clearInterval(ctx.heartbeat);
 ctx.heartbeat=setInterval(()=>{
  if(ctx!==link||!ctx.live)return;
  if(Date.now()-ctx.lastSeen>80000||!sendNet({t:'ping'}))linkError('好友暂时离线，双方可从大厅重连。');
 },12000);
}
function showMatch(ctx,g){
 startHeartbeat(ctx);
 begin(g);toast('房间 '+ctx.code+' · 你执'+(g.net.my===1?'黑，先行':'白，后行'));
}
function remoteMove(g,m){
 const q=3-g.net.my;
 if(!m||g.turn!==q||!Number.isInteger(m.i)||m.i< (ISGO?-2:-1)||m.i>12||!Array.isArray(m.a)||m.a.length>3||m.a.some(k=>!Number.isInteger(k)||k<0||k>=g.b.length))return false;
 const prior=netUndo.snapshot(g),opp=g.ps[q];
 if(duel(g)&&m.i>=0)opp.hand=[m.i];
 const ok=move(g,m.i,m.a);
 opp.hand=[];opp.bag=[];
 if(ok){netUndo.remember(g,prior);g.net.moves.push({i:m.i,a:m.a})}
 return ok;
}
function transmit(i,a){
 const e={i,a:a.slice()};G.net.moves.push(e);
 const msg={t:'step',id:G.net.id,branch:netUndo.branch(G),count:G.net.moves.length,e};
 if(!sendNet(msg))setTimeout(()=>{if(link&&G.net?.id===msg.id)linkError('棋步暂未送达，请重连同步。')},0);
}
function syncPeer(ctx,g,count,event){
 if(!Number.isSafeInteger(count)||count<0||Math.abs(g.net.moves.length-count)>1)return false;
 if(count>g.net.moves.length){
  if(ISGO)useSize(g.n);
  if(!remoteMove(g,event))return false;
  if(event.i>=0)data.stats.skills++;
 }
 return true;
}
function startClassic(ctx,first){
 ctx.isClassic=true;
 startHeartbeat(ctx);
 classic.startRoom(ctx,first);
}
function netReceive(ctx,m){
 if(!m||typeof m!=='object'||m.t==='ping')return;
 if(ctx.isClassic){
  if(m.t==='classic'&&m.v===VERSION)classic.receive(m.payload);
  return;
 }
 if(!ctx.host&&!ctx.live&&m.t==='classic'&&m.v===VERSION){
  if(ctx.old||m.payload?.type!=='state')return linkError('房间类型与原进度不匹配。');
  return startClassic(ctx,m.payload);
 }
 if(m.t==='no')return linkError('房间已有玩家，或双方存档不匹配。请用原设备重连，或创建新房间。');
 if(!ctx.live&&ctx.host&&m.t==='join'){
  if(ctx.mode===CLASSIC){
   if(m.classic!==true||m.v!==VERSION||m.id||!goodToken(m.guest)||(ctx.wei&&ctx.wei.token!==m.guest)){
    sendNet({t:'no'});return;
   }
   ctx.guest=m.guest;
   return startClassic(ctx);
  }
  const old=ctx.old;
  if(m.v!==VERSION||!goodToken(m.guest)||old&&(old.net.guest!==m.guest||old.net.id!==m.id)||!old&&m.id){
   sendNet({t:'no'});return;
  }
  ctx.guest=m.guest;
  const sync=netUndo.reconcile(old?clone(old):makeMatch(ctx,matchInfo(ctx,1)),m);
  if(!sync){sendNet({t:'no'});return}
  const g=sync.g,z=g.net;
  sendNet({t:'start',v:VERSION,...netUndo.hello(g),mode:g.mode,n:g.n||9,steady:steadyGame(g),id:z.id,roll:z.roll,round:z.round,count:z.moves.length,event:z.moves[z.moves.length-1]});
  showMatch(ctx,g);return;
 }
 if(m.t==='start'&&!ctx.host&&m.v===VERSION&&goodToken(m.id)&&[1,3,5,6].includes(m.mode)&&[9,13].includes(m.n)&&typeof m.steady==='boolean'&&Number.isSafeInteger(m.roll)&&Number.isSafeInteger(m.round)&&m.round>0){
  if(ctx.wei||classic.active)return linkError('房主已更换棋局，请重新加入。');
  if(ctx.live&&(!ctx.ready||G.winner===null||m.round!==G.net.round+1))return;
  ctx.mode=m.mode;ctx.n=m.n;ctx.steady=m.steady;
  const old=!ctx.live&&ctx.old;
  if(old&&(old.net.id!==m.id||old.mode!==m.mode||old.n!==m.n||steadyGame(old)!==m.steady))return linkError('房主已更换棋局，请新建房间。');
  const sync=netUndo.reconcile(old?clone(old):makeMatch(ctx,m),m);
  if(!sync||!syncPeer(ctx,sync.g,sync.count,m.event))return linkError('双方进度不一致，请新建房间。');
  const g=sync.g;
  if(g.net.moves.length>sync.count)sendNet({t:'step',id:g.net.id,branch:netUndo.branch(g),count:g.net.moves.length,e:g.net.moves[g.net.moves.length-1]});
  showMatch(ctx,g);return;
 }
 if(!ctx.live||!G.net||m.id!==G.net.id)return;
 if(typeof m.t==='string'&&m.t.startsWith('undo'))return netUndo.receive(m);
 if(m.t==='step'){
  if(m.branch!==netUndo.branch(G)||m.count<=G.net.moves.length)return;
  // 申请和对方的新棋步交错到达时，以已落下的新棋步为准。
  if(netUndo.active()){
   netUndo.cancel('棋局已变化，请重新申请');
   if(link!==ctx)return;
  }
  const before=previousBoard(m.e?.i);
  if(m.count!==G.net.moves.length+1||!remoteMove(G,m.e))return linkError('收到不合法的棋步，已停止同步。');
  clearPick();if(!placedStone())tone(630,.12);
  if(m.e.i>=0){data.stats.skills++;castNotice(3-G.net.my,m.e.i)}
  if(G.effects.length&&!activeFX())showLastPoint(true);
  if(m.e.i===-2)toast('好友已虚着，可选择同意数子');
  if(m.e.i<0&&G.removed.length)flash(stone(3-G.net.my)+'好友提 '+G.removed.length+' 子');
  if(G.winner!==null){if(dlg.open)closeBox();endEvent(before,m.e.a)}else{render();save();playScene(before,m.e.a)}
 }else if(m.t==='again'&&G.winner!==null){
  ctx.other=true;
  if(ctx.host&&ctx.ready)return startRematch();
  if(dlg.open&&modalKind==='result')results();else toast('好友想再来一局');
 }
}
function startRematch(){
 if(!link?.host||!link.ready||!link.other)return;
 const info=matchInfo(link,G.net.round+1);
 if(sendNet({...info,t:'start',v:VERSION,branch:'',count:0}))showMatch(link,makeMatch(link,info));
 else linkError('无法开始下一局，请重新连接。');
}
function agreeAgain(){
 if(!connected()||G.winner===null)return;
 link.ready=true;sendNet({t:'again',id:G.net.id});
 if(link.host&&link.other)startRematch();else results();
}
function netResults(){
 const z=G.net,v=G.winner===0?'本局和棋':G.winner===z.my?'你赢了！':'好友获胜';
 openBox('result',v,(ISGO?huntSummary(G):'')+'<p>第 '+z.round+' 局 · 共 '+G.log.length+' 手 · 下一局交换先后手。</p><div class="dialogActions"><button data-do="close">查看棋盘</button><button data-do="again" class="primary" '+(link?.ready?'disabled':'')+'>'+(link?.ready?'等待好友':link?.other?'接受再战':'再来一局')+'</button></div>');
}
function roomButton(d){
 if('dropRoom' in d){
  if(view==='hall'&&data.room&&!link)confirmBox('删除最近房间？','这会清除本机重连记录，好友也将无法和你续上这局。其他进度不会变化。','确认删除',()=>{delete data.room;save();render();toast('已删除房间进度')},true);
  return true;
 }
 if('netpace' in d||'netmode' in d||'netsize' in d){
  if('netpace' in d)roomSteady=d.netpace==='1';
  if(roomModes.includes(+d.netmode))roomMode=+d.netmode;
  if('netsize' in d){
   const n=+d.netsize;
   if(roomMode===CLASSIC&&window.ClassicGo.sizes.includes(n))weiSize=n;
   else if([9,13].includes(n))roomSize=n;
  }
  netMenu($('roomInput')?.value||'');return true;
 }
 return false;
}
function openInvitation(){
 if(typeof location==='undefined')return;
 if(location.hash==='#online'){netMenu();return}
 if(location.hash.startsWith('#direct=')){
  const raw=location.hash.slice(8);
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  if(raw.length<=36000&&parseDescription(raw,'offer')){
   acceptInvitation();$('incoming').value=raw;
   $('directHint').textContent='已读入直连邀请。确认来自好友后再生成回信。';
  }else openBox('directMenu','邀请无效','<p>请让好友重新发送本版本的完整直连邀请。</p><button class="primary netWide" data-do="online">返回好友联机</button>');
  return;
 }
 const code=location.hash.slice(6).toUpperCase();
 if(location.hash.startsWith('#room=')&&goodCode(code)){
  netMenu(code,true);
  try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
 }
}

// 无需房间服务器的备用方式。邀请和应答均由用户私下交换，正文不存入存档。
function manualMenu(){
 stopLink();
 const old=data.room,wei=classic.savedRoom();
 openBox('directMenu','手动直连','<p>两人先打开同一款游戏。房主生成邀请，对方粘贴邀请后生成回信，房主填入回信即可。连接码包含网络地址信息，请只私发给好友。</p><div class="summary">'+roomSubtitle(roomMode,hostSize(),roomSteady)+'<br>开新局会在连接成功后替换上次联机进度。</div>'+
 '<div class="dialogActions"><button class="primary" data-do="makeOffer">我是房主</button><button data-do="pasteOffer">我是好友</button></div>'+
 (wei?.host?'<button class="minor" data-do="weiDirectAgain">续接经典围棋 · '+wei.code+'</button>':'')+
 (goodRoom(old)&&old.net.host?'<button class="minor" data-do="directAgain">作为房主续接 '+old.net.code+'</button>':'')+'<button class="minor" data-do="online">返回房间码配对</button>');
}
const codeInput=(id,txt,ro=false)=>'<textarea class="manualCode" id="'+id+'" maxlength="36000" placeholder="'+txt+'" aria-label="'+txt+'" '+(ro?'readonly':'')+' spellcheck="false"></textarea>';
function acceptInvitation(){
 openBox('directMenu','粘贴邀请',codeInput('incoming','房主发来的长邀请')+'<p id="directHint"></p><button class="primary netWide" data-do="answerInvite">生成回信</button>');
}
function parseDescription(text,type){
 try{
  const x=JSON.parse(atob(text.trim().split('#direct=').pop().replace(/\s/g,'')));
  if(x.v===VERSION&&goodCode(x.code)&&x.type===type&&typeof x.sdp==='string'&&x.sdp.length<26000&&x.sdp.startsWith('v=0')&&/\nm=application /.test(x.sdp)&&!(/\nm=(?!application )/.test(x.sdp)))return x;
 }catch{}
 return null;
}
function directAdapter(dc){
 return {get open(){return dc.readyState==='open'},close:()=>dc.close(),send:m=>dc.send(JSON.stringify(m)),
  on(key,fn){
   if(key==='data')dc.addEventListener('message',e=>{
    if(typeof e.data!=='string'||e.data.length>10000)return;
    let packet;try{packet=JSON.parse(e.data)}catch{return}fn(packet);
   });
   else if(key==='open'&&dc.readyState==='open')queueMicrotask(fn);
   else dc.addEventListener(key,fn);
  }};
}
async function localCode(ctx){
 const pc=ctx.pc;
 if(pc.iceGatheringState!=='complete')await new Promise(resolve=>{
  const finish=()=>{clearTimeout(timeout);pc.removeEventListener('icegatheringstatechange',changed);resolve()};
  const changed=()=>{if(pc.iceGatheringState==='complete')finish()};
  const timeout=setTimeout(finish,5500);pc.addEventListener('icegatheringstatechange',changed);changed();
 });
 if(link!==ctx||ctx.live)return;
 const t=pc.localDescription;
 $('outgoing').value=btoa(JSON.stringify({v:VERSION,code:ctx.code,type:t.type,sdp:t.sdp}));
 $('directHint').textContent=ctx.host?'点复制分享邀请链接，再粘贴对方的回信。保持本页开启。':'请把回信私发给房主，并保持页面打开。';
 $('copyLong').disabled=false;
}
async function directStart(host,resume=false,wei=null){
 const incoming=host?null:parseDescription($('incoming').value,'offer');
 if(!host&&!incoming){$('directHint').textContent='邀请格式不对，请确认是同一款游戏并完整粘贴。';return}
 if(!host){
  const prior=classic.savedRoom();
  if(prior&&!prior.host&&prior.code===incoming.code)wei=prior;
  if(classic.active&&!wei){$('directHint').textContent='请粘贴当前房间的新邀请。';return}
 }
 const old=!wei&&goodRoom(data.room)&&((host&&resume)||(!host&&!data.room.net.host&&incoming.code===data.room.net.code))?data.room:null;
 const ctx=connection(host,wei?.code||old?.net.code||incoming?.code||freshCode(),old,wei,true);
 openBox('netwait',host?'生成邀请':'生成回信',codeInput('outgoing','正在收集连接信息…',true)+'<button class="soft" id="copyLong" disabled data-do="copyLong">复制'+(host?'邀请':'回信')+'</button><p id="directHint">请稍候…</p>'+
 (host?codeInput('incoming','粘贴好友发来的回信')+'<button class="primary netWide" data-do="acceptReply">建立直连</button>':'')+'<button class="minor" data-do="close">取消连接</button>');
 try{
  const pc=ctx.pc=new RTCPeerConnection({iceServers:[{urls:['stun:stun.cloudflare.com:3478','stun:stun.l.google.com:19302']}]});
  const attach=dc=>{if(ctx!==link||ctx.conn||dc.label!==VERSION){dc.close();return}bindConnection(ctx,directAdapter(dc))};
  pc.onconnectionstatechange=()=>{if(link===ctx&&pc.connectionState==='failed')linkError('当前网络无法建立直连。')};
  if(host){
   attach(pc.createDataChannel(VERSION,{ordered:true}));
   await pc.setLocalDescription(await pc.createOffer());
  }else{
   pc.ondatachannel=e=>attach(e.channel);
   await pc.setRemoteDescription({type:'offer',sdp:incoming.sdp});
   await pc.setLocalDescription(await pc.createAnswer());
  }
  await localCode(ctx);
 }catch{if(link===ctx)linkError('无法建立手动直连，请用支持 WebRTC 的浏览器打开 HTTPS 页面。')}
}
async function acceptReply(){
 const ctx=link,reply=parseDescription($('incoming').value,'answer');
 if(!reply||reply.code!==ctx?.code){$('directHint').textContent='请粘贴本次邀请对应的完整回信。';return}
 try{
  clearTimeout(ctx.timeout);ctx.timeout=setTimeout(()=>{if(ctx===link&&!ctx.live)linkError('双方未能直连。')},25000);
  $('directHint').textContent='正在连接好友…';await ctx.pc.setRemoteDescription({type:'answer',sdp:reply.sdp});
 }catch{if(ctx===link&&!ctx.live)$('directHint').textContent='无效的回信，请重新生成邀请。'}
}
async function copyLong(){
 const box=$('outgoing');box.select();
 const outgoing=link?.host&&/^https?:$/.test(location.protocol)?location.href.split('#')[0]+'#direct='+box.value:box.value;
 try{await navigator.clipboard.writeText(outgoing);$('directHint').textContent='已复制，请私发给好友。'}
 catch{if($('directHint'))$('directHint').textContent='已选中内容，请手动复制。'}
}

const commands={
 classic:()=>classic.menu(),
 agreeUndo:()=>netUndo.approve(),
 direct:manualMenu,makeOffer:()=>directStart(true),pasteOffer:acceptInvitation,answerInvite:()=>directStart(false),copyLong,acceptReply,directAgain:()=>directStart(true,true),
 online:()=>netMenu(),host:()=>enterOnline(true,freshCode()),join:joinRoom,reconnectClassic:()=>resumeClassic(),weiDirectAgain:()=>directStart(true,true,classic.savedRoom()),copyInvite:copyRoom,reconnect:resumeRoom,again:agreeAgain,
 close:closeBox,
 confirm:()=>{const fn=decision;closeBox();if(fn)fn()},
 mode:goHome,shop:showShop,bag:showBag,cover:toggleHand,advance:()=>{if(tower(G)&&G.run.phase==='result'&&G.winner===1){closeBox();advance()}},new:()=>startNew(chosen,difficulty,limited,chosenSize,chosenSteady),
 continue:()=>{let slot=data.slots[slotKey({mode:chosen,steady:chosenSteady})];if(ongoing(slot?.g)){
    if(vsAI(slot.g)&&modalKind==='mode'){
     slot.g.run.aiStyle=chosenStyle;
     if(slot.prev?.run)slot.prev.run.aiStyle=chosenStyle;
    }
    begin(slot.g,slot.prev)
   }},
 journey:showJourney,enemy:showEnemy,result:results,
 retry:()=>{if(!tower(G))return;let next=retryBattle(G);if(next){closeBox();begin(next)}},
 fresh:()=>startNew(G.mode,G.level,G.limited),
 forfeit:()=>confirmBox('本局认输？',wardReady(G.run)?'将使用本层护心灯，不扣命，可重试本关。':loot.ready(G)?'将消耗涅槃羽，保留最后一条命并可重试。':'将扣除 1 条命。'+(G.run.hp===1?'这是最后一条命，本次爬塔会结束。':'可以保留已获得的招式和宝物，重试本关。'),'确认认输',()=>{
  clearTimeout(timer);clearPick();G.log.unshift({p:1,text:'认输',address:'',skill:-1});settle(G,2);endEvent()
 },true)
};
document.addEventListener('click',e=>{
 const el=e.target.closest('button');if(!el||el.disabled)return;
 let d=el.dataset;if(roomButton(d))return;
 if('do' in d)commands[d.do]?.();
 else if('mode' in d)setup(+d.mode);
 else if('drop' in d){
  const k=Number(d.drop),g=data.slots[k]?.g;
  if(!g||view!=='hall')return;
  confirmBox('删除此进度？','删除「'+MODES[g.mode][0]+'」的这份存档（'+savedInfo(g)+'）。经验、解锁、战绩和其他棋局会保留。已登录时删除也会同步。','确认删除',()=>{
   delete data.slots[k];
   if(data.last===k)data.last=Number(Object.keys(data.slots)[0]??8);
   save();render();toast('进度已删除');
  },true);
 }
 else if('reset' in d){
  const slot=data.slots[+d.reset]?.g;
  if(ongoing(slot))startNew(slot.mode,slot.level,slot.limited,slot.n,steadyGame(slot))
 }
 else if('resume' in d){const g=data.slots[+d.resume]?.g;if(g){chosen=g.mode;chosenSteady=steadyGame(g);commands.continue()}}
 else if('node' in d)towerAction('node',d.node);
 else if('act' in d)towerAction(d.act,d.val);
 else if('shop' in d&&modalKind==='shop')showShop('',d.shop);
 else if('buy' in d)buy(d.buy);
 else if('view' in d)previewEnemy(+d.view);
 else if('pool' in d){limited=d.pool==='1';showSetup()}
 else if('styleai' in d){chosenStyle=d.styleai;showSetup()}
 else if('liveai' in d&&vsAI(G)){chosenStyle=G.run.aiStyle=d.liveai;for(const g of undoList)g.run.aiStyle=chosenStyle;save();closeBox();render();toast('已切换为'+styleName(G.run))}
 else if('pace' in d){chosenSteady=d.pace==='1';
  const prior=data.slots[slotKey({mode:chosen,steady:chosenSteady})]?.g;
  if(ongoing(prior))chosenStyle=prior.run.aiStyle||'classic';
  showSetup()}
 else if('size' in d){chosenSize=+d.size;showSetup()}
 else if('level' in d){difficulty=Number(d.level);showSetup()}
 else if('skill' in d)chooseSkill(Number(d.skill));
});
dlg.addEventListener('cancel',e=>{e.preventDefault();closeBox()});
dlg.addEventListener('click',e=>{
 if(e.target===dlg){const r=dlg.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeBox()}
});
// Touch confirms a grid intersection, not raw screen coordinates.
// The pending choice lives in the view only, outside the saved/network state.
let touchPick=null;
const tapLabel=$('tapLabel'),tapClear=$('tapClear');
function clearPreview(repaint=false){
 if(!touchPick)return;
 touchPick=null;hover=-1;
 tapLabel.hidden=tapClear.hidden=true;$('status').hidden=false;
 if(repaint&&view==='game')paint();
}
function canAim(){
 if(classic.active)return view==='game'&&!dlg.open&&!document.querySelector('#cloudBox[open]')&&classic.canAim();
 return view==='game'&&G.winner===null&&!dlg.open&&!document.querySelector('#cloudBox[open]')&&!botTurn()&&!waiting(G);
}
function eventCell(e){
 const r=canvas.getBoundingClientRect();
 if(!(r.width>0&&r.height>0))return -1;
 const toGrid=(px,length)=>Math.round((px*boardSize/length-offset)/space);
 const x=toGrid(e.clientX-r.left,r.width),y=toGrid(e.clientY-r.top,r.height);
 return x>=0&&x<N&&y>=0&&y<N?point(x,y):-1;
}
function touchChoice(k){
 if(!canAim()||k<0){clearPreview(true);return}
 // Occupied points in Go still inspect liberties on a single tap. Illegal
 // moves must not arm or commit a previous preview.
 if(classic.active){
  if(G.phase==='score'||G.b[k]){clearPreview(true);act(k);return}
  const m=window.ClassicGo.tryMove(G,k);
  if(m.err){clearPreview(true);toast(m.err);return}
 }else if(!validTarget(G,sel,k,targets)){
  clearPreview(true);act(k);return;
 }
 const old=touchPick;
 if(old&&old.k===k&&old.game===G&&old.turn===G.turn&&old.count===G.log.length&&
    old.skill===sel&&old.step===targets.length&&old.size===N){
  clearPreview();
  act(k);
  return;
 }
 if(activeFX()){window.inkFX.stop();hideCast()}
 touchPick={k,game:G,turn:G.turn,count:G.log.length,skill:sel,step:targets.length,size:N};
 hover=k;
 inspect=-1;
 tapLabel.textContent=pos(k)+'　再点此处'+(sel<0?'落子':'确认');
 tapLabel.classList.toggle('lower',row(k)<N/2);
 tapLabel.hidden=tapClear.hidden=false;$('status').hidden=true;
 paint();
}
function drawTouchRing(){
 if(!touchPick||hover!==touchPick.k)return;
 const [x,y]=center(hover),r=space*.48;
 ctx.save();
 circle(ctx,x,y,r,'#fff4c3',Math.max(8,space*.075));
 circle(ctx,x,y,r,'#a42c1c',Math.max(4.6,space*.042));
 ctx.lineCap='round';
 for(const [u,v] of [[1,0],[0,1],[-1,0],[0,-1]]){
  const a=space*.55,b=space*.74;
  path(ctx,x+u*a,y+v*a,x+u*b,y+v*b,'#ffecb4',9);
  path(ctx,x+u*a,y+v*a,x+u*b,y+v*b,'#9d2c20',5);
 }
 ctx.restore();
}
(function boardEvents(){
 let press=null, muteUntil=0, frame=0, pending=-1;
 const now=()=>performance.now();
 const coarse=()=>window.matchMedia?.('(pointer: coarse)').matches||window.matchMedia?.('(hover: none) and (max-width: 920px)').matches||(navigator.maxTouchPoints>0&&window.innerWidth<=900);
 const stopHover=()=>{if(frame)cancelAnimationFrame(frame);frame=0};
 const start=(e,id)=>{
  stopHover();muteUntil=now()+950;
  if(press||!canAim()){press=null;return}
  const rect=canvas.getBoundingClientRect();
  press={id,x:e.clientX,y:e.clientY,k:eventCell(e),game:G,turn:G.turn,count:G.log.length,skill:sel,
   limit:Math.max(9,Math.min(15,rect.width*space/boardSize*.39)),time:now()};
 };
 const move=e=>{
  if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>press.limit)press=null;
 };
 const finish=(e,id)=>{
  muteUntil=now()+950;
  move(e);
  const p=press;press=null;
  if(!p||p.id!==id||p.game!==G||p.turn!==G.turn||p.count!==G.log.length||
     p.skill!==sel||now()-p.time>750||!canAim())return;
  const k=eventCell(e);
  if(k===p.k)touchChoice(k);
 };
 const interrupt=()=>{press=null;muteUntil=now()+950;stopHover();clearPreview(true)};
 const mouseMove=e=>{
  if(!canAim()||touchPick||now()<muteUntil)return;
  pending=eventCell(e);
  if(frame||pending===hover)return;
  frame=requestAnimationFrame(()=>{
   frame=0;if(canAim()&&!touchPick&&pending!==hover){hover=pending;paint()}
  });
 };
 const mouseLeave=()=>{
  stopHover();
  if(!touchPick&&hover>=0&&view==='game'){hover=-1;paint()}
 };
 const isFinger=e=>e.pointerType==='touch'||e.pointerType==='pen'||e.pointerType===2;
 if(window.PointerEvent){
  canvas.addEventListener('pointerdown',e=>{
   if(isFinger(e)){
    if(e.isPrimary===false||e.button>0){interrupt();return}
    start(e,e.pointerId);
   }else if(e.pointerType==='mouse'&&!e.sourceCapabilities?.firesTouchEvents&&!coarse())muteUntil=0;
  });
  canvas.addEventListener('pointermove',e=>{
   if(isFinger(e))move(e);else mouseMove(e);
  },{passive:true});
  canvas.addEventListener('pointerup',e=>{if(isFinger(e))finish(e,e.pointerId)});
  canvas.addEventListener('pointercancel',interrupt);
  canvas.addEventListener('pointerleave',e=>{if(!isFinger(e))mouseLeave()});
  document.addEventListener('pointerdown',e=>{
   if(isFinger(e)&&e.isPrimary===false){interrupt();return}
   if(e.target!==canvas&&e.target!==tapClear){
    press=null;clearPreview(true);
   }
  },true);
 }else{
  // Some embedded browsers expose Touch Events but no Pointer Events.
  canvas.addEventListener('touchstart',e=>{
   if(e.touches.length!==1){interrupt();return}
   const t=e.touches[0];start(t,t.identifier);
  },{passive:true});
  canvas.addEventListener('touchmove',e=>{
   if(e.touches.length!==1)interrupt();else move(e.touches[0]);
  },{passive:true});
  canvas.addEventListener('touchend',e=>{
   if(e.touches.length||!e.changedTouches.length){interrupt();return}
   const t=e.changedTouches[0];
   if(e.cancelable)e.preventDefault();
   finish(t,t.identifier);
  },{passive:false});
  canvas.addEventListener('touchcancel',interrupt);
  canvas.addEventListener('mousemove',mouseMove);
  canvas.addEventListener('mouseleave',mouseLeave);
  document.addEventListener('touchstart',e=>{if(e.target!==canvas&&e.target!==tapClear){press=null;clearPreview(true)}},{capture:true,passive:true});
 }
 // Touch-up is authoritative. A browser-generated click for the same tap
 // must never double as the confirmation, including legacy mouse synthesis.
 canvas.addEventListener('click',e=>{
  if(now()<muteUntil||!canAim())return;
  stopHover();
  const k=eventCell(e);
  if(isFinger(e)||e.sourceCapabilities?.firesTouchEvents||coarse())touchChoice(k);
  else{clearPreview();act(k)}
 });
 canvas.addEventListener('contextmenu',e=>{if(press||touchPick){e.preventDefault();interrupt()}});
 tapClear.onclick=()=>clearPreview(true);
 window.addEventListener('blur',interrupt);
 window.addEventListener('pagehide',interrupt);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});
 window.addEventListener('orientationchange',interrupt);
 document.addEventListener('keydown',e=>{
  if(touchPick&&e.key==='Escape'){clearPreview(true);e.stopImmediatePropagation();e.preventDefault()}
  else if(touchPick&&e.key.startsWith('Arrow')){const k=hover;clearPreview();hover=k}
  else if(touchPick&&e.key==='Enter'&&document.activeElement===canvas){
   e.preventDefault();e.stopImmediatePropagation();touchChoice(touchPick.k)
  }
 },true);
})();
document.addEventListener('keydown',e=>{
 if(view!=='game'||dlg.open||document.querySelector('#cloudBox[open]')||e.altKey||e.ctrlKey||e.metaKey)return;
 const arrows={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
 if(e.key==='Escape')cancelPick();
 if(botTurn()||waiting(G)||G.winner!==null)return;
 if(Object.prototype.hasOwnProperty.call(arrows,e.key)){
  e.preventDefault();canvas.focus({preventScroll:true});
  const k=hover<0?Math.floor(N*N/2):near(hover,...arrows[e.key]);if(k!==-1)hover=k;paint();
 }else if(e.key==='Enter'&&document.activeElement===canvas){e.preventDefault();act(hover<0?Math.floor(N*N/2):hover)}
});
$('home').onclick=()=>{if(view!=='hall')return goHome();
 try{if(parent!==window&&parent.songyueHub)return parent.songyueHub.home()}catch{}
 location.href='./index.html'};$('mode').onclick=goHome;
$('shop').onclick=showShop;
document.addEventListener('visibilitychange',()=>{if(document.hidden)hidePrivate()});
window.addEventListener('blur',hidePrivate);
window.addEventListener('pagehide',hidePrivate);
$('sound').onclick=()=>{data.sound=!data.sound;if(!data.sound)table?.silence();soundView();tone(528);save()};
$('statsBtn').onclick=showStats;$('help').onclick=()=>classic.active?classic.help():showHelp();
$('undo').onclick=undo;$('restart').onclick=restart;$('cancel').onclick=cancelPick;
$('reroll').onclick=()=>{if(reroll(G)){clearPick();render();save();reveal()}};
$('passBtn').onclick=()=>{
 if(waiting(G)||botTurn()||G.winner!==null||sel>=0)return;
 const second=G.passes===1;
 confirmBox(second?'同意数子？':tower(G)?'向对手提议数子？':'虚着一手？',
 '黑方已提 '+G.caps[1]+' 子，白方已提 '+G.caps[2]+' 子。'+(second?'确认后按提子数结算，平分和棋。':'本手不落子。对方也虚着就按提子数结算，否则对局继续。'),
 second?'确认结算':'确认虚着',()=>execute(-2,[]));
};
$('resultBtn').onclick=results;
$('logBtn').onclick=()=>openBox('log','本局战报','<p>'+titleOf(G)+' · 共 '+G.log.length+' 手</p><div class="stack" style="margin-top:12px">'+entries()+'</div>');
$('items').onclick=()=>{if(tower(G))showBag()};
// 只切换正在展示的棋盘。提子赛存档、技能状态和联机协议保持独立。
let savedCapture=null;
const classic=window.createClassicPlay({
 $,dlg,icon,stone,openBox,confirmBox,closeBox,clearPick,pos,toast,goodCode,goodToken,draw:paint,
 resumeClassic,stopLink,linkError,sendClassic:payload=>sendNet({t:'classic',v:VERSION,payload}),
 mount(game){
  if(!savedCapture)savedCapture=G;
  cancelAI(true);clearTimeout(timer);hideCast();clearPick();window.inkFX?.stop(true);
  G=game;view='game';useSize(G.n);
  document.body.classList.add('weiGame');topBar();
  $('home').querySelector('h1').textContent='经典围棋';
  $('toast').classList.remove('show');
  document.body.scrollTop=0;window.scrollTo(0,0);
 },
 unmount(){
  if(dlg.open){dlg.close();modalKind='';decision=null}
  clearPick();releaseBoard();G=savedCapture;savedCapture=null;useSize(G.n);view='hall';
  document.body.classList.remove('weiGame');$('home').querySelector('h1').textContent='技能围棋';
  $('wood').classList.remove('busy');$('toast').classList.remove('show');
  $('weiSide').innerHTML=$('weiBar').innerHTML='';
  render();document.body.scrollTop=0;window.scrollTo(0,0);window.songSave?.hall?.();
 }
});
window.songGame={
 detach(){classic.detach();table?.release();window.inkFX?.stop(true);clearTimeout(timer);cancelAI(true);stopLink()},
 safe:()=>view==='hall'&&!dlg.open,
 refresh(){
  if(view!=='hall'||dlg.open)return;
  data=loadData();
  const cur=data.slots[data.last]?.g;
  G=usable(cur)?cur:newGame(8);
  undoList=usable(data.slots[slotKey(G)]?.prev)?[data.slots[slotKey(G)].prev]:[];
  chosen=G.mode;difficulty=G.level;clearPick();maskHand();render();soundView();
 }
};
window.songyueBoss?.subscribe(covered=>{
 if(covered){
  if(audio?.state==='running')audio.suspend().catch(()=>{});
  if(!G.net){clearTimeout(timer);cancelAI()}
 }else if(!G.net&&view==='game'&&botTurn())schedule()
});
view='hall';if(upgradedSave)save(true);render();openInvitation();
try{if(parent!==window&&parent.location.origin===location.origin)parent.songyueHub?.ready(window)}catch{}


})();
