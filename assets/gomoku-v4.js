(function(){

'use strict';
// 所有判定都使用 0～224 的交叉点编号，黑、白两方共用同一条结算路径。
const N=15, POINTS=Array.from({length:N*N},(_,i)=>i), LINES=[[1,0],[0,1],[1,1],[1,-1]];
const SKILLS=[
 ['飞沙走石',4,'移除一枚无保护敌棋，原位封锁至对手下一手结束','沙落之前，不许回来！'],
 ['策反大师',3,'标记一枚敌棋，下次轮到自己时将它策反。移走或保护可解除','对不起，我是卧底。'],
 ['影分身',4,'选两处空位布下虚影。对方不能占用，轮到自己时两枚才成真并判胜','谁规定只能下一颗？'],
 ['乾坤大挪移',3,'任选黑白棋子移到空位，或与异色棋子交换。保护随棋移动','走位！'],
 ['此路不通',2,'先在空位落一子，再封锁另一处空位','此路是我开。'],
 ['你中有我',4,'交换一枚己棋与一枚无保护敌棋。不能借此直接连五或长连','换个位置思考。'],
 ['天降正义',6,'清空 3×3 内的棋子和封锁，保留所有受保护的棋子','大家都别赢了！'],
 ['禁言术',2,'禁用对手技能 3 个回合','你先别说话。'],
 ['棋盘旋转',1,'将棋盘顺时针旋转 90°','世界转起来！'],
 ['高利贷',0,'获得 4 能量，本手继续行动，之后 3 回合停回能','先消费后还款。'],
 ['免死金牌',3,'保护一枚己棋，可反复使用。天降正义也无法清除','我有后台！'],
 ['命运骰子',3,'先落一子，再随机补一子或策反一枚无保护敌棋','命运说了算！'],
 ['大扫除',4,'移除一处封锁','文明下棋，从我做起。']
];
const IDS=[...SKILLS.map((_,i)=>i),14,18,26,27,29];
SKILLS.push(
 ['带资进组',2,'落一子，赢下本局多得 8 铜钱','这场我投了。'],
 ['现学现卖',2,'立即施放对手最近用的招式，按该招选点，不额外落子。无记录则施放飞沙走石','这段我也会！'],
 ['再来一遍',4,'落一子，收回自己上张技能。没有则拿免死金牌','刚才那条，保一条。'],
 ['拆东补西',5,'移除一枚敌棋，另选空位落子','拆了你的台，搭我的台。'],
 ['画地为牢',3,'落一子，再封锁另一处空位','您的座位已被预订。'],
 ['金钟罩',6,'落一子，保护周围 3×3 内的全部己棋','都站我身后。'],
 ['顺手牵羊',3,'落一子，再随机将一枚无保护敌棋变成己棋，可直接获胜','借我用两分钟。'],
 ['左右逢源',1,'落一子，中心对称点若空也落一子','还有一个我在对面。'],
 ['反客为主',7,'策反一枚敌棋，并为它加上保护','这位现在是我方嘉宾。'],
 ['谢幕返场',4,'落一子，赢下本局恢复 1 条命','观众还没走呢。'],
 ['请君移步',4,'挪一枚敌棋到空位，封锁原位','麻烦您往旁边让一让。'],
 ['好事成双',8,'落两枚自带保护的棋子，第二子也能直接获胜','这才叫双保险！'],
 null, // 旧编号 25 并入 0，保留其余存档编号
 ['静如止水',6,'先落一子，跳过对方下一手，再普通落一子。追加子不能连五或长连','这一手，先静一静。'],
 ['力拔山兮',8,'有 15% 概率直接获胜。未命中耗能并结束本手，保留此牌','一把定乾坤！'],
 null, // 旧编号 28 并入 6
 ['时光倒流',5,'随机撤回最近落下的 3～5 枚在盘棋子，含双方保护棋。至少需 3 枚，能量和手牌不回退','这一段，倒回去看看。']
);
const ALL_IDS=SKILLS.flatMap((card,i)=>card?[i]:[]);
const BALANCE={5:4,7:3,8:1,10:3,12:2};
const TOWER_DESC={1:'立即将一枚无保护敌棋变为己棋',12:'在空位或封锁处落子，清除周围 3×3 内的封锁',8:'棋盘顺时针转 90°，借两张基础牌'};
const FINISH=[1,2];
const UNLOCKS={19:30,20:45,21:65,22:50,23:40,24:100};
const STARTERS=[0,3,4,5,7,9,10,11,13,14,15,17,18,6];
const TEMP=[0,3,4,7,10,11,12];
const groupDeal=(g,pool,groups,old=[])=>{
 const bag=shuffle(g,pool.slice()).sort((a,b)=>Number(old.includes(a))-Number(old.includes(b)));
 const hand=[];
 for(const group of groups){
  const j=bag.findIndex(k=>!group||group.includes(k));if(j<0)continue;
  hand.push(bag.splice(j,1)[0]);
 }
 return shuffle(g,hand);
};
function duelHand(g,p,old=[]){
 const a=g.ps[p];
 a.hand=groupDeal(g,IDS.filter(k=>k!==12),[FINISH,[0,4,5,6],[7,10,11],null,null],old);
 // 一方不能同时起手两种绝招。
 if(FINISH.every(i=>a.hand.includes(i))){
  const swap=pick(g,FINISH.filter(i=>old.includes(i)).length?FINISH.filter(i=>old.includes(i)):FINISH);
  a.hand[a.hand.indexOf(swap)]=groupDeal(g,IDS.filter(i=>i!==12&&!a.hand.includes(i)),[null],old)[0];
 }
 a.bag=shuffle(g,IDS.filter(i=>!a.hand.includes(i)));
}


const RUN_DESC={7:'落一子，禁用对手技能 3 个回合',8:'顺时针旋转棋盘 90°，再抽两张牌',10:'落一枚受保护的棋子，出牌后保留。天降正义也无法清除',12:'在一处封锁上落子并解除封锁'};
const MODES=[
 null,
 ['经典五子棋','双人 · 轮流落子，纯粹对弈','grid'],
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
const loot=typeof document==='undefined'?null:window.createTowerRelics('gomoku',draw,SKILLS);
const RELICS=loot?.items||{};
const supportsPool=m=>[3,4,6].includes(m);
const tower=g=>g.mode===7,duel=g=>g.mode===5||g.mode===8;
const isRun=g=>tower(g), vsAI=g=>[2,4,7,8].includes(g.mode), plain=g=>[1,2].includes(g.mode), randomMode=g=>duel(g);
const privateGame=g=>!g.net&&!vsAI(g)&&(duel(g)||g.limited);
const has=(g,id)=>isRun(g)&&g.run.items.includes(id);
const desc=(g,i)=>duel(g)&&i===1?'标记敌棋，下次行动前策反。移走、保护或花 3 能量并移除 2 枚己棋可解':isRun(g)&&i===1?TOWER_DESC[1]:tower(g)&&TOWER_DESC[i]||(isRun(g)||duel(g))&&RUN_DESC[i]||SKILLS[i][2];
const priceOf=(g,i)=>i===8&&!isRun(g)?1:((tower(g)||duel(g))?BALANCE[i]:undefined)??SKILLS[i][1];
// 已购买的道具存在局外档中。只有确认新开爬塔时才转入该次旅程。
const SUPPLIES={
 purse:['锦绣钱袋',40,'chest','出发时多带 80 铜钱，共 92 铜钱。'],
 treasure:['奇珍匣',70,'gem','出发时随机获得两件不同的宝物。'],
 manual:['万象卷',80,'cards','起手招式从 4 招增至 6 招，可整批重抽 3 次。'],
 spring:['龙泉露',90,'bolt','每战初始能量 +3，可与聚灵玉叠加，上限 8。'],
 ward:['护心灯',110,'heart','每层首次战败不扣命，优先于涅槃羽触发。'],
 seal:['乾元符',140,'sword','每次施法少花 1 能量，可与破军令叠加，最低 0。']
};
const supplyIds=list=>Array.isArray(list)?Object.keys(SUPPLIES).filter(k=>list.includes(k)):[];
const supplyNames=list=>supplyIds(list).map(k=>SUPPLIES[k][0]).join('、');
const packed=(r,k)=>!!r?.supplies?.includes(k);
const wardReady=r=>packed(r,'ward')&&r.wardSpent!==tier(r);
const freshRun=()=>({step:0,hp:3,items:[],wins:0,casts:0,attempt:1});
const makePlayer=()=>({e:3,hand:[],bag:[],cd:SKILLS.map(()=>0),used:[],ban:0,debt:0,moves:0,stones:0,casts:0});
const clone=o=>JSON.parse(JSON.stringify(o));
const point=(x,y)=>x<0||x>=15||y<0||y>=15?-1:y*N+x;
const col=i=>i%N,row=i=>Math.floor(i/N),pos=i=>'ABCDEFGHIJKLMNO'[col(i)]+(row(i)+1);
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
 return plain(g)?[]:(randomMode(g)||tower(g)||g.limited)?g.ps[p].hand:IDS.filter(i=>g.mode!==6||i!==9&&i!==14);
}
// 抽牌堆按方独立洗牌。优先抽过手牌之外的整副牌，再重新洗入弃牌。
function draw(g,p,count){
 if(g.net&&p!==g.net.my)return [];
 let a=g.ps[p],added=[];
 if(tower(g)){
  if(p===2)return [];
  const choices=shuffle(g,TEMP.filter(i=>!a.hand.includes(i))).slice(0,count);
  a.hand.push(...choices);return choices;
 }
 for(let n=0;n<count;n++){
  const allowed=i=>IDS.includes(i)&&!a.hand.includes(i)&&(i!==12||!(isRun(g)||duel(g))||g.b.includes(3));
  if(!a.bag.some(allowed))a.bag=shuffle(g,IDS.filter(allowed));
  const j=a.bag.findIndex(allowed);if(j<0)break;
  const i=a.bag.splice(j,1)[0];a.hand.push(i);added.push(i);
 }
 return added;
}
function deal(g,p,n,exclude=[]){
 const a=g.ps[p];a.hand=[];a.bag=[];
 if(!isRun(g)&&!g.limited){draw(g,p,n);return}
 let pool=shuffle(g,IDS.filter(i=>(i!==12||g.b.includes(3))&&(g.mode!==6||i!==9&&i!==14)));
 // 普通起手四张互不重复，换牌时尽量彻底换新。
 pool.sort((x,y)=>Number(exclude.includes(x))-Number(exclude.includes(y)));
 const take=pred=>{
  const i=pool.findIndex(pred);if(i!==-1)a.hand.push(pool.splice(i,1)[0]);
 };
 if(p===1||g.limited){
  take(i=>(isRun(g)?[4,7,9,10,11]:[4,7,9,11]).includes(i));
  take(i=>[0,1,2,3,5,6].includes(i));
 }
 while(a.hand.length<n&&pool.length)a.hand.push(pool.shift());
 a.bag=shuffle(g,pool);
 shuffle(g,a.hand);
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
 const pools={mid:[[0,4,7,10,11]],elite:[[0,1,2,6],[4,7,10,11,18]],boss:[[1,2],[0,6],[7,10,18,26]]};
 const groups=pools[key]||pools.elite;
 const used=new Set(avoid);
 return shuffle(g,groups.map(pool=>{
  const fresh=pool.filter(id=>!used.has(id));
  return pick(g,fresh.length?fresh:pool);
 }));
}
function rollStarter(g,old=[]){
 const groups=[[0,4,5,17],[7,10,18],[13,14,15],null];
 if(packed(g.run,'manual'))groups.push(null,null);
 return groupDeal(g,STARTERS,groups,old);
}
const bossCount=r=>[0,4,6,8][tier(r)];
const bossFight=g=>tower(g)&&g.run.foe==='boss'&&g.run.phase==='fight';
const completedRounds=g=>g.log.filter(endsRound).length;
const shiftIn=g=>10-completedRounds(g)%10;
function shiftBossBlocks(g){
 // 只撤掉本场首领布下且仍在盘上的封锁。技能生成的封锁属于施法者。
 const old=new Set(g.bossBlocks||[]);
 for(const k of old)if(g.b[k]===3&&k!==g.sand)g.b[k]=0;
 const open=POINTS.filter(k=>g.b[k]===0&&k!==112);
 const fresh=shuffle(g,open.filter(k=>!old.has(k)));
 // 极满的棋盘优先保留应手。新位置不足时才复用刚撤下的旧位置。
 const count=Math.min(bossCount(g.run),Math.max(0,open.length-Number(g.b[112]!==0)));
 g.bossBlocks=fresh.concat(open.filter(k=>old.has(k))).slice(0,count);
 for(const k of g.bossBlocks)g.b[k]=3;
}
function startingEnergy(g,attempt=g.run.attempt){
 return Math.min(8,3+Number(packed(g.run,'spring'))*3+Number(has(g,'jade'))*2+Math.min(2,attempt-1));
}
function initTower(g){
 const r=g.run;
 if(!r.phase){
  r.hp=r.max=data.meta.max;
  Object.assign(r,{tier:1,phase:'map',xp:0,coins:packed(r,'purse')?92:12,kit:[],mulligan:packed(r,'manual')?3:1,foe:null});
  if(packed(r,'treasure'))r.items=shuffle(g,relicPool.slice()).slice(0,2);
  buildLayer(g);
  r.kit=rollStarter(g);
 }
 if(r.phase!=='fight')return;
 const f=FOES[r.foe];
 g.level=f.level;g.ps[1].hand=r.kit.slice();g.ps[2].hand=r.enemy.slice();
 g.ps[1].e=startingEnergy(g);
 g.ps[2].e=r.foe==='boss'?4:3;
 loot.start(g);
 if(r.foe==='boss'){shiftBossBlocks(g);return}
 const count=r.foe==='mid'?2:['fire','moon'].includes(r.foe)?5:0;
 for(const k of shuffle(g,POINTS.filter(k=>k!==112)).slice(0,count))g.b[k]=3;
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
  r.wins++;if(g.heal&&r.hp<r.max){r.hp++;g.healed=1}
 }else if(w===2){
  if(wardReady(r)){r.wardSpent=tier(r);g.wardSaved=true}
  else loot.lose(g);
 }
 const final=success&&r.foe==='boss'&&tier(r)===3;
 const player=g.ps[1],effort=Math.min(6,Math.floor(player.moves/2)),craft=Math.min(3,player.casts);
 const technique=Math.min(8,Math.max(0,...POINTS.filter(k=>g.b[k]===1).flatMap(k=>LINES.map(([x,y])=>{let n=1;while(n<5&&g.b[near(k,x,y,n)]===1)n++;return (n-1)*2}))));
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
 return newGame(7,0,r);
}
function distinctStock(r,offer){
 const held=new Set([...r.kit,...(r.borrowed||[])].map(Number)),names=new Set([...held].map(i=>SKILLS[i]?.[0]));
 return (offer||[]).map(Number).filter(i=>{
  if(!SKILLS[i]||names.has(SKILLS[i][0]))return false;
  names.add(SKILLS[i][0]);return true;
 });
}
function makeOffer(g){
 const r=g.run,available=distinctStock(r,ALL_IDS).filter(i=>!r.offer?.includes(i)&&(!(i in UNLOCKS)||data.meta.unlocked.includes(i)));
 const specials=available.filter(i=>[1,2,6,16,19,20,21,23,24].includes(i));
 const fresh=available.filter(i=>data.meta.unlocked.includes(i));
 const picks=groupDeal(g,available,[fresh.length&&dice(g)<.4?fresh:specials.length?specials:null,null,null]);
 return shuffle(g,picks);
}
const shopCost=i=>[1,2,16,20,21,24].includes(i)?35:priceOf({mode:7},i)>=4?26:20;
function enterNode(j){
 const r=G.run,node=r.paths[r.floor]?.[j];
 if(!tower(G)||r.phase!=='map'||!node||!legalNodes(r).includes(j))return;
 (r.trail??=[])[r.floor]=j;
 r.route.push(node.key);r.attempt=1;r.mulligan=0;
 r.foe=FOES[node.key]?node.key:null;r.enemy=node.skills.slice();
 r.phase=r.foe?'fight':node.key;
 if(r.foe){begin(newGame(7,0,clone(r)));return}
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
 begin(newGame(7,0,clone(r)));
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
  const cost=phase==='shop'?shopCost(+v):0;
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
 const a=g.ps[1],available=[1,2,16].filter(i=>!a.hand.includes(i));
 if(available.length){
  const i=pick(g,available);
  a.hand.unshift(i);g.newCards.push(i);
 }
 a.e=Math.min(8,a.e+2);
}

function newGame(mode=8,level=1,run=freshRun(),seed=Math.floor(Math.random()*4294967296),limited=false){
 let g={goldVersion:1,mode,level,seed,run,limited:limited&&supportsPool(mode),b:POINTS.map(()=>0),shield:POINTS.map(()=>false),turn:1,ps:[null,makePlayer(),makePlayer()],
  rerolls:0,undos:1,last:[],win:[],log:[],winner:null,reward:[],newCards:[],effects:[],lastCast:null};
 if(tower(g))initTower(g);
 else if(duel(g)){for(let p of [1,2]){g.ps[p].mulligan=1;duelHand(g,p)}}
 else if(g.limited){
  for(let p of [1,2])deal(g,p,5);
  for(let p of [1,2]){
   let hand=g.ps[p].hand;
   if(!hand.includes(4)&&g.ps[3-p].hand.includes(4)&&dice(g)<.35){
    const replace=hand.findIndex(i=>[3,5,6,8,10].includes(i));
    if(replace>=0)hand[replace]=12;
   }
  }
 }
 return g;
}
function reroll(g){
 if(waiting(g))return false;
 if(duel(g)){
  const a=g.ps[g.turn];if(!a.mulligan||a.moves||g.winner!==null)return false;
  a.mulligan--;duelHand(g,g.turn,a.hand);return true;
 }
 return false;
}
function check(b,p){
 for(let i=0;i<225;i++)if(b[i]===p){
  for(const [dx,dy] of LINES){
   if(b[near(i,dx,dy,-1)]===p)continue;
   let k=1;while(k<5&&b[near(i,dx,dy,k)]===p)k++;
   if(k===5)return Array.from({length:5},(_,n)=>near(i,dx,dy,n));
  }
 }
 return null;
}
// 选的是手牌，执行的是招式。战报保存实际招式和来源牌，连续模仿只执行一次。
function lastEnemySpell(g,p){
 return g.log.find(m=>m.p===3-p&&m.skill>=0&&m.skill!==14&&SKILLS[m.skill])?.skill;
}
function effectOf(g,card,p=g.turn){
 return card===14?(lastEnemySpell(g,p)??0):card;
}
function spellName(card,effect){
 return (card===14&&effect!==14?'现学现卖 · ':'')+SKILLS[effect][0];
}
function steps(g,i){
 if(i===14&&!g.log)return ['按被模仿招式选点'];
 i=effectOf(g,i);
 if(i===-2)return ['第一枚己棋','第二枚己棋'];
 if(i===-1)return ['空位'];
 if([8,9,27,29].includes(i))return [];
 if(i===11)return ['空位'];
 if(i===4||i===17)return ['落子位置','封锁位置'];
 if(tower(g)&&i===12)return ['空位或封锁'];
 if(i>=13)return ({16:['敌棋','空位'],23:['敌棋','空位'],24:['第一个空位','第二个空位']})[i]||['空位'];
 if(i===7||i===10)return (isRun(g)||duel(g))?['空位']:(i===7?[]:['未保护的己棋']);
 return [['敌棋'],['敌棋'],['第一个空位','第二个空位'],['任意棋子','空位或异色棋子'],null,['己棋','敌棋'],['清理中心'],[],[],[],[],[],['封锁格']][i];
}
// 追加手由战报识别，悔棋、重连和重载共用同一判定。
const endsRound=m=>m.p===2&&!m.continued&&m.skill!==26;
function quietTurn(g){
 const last=g.log[0]?.continued?g.log.find(m=>!m.continued):g.log[0];
 return last?.skill===26&&last.p===g.turn
}
function breaksQuiet(g,i,k,prior){
 i=effectOf(g,i);
 if(!quietTurn(g))return false;
 const b=g.b,p=g.turn,x=prior[0];
 if([0,6,23].includes(i)||(i===4||i===17)&&prior.length)return false;
 if(i===1&&!isRun(g))return false;
 if(i===3){
  if(!prior.length)return false;
  const tmp=b.slice();[tmp[x],tmp[k]]=[b[k],b[x]];
  return (tmp[x]===p&&makesFive(tmp,x,p))||(tmp[k]===p&&makesFive(tmp,k,p));
 }
 if(i===5){
  if(!prior.length)return false;
  const temp=b.slice();temp[x]=0;return makesFive(temp,k,p);
 }
 if(i===16&&!prior.length)return false;
 if(i===20&&!b[224-k]&&makesFive(b,224-k,p,k))return true;
 return makesFive(b,k,p,[2,24].includes(i)?x:-1);
}
// 只检查换入后的落点。先移走来源子，避免把拆掉的连线也算进去。
function swapWins(g,source,target){
 const grid=g.b.slice();
 grid[source]=3-g.turn;grid[target]=g.turn;
 return makesFive(grid,target,g.turn);
}
const canClear=(g,k)=>g.b[k]!==0&&!g.shield[k];
function validTarget(g,i,k,prior=[]){
 i=effectOf(g,i);
 if(!Number.isInteger(k)||k<0||k>=225||prior.includes(k))return false;
 const v=g.b[k],p=g.turn;
 if(i===-2)return prior.length<2&&v===p;
 if(i===5){
  if(!prior.length)return v===p&&POINTS.some(j=>g.b[j]===3-p&&!g.shield[j]&&!swapWins(g,k,j));
  return prior.length===1&&g.b[prior[0]]===p&&v===3-p&&!g.shield[k]&&!swapWins(g,prior[0],k);
 }
 if(i===3){
  if(!prior.length)return (v===1||v===2)&&POINTS.some(j=>validTarget(g,3,j,[k]));
  return prior.length===1&&(v===0||v===3-g.b[prior[0]])&&!breaksQuiet(g,i,k,prior);
 }
 if(breaksQuiet(g,i,k,prior))return false;
 if(i===26&&v===0&&!makesFive(g.b,k,p)&&!POINTS.some(j=>j!==k&&(!g.b[j]||g.sand===j)&&!makesFive(g.b,j,p,k)))return false;
 if(i===2&&!prior.length){
  // Leave an actual reply before either shadow can score.
  let open=Number(Number.isInteger(g.sand));
  for(const v of g.b)if(v===0&&++open>=3)break;
  if(open<3)return false;
 }
 switch(steps(g,i)[prior.length]){
 case '己棋':return v===p;
 case '未保护的己棋':return v===p&&!g.shield[k];
 case '敌棋':return v===3-p&&!g.shield[k];
 case '封锁格':return v===3&&g.sand!==k;
 case '空位或封锁':return v===0||v===3&&g.sand!==k;
 case '落子位置':return v===0&&g.b.some((cell,j)=>cell===0&&j!==k);
 case '封锁位置':return v===0&&g.b[prior[0]]===0;
 case '清理中心':return area(k).some(j=>canClear(g,j));
 case '空位':case '第一个空位':case '第二个空位':return v===0;
 default:return false;
 }
}
// 落子顺序随棋子移动和旋转，变色、加护不会改变先后。旧存档由战报恢复。
function stoneOrder(g){
 if(Array.isArray(g.order))return g.order;
 let order=[];
 for(const m of g.log.slice().reverse()){
  const i=m.skill,t=m.address||'';
  const [x,y]=(t.match(/[A-O](?:1[0-5]|[1-9])/g)||[]).map(s=>point(s.charCodeAt(0)-65,+s.slice(1)-1));
  if(i===8){order=order.map(k=>point(14-row(k),col(k)));continue}
  if(x===undefined)continue;
  if(i===23){order=order.map(k=>k===x?y:k);continue}
  if(i===3||i===5){order=order.map(k=>k===x?y:k===y?x:k);continue}
  // 5.5 及更早的此路不通只有一个封锁点，不是实子。
  if([0,1,6,9,21,27,29].includes(i)||i===4&&!t.includes('封锁位置'))continue;
  if(!isRun(g)&&!duel(g)&&[7,10,12].includes(i))continue;
  if(i!==16)order.push(x);
  if([2,16,20,24].includes(i)||i===11&&t.includes('追加'))if(y!==undefined)order.push(y);
 }
 return [...new Set(order.reverse())].reverse().filter(k=>g.b[k]===1||g.b[k]===2);
}
function why(g,i){
 const p=g.turn,a=g.ps[p];
 if(g.winner!==null)return '对局已结束';
 if(tower(g)&&g.run.phase!=='fight')return '尚未开战';
 if(i===-1)return '';
 if(quietTurn(g))return '静如止水追加手只能普通落子';
 if(!skillList(g,p).includes(i))return '手中没有这张牌';
 if(a.ban)return '本回合被禁言，只能普通落子';
 if(tower(g)&&p===2&&skillWait(g,i))return '尚未到施法时机';
 if(duel(g)&&FINISH.includes(effectOf(g,i))&&a.moves<3)return '第 4 次行动起才能使用这张强牌';
 if(g.mode===6){if(i!==10&&a.cd[i])return '冷却中，还需 '+a.cd[i]+' 回合'}
 else{
  if(!tower(g)&&!randomMode(g)&&i!==10&&a.used.includes(i))return '本局已使用';
  if(a.e<cost(g,i))return '能量不足，还差 '+(cost(g,i)-a.e)+' 点能量';
 }
 const effect=effectOf(g,i),problem=targetIssue(g,effect);
 if(i===14&&problem)return '「'+SKILLS[effect][0]+'」'+problem;
 return problem;
}
function targetIssue(g,i){
 const p=g.turn;

 if(quietTurn(g)&&steps(g,i).length===2){
  return POINTS.some(k=>validTarget(g,i,k)&&POINTS.some(j=>validTarget(g,i,j,[k])))?'':'没有符合追加行动规则的落点';
 }
 if((i===4||i===17)&&g.b.filter(v=>!v).length<2)return '需要两处不同的空位，先落子再封锁';
 if(i===2&&g.b.filter(v=>!v).length+Number(Number.isInteger(g.sand))<3)return '需要两处空位并给对方留出应手';
 if(i===5&&g.b.includes(p)&&POINTS.some(k=>g.b[k]===3-p&&!g.shield[k])&&!POINTS.some(k=>validTarget(g,i,k)))return '没有合法交换，不能直接连五或长连';
 if(i===29&&stoneOrder(g).length<3)return '盘上至少要有 3 枚棋子才能倒流';
 const used=[];
 for(let kind of steps(g,i)){
  let k=POINTS.find(k=>validTarget(g,i,k,used));
  if(k===undefined)return kind==='清理中心'?'棋盘上还没有能清除的棋子':'当前没有可选的'+kind;
  used.push(k);
 }
 return '';
}
const canPlay=(g,i)=>!why(g,i);
function settle(g,w){
 if(g.winner!==null)return;
 g.winner=w;
 if(tower(g)){finishFight(g,w);return}
}
function makesFive(b,k,p,extra=-1){
 for(const [dx,dy] of LINES){
  let count=1;
  for(const sign of [-1,1]){
   for(let n=1;n<5;n++){
    const j=near(k,dx,dy,n*sign);
    if(j<0||j!==extra&&b[j]!==p)break;
    count++;
   }
  }
  if(count>=5)return true;
 }
 return false;
}
const fullEligible=(g,p)=>duel(g)||tower(g)&&p===1;
function fullIn(a){return (a.fullBonus?2:4)-(a.fullWait||0)}
function bonusDraw(g,p,i,startedFull){
 const a=g.ps[p];
 if(!fullEligible(g,p))return;
 if(i!==-1||!startedFull){a.fullWait=0;a.fullBonus=false;return}
 a.fullWait=(a.fullWait||0)+1;
 if(fullIn(a)>0)return;
 a.fullBonus=true;a.fullWait=0;
 const received=draw(g,p,1);
 if(received.length){g.fullBonus=p;g.newCards.push(...received)}
}
// 破招不耗手牌或行动。先验证全部代价，再一次性扣费和移子。
function canCounter(g){
 return duel(g)&&g.winner===null&&!g.ps[g.turn].defended&&
  g.mark?.by===3-g.turn&&g.b[g.mark.k]===g.turn;
}
function counterIssue(g){
 if(!canCounter(g))return '现在不能破招';
 if(g.ps[g.turn].e<3)return '破招需要 3 能量，当前不足';
 if(g.b.filter(v=>v===g.turn).length<2)return '破招需要移除 2 枚己棋，当前不足';
 return '';
}
function counterMark(g,targets){
 if(counterIssue(g)||targets.length!==2||!targets.every((k,j)=>validTarget(g,-2,k,targets.slice(0,j))))return false;
 const p=g.turn,a=g.ps[p],marked=pos(g.mark.k);
 g.order=stoneOrder(g).filter(k=>!targets.includes(k));
 for(const k of targets){g.b[k]=0;g.shield[k]=false}
 a.e-=3;a.defended=true;g.mark=null;
 g.last=[];g.effects=targets.slice();g.newCards=[];g.changedMark=null;g.lastCast=null;g.fullBonus=0;
 g.log.unshift({p,text:'破招',address:'解除 '+marked+' 的策反 · 支付 3 能量，移除 '+targets.map(pos).join('、'),skill:-2,continued:true});
 return true;
}
function move(g,card,targets=[]){
 if(card===-2)return counterMark(g,targets);
 if(card< -1)return false;
 const i=effectOf(g,card);
 if(why(g,card)||targets.length!==steps(g,i).length||!targets.every((k,n)=>validTarget(g,i,k,targets.slice(0,n))))return false;
 const p=g.turn,q=3-p,a=g.ps[p],b=g.b,[x,y]=targets,startedFull=a.e>=8;
 g.last=[];g.newCards=[];g.effects=[];g.lastCast=null;g.fullBonus=0;g.changedMark=null;
 let order=stoneOrder(g).slice();
 if(i===23)order=order.map(k=>k===x?y:k);
 if(i===3||i===5)order=order.map(k=>k===x?y:k===y?x:k);
 const put=(k,v=p,protect=false)=>{
  if((v===1||v===2)&&!order.includes(k))order.push(k);
  if(g.mark?.k===k)g.mark=null;
  if(g.sand===k)g.sand=null;
  if(g.bossBlocks&&b[k]===3)g.bossBlocks=g.bossBlocks.filter(j=>j!==k);
  b[k]=v;g.shield[k]=protect;g.effects.push(k);if(v!==0)g.last.push(k);
 };
 const gain=n=>a.e=Math.min(8,a.e+n);
 let text=i<0?'落子':spellName(card,i),address=targets.map(pos).join(' → '),jackpot=false;
 // A mark is tied to that particular stone. Changing, moving or clearing
 // it disarms the mark. Rotation carries it along with the board.
 let oldSand=g.sand;
 if(i<0){
  a.stones++;put(x,p,p===1&&has(g,'shield')&&a.stones%3===0);
 }else{
  const first=p===1&&a.casts===0;
  // 只支付来源牌的费用并消耗来源牌，不动手里同名的原招。
  if(g.mode===6){if(card!==10)a.cd[card]=4}
  else{
   a.e-=cost(g,card);
   if(randomMode(g)||tower(g)){
    if(!(tower(g)&&p===2)&&card!==10&&card!==27&&!(first&&has(g,'bell')))a.hand=a.hand.filter(k=>k!==card);
   }else if(card!==10&&card!==27)a.used.push(card);
  }
  if(first&&has(g,'silence'))g.ps[q].ban=Math.max(1,Number(g.ps[q].ban||0));
  a.casts++;if(isRun(g)&&p===1)g.run.casts++;
  g.lastCast=i;
  switch(i){
   case 1:
    if(isRun(g))put(x);
    else{g.pending={k:x,by:p};g.effects.push(x);address+=' · 下次轮到己方时策反'}
    break;
   case 2:
    put(x,p+3);put(y,p+3);address=targets.map(pos).join('、')+' · 虚影占位，下次行动前生效';break;
   case 3:{
    const v=b[x],h=g.shield[x];
    if(b[y])address=pos(x)+' ↔ '+pos(y);
    put(x,b[y],g.shield[y]);put(y,v,h);break
   }
   case 5:{let h=g.shield[x];put(x,q);put(y,p,h);break}
   case 7:g.ps[q].ban=3;if(isRun(g)||duel(g))put(x);break;
   case 8:{
    const toOld=k=>point(row(k),14-col(k)),rotate=k=>point(14-row(k),col(k));
    g.b=POINTS.map(k=>b[toOld(k)]);g.shield=POINTS.map(k=>g.shield[toOld(k)]);
    if(g.bossBlocks)g.bossBlocks=g.bossBlocks.map(rotate);
    order=order.map(rotate);if(g.mark)g.mark.k=rotate(g.mark.k);
    if(Number.isInteger(oldSand))oldSand=rotate(oldSand);
    if(isRun(g)||duel(g))g.newCards.push(...draw(g,p,2));break;
   }
   case 9:{
    const n=Math.min(4,8-a.e);gain(n);a.debt=(a.debt||0)+3;
    // 借款没有结束当前一手。保持应对标记、封锁、静如止水限制和补牌计数。
    g.log.unshift({p,text,address:'能量 +'+n+' · 继续行动',skill:i,continued:true,...(card===14?{via:14}:{})});
    bonusDraw(g,p,i,startedFull);
    return true
   }
   case 10:put(x,p,2);break;
   case 11:{
    put(x);
    const safe=k=>!quietTurn(g)||!makesFive(b,k,p);
    const possible=POINTS.filter(k=>b[k]===q&&!g.shield[k]&&safe(k)),empty=POINTS.filter(k=>!b[k]&&safe(k));
    const rng=publicRoll(g),flip=possible.length&&(!empty.length||dice(rng)<.5);
    const choices=flip?possible:empty;
    if(choices.length){const k=pick(rng,choices);put(k);address+=(flip?' · 策反 ':' · 追加 ')+pos(k)}
    break;
   }
   case 12:
    if(tower(g))for(const j of area(x))if(b[j]===3)put(j,0);
    put(x,isRun(g)||duel(g)?p:0);break;
   case 13:put(x);g.bonus=8;break;
   case 15:{
    put(x);
    if(g.net&&p!==g.net.my)break;
    const prev=g.log.find(m=>m.p===p&&m.skill>=0);
    const borrowed=prev?.via??prev?.skill??10;
    if(!a.hand.includes(borrowed)&&borrowed!==i){
     a.hand.push(borrowed);g.newCards.push(borrowed);
    }else g.newCards.push(...draw(g,p,1));
    break;
   }
   case 16:put(x,0);put(y);break;
   case 4:case 17:
    put(x);put(y,3);address=pos(x)+' 落子 · 封锁位置 '+pos(y);break;
   case 18:put(x);for(const j of area(x))if(b[j]===p&&!g.shield[j])g.shield[j]=true;break;
   case 19:{
    put(x);
    const eligible=POINTS.filter(j=>b[j]===q&&!g.shield[j]&&(!quietTurn(g)||!makesFive(b,j,p)));
    if(eligible.length){const stolen=pick(publicRoll(g),eligible);put(stolen);address+=' · 偷取 '+pos(stolen)}
    else address+=' · 无可偷取的棋子';
    break;
   }
   case 20:put(x);if(!b[224-x]){put(224-x);address+='、'+pos(224-x)}break;
   case 21:put(x,p,true);break;
   case 22:put(x);g.heal=true;break;
   case 23:put(x,3);put(y,q);break;
   case 24:put(x,p,true);put(y,p,true);address=targets.map(pos).join('、');break;
   case 0:put(x,3);g.sand=x;address+=' · 封锁一手';break;
   case 26:put(x);address+=' · 静水生波，跳过'+owner(q)+'一手，'+owner(p)+'再落一子';break;
   case 27:
    jackpot=dice(publicRoll(g))<.15;
    if(!(tower(g)&&p===2)&&card===27&&jackpot&&g.mode!==6&&!(first&&has(g,'bell')))a.hand=a.hand.filter(k=>k!==27);
    address=jackpot?'命中 · 直接获胜':card===14?'未命中 · 本手结束':g.mode===6?'未命中 · 进入冷却':'未命中 · 手牌保留，本手结束';
    break;
   case 29:{
    const count=3+Math.floor(dice(publicRoll(g))*Math.min(3,order.length-2));
    const gone=order.slice(-count).reverse();
    for(const k of gone)put(k,0);
    address='撤回 '+count+' 子 · '+gone.map(pos).join('、');
    break;
   }
   case 6:for(const j of area(x))if(canClear(g,j))put(j,0);break;
  }
 }
 if(Number.isInteger(oldSand)){
  if(g.b[oldSand]===3&&g.sand!=null){g.b[oldSand]=0;g.shield[oldSand]=false}
  if(i!==0)g.sand=null;
 }
 g.order=order.filter(k=>g.b[k]===1||g.b[k]===2);
 if(tower(g)&&(p===2||i===26))tickEnemy(g,p===2?card:-1);
 a.moves++;a.ban=Math.max(0,Number(a.ban||0)-1);
 const record={p,text,address,skill:i};
 if(card===14)record.via=14;
 g.log.unshift(record);
 if(tower(g))loot.trigger(g,p,i,x);
 function checkResult(){
  const own=check(g.b,p),other=own?null:check(g.b,q);
  if(own||other){g.win=own||other;settle(g,own?p:q);return true}
  return false;
 }
 if(jackpot){settle(g,p);return true}
 if(checkResult())return true;
 // A shadow occupies its point but is neither a real stone nor a removable block.
 // Resolve the previous pair only when its owner is about to act.
 if(i!==26||!g.b.includes(0)){
  const born=POINTS.filter(k=>g.b[k]===q+3);
  for(const k of born){g.b[k]=q;g.order.push(k);g.effects.push(k)}
  if(born.length){
   record.address+=' · '+owner(q)+'虚影成真 '+born.map(pos).join('、');
   if(checkResult())return true;
  }
 }
 // Delay a mark across a stolen turn, just like shadow materialization.
 const mark=g.mark;
 g.mark=g.pending||(i===26?mark:null);delete g.pending;
 if(mark&&mark.by===q&&i!==26){
  const k=mark.k;
  if(g.b[k]===p&&!g.shield[k]){
   g.b[k]=q;g.last.push(k);g.effects.push(k);g.changedMark=k;
   g.log[0].address+=' · '+owner(q)+'策反 '+pos(k);
   if(checkResult())return true;
  }else g.log[0].address+=' · 标记失效';
 }
 // 先判胜及虚影、策反，再按完整回合更换首领封锁。悔棋可连同随机种子一起回退。
 if(bossFight(g)&&endsRound(record)&&completedRounds(g)%10===0){
  shiftBossBlocks(g);
  // 完整坐标只放在战报里，避免手机状态栏被八个坐标挤高。
  record.shifted='首领封锁更换为 '+(g.bossBlocks.map(pos).join('、')||'无');
 }
 if(!g.b.includes(0)&&!Number.isInteger(g.sand)){
  settle(g,0);
 }
 else{
  if(tower(g)&&p===1&&encoreIn(g)===12)encore(g);
  if(randomMode(g)&&a.moves%drawEvery(g,p)===0)g.newCards.push(...draw(g,p,1));
  bonusDraw(g,p,i,startedFull);
  if(i===26){
   const skipped=g.ps[q];
   skipped.ban=Math.max(0,(skipped.ban||0)-1);
   skipped.cd=skipped.cd.map(c=>Math.max(c-1,0));
  }
  g.turn=i===26?p:q;
  const next=g.ps[g.turn];
  // 黑先白后，白方交回黑方才完成一轮。借能、破招和静如止水的中途都不结算。
  if(endsRound(record)&&!plain(g)&&g.mode!==6){
   for(const side of [a,next]){
    if(side.debt>0)side.debt--;
    else side.e=Math.min(8,side.e+1);
   }
  }
  next.cd=next.cd.map(c=>Math.max(c-1,0));
  if(!g.b.includes(0)&&Number.isInteger(g.sand)){
   g.b[g.sand]=0;g.sand=null;g.log[0].address+=' · 无处可下，解除临时封锁';
  }
 }
 return true;
}

// 先找五连，再估算活四、双活三和跳子。高难度会试算对方最强的应手。
function evaluateAt(b,k,p){
 let sum=0,threes=0,fours=0;
 for(let [dx,dy] of LINES){
  let n=1,open=0,extra=0;
  for(let sign of [-1,1]){
   let j=1;
   while(b[near(k,dx,dy,sign*j)]===p){n++;j++}
   if(b[near(k,dx,dy,sign*j)]===0){
    open++;j++;
    let count=0;while(b[near(k,dx,dy,sign*j)]===p){count++;j++}
    extra=Math.max(extra,count);
   }
  }
  if(n>=5)return 1e7;
  if(!open)continue;
  if(n===4){sum+=open===2?130000:12000;fours++}
  else if(n+extra>=4){sum+=7400;fours++}
  else if(n===3){sum+=open===2?3900:470;if(open===2)threes++}
  else if(n+extra===3){sum+=open===2?1300:220}
  else sum+=(n===2?100:5)*open*open+(extra?110:0);
 }
 if(fours>1)sum+=120000;
 if(threes&&fours)sum+=75000;
 if(threes>1)sum+=41000;
 return sum;
}
function rankedMoves(b,level){
 let a=[];
 for(const k of POINTS)if(!b[k]){
  let attack=evaluateAt(b,k,2),guard=evaluateAt(b,k,1);
  let v=attack+guard*[.42,.78,1.03,.96][level]-Math.hypot(col(k)-7,row(k)-7);
  a.push({k,attack,guard,v});
 }
 return a.sort((a,b)=>b.v-a.v);
}
function replySearch(b,moves){
 let best=null;
 for(let m of moves.slice(0,8)){
  b[m.k]=2;
  let response=rankedMoves(b,2).sort((u,v)=>v.guard+v.attack*.87-u.guard-u.attack*.87)[0];
  let score=m.v;
  if(response){
   b[response.k]=1;
   let next=rankedMoves(b,2)[0];
   score+=.48*(next?.attack||0)-response.guard*.92-(next?.guard||0)*.32;
   if(response.guard>=1e7)score=-1e9;
   b[response.k]=0;
  }
  b[m.k]=0;
  if(!best||best.score<score)best={score,k:m.k};
 }
 return best.k;
}
// Find tactical wins before spending cards. Consider both ends of threatened
// lines, protected stones, pending marks and costs. Never look at hidden cards
// or sample the real random result in advance.
// 虚影现在占位，在应手结束后成真。候选点评估用成真后的棋形，选点仍按原盘判定。
function shadowPairs(b){
 const pairs=[];
 for(const start of POINTS)for(const [dx,dy] of LINES){
  if(near(start,dx,dy,4)<0)continue;
  const gaps=[];
  for(let n=0;n<5;n++){
   const k=near(start,dx,dy,n);
   if(!b[k])gaps.push(k);
   else if(b[k]!==2){gaps.length=0;break}
  }
  if(gaps.length===2)pairs.push(gaps);
 }
 return pairs;
}
function planAI(g){
 const b=g.b,d=g.level,a=g.ps[2],shadows=b.includes(4);
 const projected=shadows?b.map(v=>v===4?1:v):b;
 const bornWin=shadows?check(projected,1):null;
 const list=rankedMoves(projected,d).filter(m=>validTarget(g,-1,m.k)),top=list[0];
 if(!top){const k=POINTS.find(j=>validTarget(g,-1,j));return k==null?null:[-1,[k]]}
 if(quietTurn(g))return [-1,[top.k]];
 const play=(i,...ts)=>[i,ts],normal=k=>play(-1,k);
 const win=list.find(m=>m.attack>=1e7);
 if(win)return normal(win.k);
 if(!counterIssue(g)){
  const k=g.mark.k;
  if(makesFive(b,k,1)||evaluateAt(b,k,2)>1200){
   // 优先保住标记子、关键堵点和受保护的棋子。
   const value=j=>(j===k?1e8:0)+(g.shield[j]?1000:0)+evaluateAt(b,j,2)+evaluateAt(b,j,1);
   const pair=POINTS.filter(j=>b[j]===2).sort((x,y)=>value(x)-value(y)).slice(0,2);
   return play(-2,...pair);
  }
 }
 const threats=list.filter(m=>m.guard>=1e7),block=threats[0]||list.reduce((u,v)=>u.guard>=v.guard?u:v);
 const danger=!!bornWin||threats.length>0;
 const cautious=danger||block.guard>=3800;
 const can=i=>canPlay(g,i);
 const moves=[...new Set([block.k,top.k,...list.slice(0,8).map(m=>m.k)])];
 const enemies=POINTS.filter(k=>b[k]===1&&!g.shield[k]).map(k=>({k,attack:evaluateAt(b,k,2),guard:evaluateAt(projected,k,1)})).sort((u,v)=>v.guard+v.attack-u.guard-u.attack);
 const mine=POINTS.filter(k=>b[k]===2).sort((k,j)=>evaluateAt(b,k,2)-evaluateAt(b,j,2));
 let baseline=danger?block.k:top.k;
 if(!danger&&d===3)baseline=replySearch(projected,list);
 if(!danger&&!cautious&&!shadows&&d===0&&top.attack<3900&&dice(g)<.22)baseline=pick(g,list.slice(0,Math.min(4,list.length))).k;
 if(plain(g)||a.ban||tower(g)&&waitToCast(g)||!skillList(g,2).length)return normal(baseline);
 const options=[];
 function add(i,...ts){
  if(!ts.every((k,j)=>validTarget(g,i,k,ts.slice(0,j))))return;
  if(steps(g,i).length===ts.length)options.push([i,ts]);
 }
 add(-1,baseline);
 if(!danger)add(-1,block.k);
 for(const card of skillList(g,2)){
  if(!can(card))continue;
  const i=effectOf(g,card);
  switch(i){
   case 0:case 1:
    for(const m of enemies.filter((m,j)=>j<5||bornWin?.includes(m.k)))add(card,m.k);break;
   case 2:
    for(const [x,y] of shadowPairs(b))add(card,x,y);
    for(const k of moves.slice(0,6)){
     const next=b.slice();next[k]=2;
     const choices=[...moves.slice(0,4)];
     let best=-1,val=-1;
     for(const j of POINTS)if(next[j]===0){
      const v=evaluateAt(next,j,2);
      if(v>val){val=v;best=j}
     }
     for(const j of new Set([...choices,best]))if(j>=0)add(card,k,j);
    }break;
   case 3:
    for(const k of mine.slice(0,2))for(const j of moves.slice(0,2))add(card,k,j);
    for(const k of POINTS.filter(k=>b[k]===1).sort((x,y)=>evaluateAt(projected,y,1)-evaluateAt(projected,x,1)).filter((k,j)=>j<4||bornWin?.includes(k))){
     for(const j of mine.slice(0,2))add(card,k,j);
     if(danger||cautious)add(card,k,list[list.length-1].k)
    }break;
   case 4:case 17:{
    // 两个端点可以在同一手堵住，也可一边进攻、一边阻断对手。
    const stops=list.slice().sort((u,v)=>v.guard-u.guard).slice(0,4);
    for(const k of moves.slice(0,6))for(const stop of stops)if(k!==stop.k)add(card,k,stop.k);
    break;
   }
   case 5:
    for(const k of mine.slice(0,2))for(const e of enemies.filter((m,j)=>j<4||bornWin?.includes(m.k)))add(card,k,e.k);break;
   case 6:{
    const centers=[...new Set(POINTS.filter(k=>projected[k]===1&&canClear(g,k)).flatMap(area))];
    const score=k=>area(k).reduce((n,j)=>n+(g.shield[j]?0:projected[j]===1?1:projected[j]===2?-1:0),0);
    // 即使只能打掉一枚虚影，或者要牺牲己棋，也要保留能解除绝杀的清理中心。
    for(const [j,k] of centers.sort((x,y)=>score(y)-score(x)).entries()){
     if(j<5&&score(k)>0||shadows&&area(k).some(v=>b[v]===4||bornWin?.includes(v)))add(card,k);
    }
    break;
   }
   case 7:case 10:case 11:case 18:
    if(steps(g,i).length===0)add(card);
    else if(!isRun(g)&&!duel(g)&&i===10){for(const k of mine.slice(-2))add(card,k)}
    else for(const k of moves.slice(0,3))add(card,k);
    break;
   case 8:if(!danger&&a.hand.length<3)add(card);break;
   case 9:if(!cautious&&a.e<=3&&a.moves>0)add(card);break;
   case 12:for(const k of POINTS)if(b[k]===3)add(card,k);break;
   case 26:if(cautious||top.attack>=3900)for(const k of moves.slice(0,4))add(card,k);break;
   case 27:if(threats.length>=2)add(card);break;
   case 29:if(cautious||danger)add(card);break;
  }
 }
 let best=-Infinity,decision=normal(baseline);
 for(const [card,ts] of options){
  const i=effectOf(g,card);
  const [x,y]=ts,grid=b.slice();
  if(i<0||[7,10,11,12,18,26].includes(i)){if(x!==undefined)grid[x]=2}
  if(i===29)for(const k of stoneOrder(g).slice(-3))grid[k]=0;
  if(i===2){grid[x]=grid[y]=5}
  if(i===0)grid[x]=3;
  if(i===1&&isRun(g))grid[x]=2;
  if(i===3||i===5){grid[x]=b[y];grid[y]=b[x]}
  if(i===4||i===17){grid[x]=2;grid[y]=3}
  if(i===6)for(const j of area(x))if(canClear(g,j))grid[j]=0;
  if(shadows&&i!==9)for(const k of POINTS)if(grid[k]===4)grid[k]=1;
  if(i!==9&&i!==26&&g.mark?.by===1&&grid[g.mark.k]===2&&!(i===18&&area(x).includes(g.mark.k)))grid[g.mark.k]=1;
  if(check(grid,2))return [card,ts];
  const loses=check(grid,1);
  if(loses)continue;
  // Count immediate replies only in the vicinity of existing stones.
  let risk=0,force=0,forks=0,loss=0;
  for(const k of POINTS)if(!grid[k]||k===g.sand){
   const enemy=evaluateAt(grid,k,1);
   if(enemy>=1e7)loss++;
   risk=Math.max(risk,enemy);
   const attack=evaluateAt(grid,k,2);
   if(attack>=1e7)forks++;
   force=Math.max(force,attack);
  }
  const placed=ts.filter(k=>grid[k]===2);
  let score=placed.reduce((v,k)=>v+Math.log1p(evaluateAt(grid,k,2))*1.8,0);
  score+=Math.log1p(force)*2.5-Math.log1p(risk)*2.4;
  if(forks>=2)score+=340;else if(forks)score+=68;
  if(i===29&&!loss&&danger)score+=14;
  if(i===2){
   const future=grid.map(v=>v===5?2:v);
   if(check(future,2)&&!loss)score+=650;
   else score+=ts.reduce((s,k)=>s+Math.log1p(evaluateAt(future,k,2)),0);
  }
  if(i===26)score+=danger?32:20;
  else if(loss)score-=i===27?8000:10000+loss*500;
  if(i===-1)score+=x===baseline?5:0;
  else{
   score-=cost(g,card)*.8;
   score+=({0:5,1:9,2:6,7:g.ps[1].ban?0:12,8:1,9:4,10:7,11:10,12:6,18:10}[i]||0);
   if(i===1&&!isRun(g)&&evaluateAt(b,x,2)>=1e7)score+=100;
   if(i===6)score+=area(x).reduce((v,k)=>v+(projected[k]===1&&!grid[k]?9:b[k]===2&&!grid[k]?-8:0),0);
   if(i===0||i===1)score+=Math.log1p(evaluateAt(projected,x,1))*1.7;
   if(i===2&&top.attack<1000&&!cautious)score-=10;
   if(tower(g)&&g.run.foe==='mid'&&!cautious)score-=3;
  }
  if(score>best){best=score;decision=[card,ts]}
 }
 // 虚影即将连五且所有常规应手都输，先尝试借能解围，再考虑概率绝招。
 if(bornWin&&best===-Infinity){
  const hand=skillList(g,2);
  const finisher=hand.find(card=>effectOf(g,card)===27&&can(card));
  const loan=hand.find(card=>effectOf(g,card)===9&&can(card));
  if(loan!=null&&a.e<8&&hand.some(card=>[0,3,5,6,27,29].includes(effectOf(g,card))&&cost(g,card,2)>a.e&&cost(g,card,2)<=a.e+4))return play(loan);
  if(finisher!=null)return play(finisher);
 }
 return decision;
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
let threaded=!!engineURL&&typeof Worker==='function'&&/^https?:$/.test(location.protocol);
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
  if(!thinker)thinker=new Worker(engineURL);
  thinker.onmessage=({data:result})=>{
   if(result.id!==id||!valid())return;
   if(!Number.isInteger(result.seed))return fallback();
   clearTimeout(watchdog);++job;
   G.seed=result.seed;
   commit(result.move);
  };
  thinker.onerror=e=>{e.preventDefault();fallback()};
  thinker.onmessageerror=fallback;
  watchdog=setTimeout(fallback,1450);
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
const skillPic=i=>pic(i<=24?i:({26:25,27:26,29:27})[i]);
const stone=p=>'<i class="stone '+(p===2?'white':'')+'"></i>';
const avatar=(i,p)=>'<span class="avatar" style="background-position:'+(i%3)*50+'% '+(i>2?100:0)+'%">'+stone(p)+'</span>';
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const titleOf=g=>tower(g)?chapter(g.run)+' · '+towerName(g):MODES[g.mode][0];
const botTurn=()=>vsAI(G)&&G.turn===2&&G.winner===null;
const hpView=g=>'<span class="hp line" aria-label="剩余 '+g.run.hp+' 条命" title="剩余 '+g.run.hp+' 条命">'+repeat(g.run.max||3,k=>icon('heart',k<g.run.hp?'':'empty'))+'</span>';
const boardSize=1200,offset=67,space=(boardSize-offset*2)/14;
const center=k=>[offset+col(k)*space,offset+row(k)*space];
// All game coordinates remain in the original 1200-unit space.
// Allocate the physical buffers only when a match is actually visible.
let backing=null, surfaceSize=0, surfaceGrid=0;
const pieceSprites=[];
function sizeBoard(){
 const rect=canvas.getBoundingClientRect();
 const w=rect.width||Math.min(640,window.innerWidth||640);
 const pixels=Math.min(boardSize,Math.max(640,Math.ceil(w*Math.max(1.6,Math.min(2.35,window.devicePixelRatio||1)))));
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
 cancelAI(true);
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
function stoneBase(x,y,r,p){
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
 const c=backing.getContext('2d'),W=boardSize;
 c.setTransform(surfaceSize/W,0,0,surfaceSize/W,0,0);
 c.save();c.shadowColor='#5a2707c0';c.shadowBlur=17;c.strokeStyle='#874713';c.lineWidth=7;c.strokeRect(0,0,W,W);c.restore();
 c.lineWidth=2;c.strokeStyle='#874713a3';c.strokeRect(12,12,W-24,W-24);
 c.fillStyle='#71451e';c.font='500 23px Georgia,serif';c.textAlign='center';c.textBaseline='middle';
 for(let j=0;j<N;j++){
  const at=offset+j*space,lw=j===0||j===14?3:1.8;
  path(c,offset,at,W-offset,at,'#663d1f',lw);path(c,at,offset,at,W-offset,'#663d1f',lw);
  for(let side of [35,W-35]){c.fillText('ABCDEFGHIJKLMNO'[j],at,side);c.fillText(j+1,side,at+1)}
 }
 for(let k of [48,56,112,168,176])circle(c,...center(k),8,'#51311b');
 for(let i=0;i<4;i++){
  c.save();c.translate(i===1||i===2?W:0,i>=2?W:0);c.rotate(Math.PI*i/2);
  c.translate(12,12);c.scale(.59,.59);c.translate(-12,-12);c.lineWidth=4;c.strokeStyle='#794015c9';c.beginPath();c.moveTo(12,76);c.lineTo(26,76);c.lineTo(26,27);c.lineTo(46,27);c.lineTo(46,45);c.lineTo(36,45);c.lineTo(36,36);c.lineTo(76,36);c.lineTo(76,12);c.stroke();c.restore();
 }
}
function drawStone(k,p){
 const [x,y]=center(k),r=33;
 if(p===3){
  ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);
  const royal=G.bossBlocks?.includes(k),ink=royal?'#ffe59b':'#c2e3de';
  ctx.fillStyle=royal?'#893e22':'#3c5961';ctx.strokeStyle=royal?'#492315':'#203937';ctx.lineWidth=3;ctx.fillRect(-21,-21,42,42);ctx.strokeRect(-21,-21,42,42);
  if(royal){ctx.strokeStyle=ink;ctx.lineWidth=2.5;ctx.strokeRect(-16,-16,32,32)}
  path(ctx,-10,0,10,0,ink,4);path(ctx,0,-10,0,10,ink,4);ctx.restore();return;
 }
 stoneBase(x,y,r,p);
 if(G.shield[k]){
  const ring=radius=>{circle(ctx,x,y,radius,'#115259',6);circle(ctx,x,y,radius,'#78fce7',3)};
  ring(r+2);
  if(G.shield[k]===2)ring(r-7);
 }
 if(G.last.includes(k))circle(ctx,x,y,6.5,p===1?'#ffd085':'#c04124');
}
function paint(){
 if(view!=='game')return;
 if(!ctx||surfaceGrid!==N)sizeBoard();
 ctx.clearRect(0,0,boardSize,boardSize);
 ctx.drawImage(backing,0,0,boardSize,boardSize);
 for(let k=0;k<225;k++)if(G.b[k]){
  if(G.b[k]<=3){drawStone(k,G.b[k]);continue}
  const [x,y]=center(k);
  ctx.save();ctx.globalAlpha=.46;drawStone(k,G.b[k]-3);ctx.globalAlpha=1;
  ctx.setLineDash([11,6]);circle(ctx,x,y,34,'#773ec0',5);ctx.setLineDash([]);
  ctx.fillStyle='#502385';ctx.textAlign='center';ctx.font='bold 28px serif';ctx.fillText('影',x,y+10);ctx.restore();
 }
 if(G.mark){
  const [x,y]=center(G.mark.k);
  circle(ctx,x,y,37,'#ffdf75',6);circle(ctx,x,y,30,'#d43b24',4);
 }
 if(Number.isInteger(G.sand)){
  const [x,y]=center(G.sand);circle(ctx,x,y,32,'#f8c663',4);
  path(ctx,x-12,y-12,x+12,y+12,'#ffd17d',5);path(ctx,x+12,y-12,x-12,y+12,'#ffd17d',5);
 }
 if(G.win.length){
  path(ctx,...center(G.win[0]),...center(G.win[4]),'#c54128',7);
  for(let k of G.win)circle(ctx,...center(k),35,'#d34a2e',5);
 }
 if(G.winner!==null||waiting(G)||botTurn())return;
 const aiming=effectOf(G,sel);
 if(aiming!==-1){
  for(let k of POINTS)if(G.b[k]&&validTarget(G,aiming,k,targets)&&aiming!==6){
   const radius=G.shield[k]?16:36;
   circle(ctx,...center(k),radius,'#ae4c15',5);circle(ctx,...center(k),radius,'#ffdf6b',3);
  }
  if(targets.length){
   const k=targets[0];
   if([2,4,17,24].includes(aiming)){ctx.globalAlpha=.76;drawStone(k,G.turn);ctx.globalAlpha=1}
   circle(ctx,...center(k),G.shield[k]?16:36,'#c43f1e',5);
  }
 }
 if(hover>=0&&validTarget(G,aiming,hover,targets)){
  if(aiming===20&&hover!==112&&!G.b[224-hover]){ctx.globalAlpha=.6;drawStone(224-hover,G.turn);ctx.globalAlpha=1}
  if([12,18].includes(aiming)&&tower(G))for(const j of area(hover))circle(ctx,...center(j),29,'#085a5caa',3);
  let [x,y]=center(hover);
  if(aiming===6){for(let k of area(hover)){const [X,Y]=center(k);ctx.fillStyle='#c436283f';ctx.fillRect(X-space/2,Y-space/2,space,space)}}
  else if(!G.b[hover]){ctx.globalAlpha=.44;drawStone(hover,aiming===3&&targets.length?G.b[targets[0]]:(aiming===4||aiming===17)&&targets.length?3:G.turn);ctx.globalAlpha=1}
  circle(ctx,x,y,G.shield[hover]?14:34,'#9e3d1d',3);
 }
 drawTouchRing();
}
function stageView(){

 if(tower(G)){
  $('stage').innerHTML='<button data-do="journey" class="line stageName"><span class="chapter serif">'+chapter(G.run)+'</span><h2>'+towerName(G)+'</h2>'+icon('down')+'</button>'+coins(G.run.coins)+hpView(G);
  return;
 }
 $('stage').innerHTML= '<div class="line stageName"><span class="chapter serif">'+(vsAI(G)?LEVELS[G.level]:'双人')+'</span><h2>'+MODES[G.mode][0]+'</h2></div><button class="soft" data-do="mode">更多玩法 '+icon('down')+'</button>';
}
function playerView(p){
 let a=G.ps[p],me=G.turn===p&&G.winner===null,ai=p===2&&vsAI(G),face=p===1?0:tower(G)?FOES[G.run.foe].face:vsAI(G)?1+G.level:2;
 let name=G.net?(G.net.my===p?'我方':'好友'):vsAI(G)?ai?(tower(G)?towerName(G):'电脑 · '+LEVELS[G.level]):'我方':'玩家'+NUM[p-1];
 let tag=me?(ai?'思考中':'行动中'):p===1?'黑方':'白方';
 if(tower(G)&&ai&&!me)tag=FOES[G.run.foe].grade+' · 白方';
 if(a.ban)tag='禁言 '+Number(a.ban)+' 回合';else if(a.debt)tag='停回能 '+a.debt;
 return '<div class="player '+(me?'turn':'')+'"><div class="line">'+avatar(face,p)+'<div><strong>'+name+'</strong><small class="'+(me?'turnTag':'')+'">'+(ai?'AI · ':'')+tag+'</small></div></div>'+
 (plain(G)?'':'<div class="energy" aria-label="能量 '+a.e+' 点">'+icon('bolt')+'<div class="pips">'+repeat(8,j=>'<i class="'+(j<a.e||G.mode===6?'lit':'')+'"></i>')+'</div><span>'+(G.mode===6?'∞':'<b>'+a.e+'</b> / 8')+'</span></div>')+'</div>';
}
function escapeEntry(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')}
const handsPlayed=g=>g.log.reduce((n,m)=>n+Number(!m.continued),0);
function entries(){
 let hand=handsPlayed(G);
 return G.log.map(({p,text,relics,address,continued,shifted})=>'<div class="entry"><small>'+(continued?'+':hand--)+'</small>'+stone(p)+'<span>'+escapeEntry(text)+'</span><small>'+escapeEntry(address)+(shifted?'<br>'+escapeEntry(shifted):'')+(relics?'<br><span class="relicNote">'+escapeEntry(relics)+'</span>':'')+'</small></div>').join('')||'<div class="emptylog">'+icon('grid')+'黑方先行，横竖斜连成五子获胜</div>';
}
function cardHTML(i,p){
 let a=G.ps[p],spent=i!==10&&a.used.includes(i)||G.mode===6&&a.cd[i]>0,c=cost(G,i,p);
 const effect=effectOf(G,i,p),sealed=duel(G)&&FINISH.includes(effect)&&a.moves<3;
 const tip=i===14?(lastEnemySpell(G,p)==null?'对手未施法，改用':'立即施放')+'「'+SKILLS[effect][0]+'」 · '+effectText(G,i,effect):desc(G,i);
 let price=sealed?'<label>4 手起</label>':spent?'<label>'+(G.mode===6?'冷却 '+a.cd[i]:'已用')+'</label>':G.mode===6?'':icon('bolt')+c;
 return '<button data-skill="'+i+'" class="card '+(spent?'spent ':'')+(sealed?'sealed ':'')+(a.e<c&&G.mode!==6?'needEnergy ':'')+(sel===i?'selected':'')+'" aria-pressed="'+(sel===i)+'" title="'+((botTurn()||waiting(G))?'等待对方行动':why(G,i)||tip)+'">'+skillPic(i)+'<span class="words"><strong>'+SKILLS[i][0]+'</strong><small>'+tip+'</small></span><span class="cost '+(a.e<c?'low':'')+'">'+price+'</span></button>';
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
 const tag=!a.hand.length?'无技能':left&&a.castAt!=null?'冷却 '+left+' 回合':a.ban?'禁言 '+Number(a.ban)+' 回合':left?'再下 '+left+' 手解禁':!ready.length?'单招冷却中':ready.some(i=>cost(G,i,2)<=a.e)?'已解禁':'蓄能中';
 const locks=bossFight(G)?'<span class="bossClock">首领封锁 '+(G.bossBlocks?.length||0)+' 处<small>还剩 '+shiftIn(G)+' 回合更换</small></span>':'';
 el.innerHTML=locks+'<span>'+icon('eye')+' 对手明牌 <small>'+tag+'</small>'+icon('arrow')+'</span>'+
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
 let foot=G.winner!==null?'本局已结束':plain(G)?'无禁手，连续五子或以上获胜':tower(G)?'再行动 <b>'+encoreIn(G)+'</b> 次观众救场':randomMode(G)?'再行动 <b>'+nextDraw(G,p)+'</b> 次抽牌':G.mode===6?'除免死金牌外，冷却 3 回合':'除免死金牌外，每招限用 1 次';
 if(G.winner===null&&fullEligible(G,p)&&a.e===8&&!masked)foot+=' · 满能 '+fullIn(a)+' 手补牌';
 $('handFoot').innerHTML=icon('time')+'<span>'+foot+'</span>'+(tower(G)?'<button data-do="journey">'+icon('tower')+'路线</button>':privateGame(G)&&!masked?'<button data-do="cover">'+icon('hide')+'收起手牌</button>':duel(G)?'<small>'+icon('hide')+' 双方暗牌</small>':'');
}
function cardBacks(){
 return '<div class="backs">'+repeat(3,()=>'<i>'+icon('cards')+'</i>')+'</div>';
}

function statusView(){
 const last=G.log[0];
 const hint=last&&(G.net&&last.p!==G.net.my||vsAI(G)&&last.p===2||privateGame(G))?'对手'+escapeEntry(last.text)+(last.address?' '+escapeEntry(last.address):''):(plain(G)?'点击棋盘落子':'落子或使用技能');
 const ai=botTurn(),done=G.winner!==null,a=G.ps[G.turn],act=G.net?'轮到你':vsAI(G)?'轮到你':'轮到'+owner(G.turn);
 let status=G.net&&netUndo.active()?'正在确认悔棋…':done?G.winner===0?'平局':owner(G.winner)+'获胜':waiting(G)?(connected()?'等待好友落子…':'等待重新连接…'):ai?'对手思考中…':sel===-2?'破招 · 选'+steps(G,sel)[targets.length]+'移除':a.ban?'已被禁言，请普通落子':sel>=0?spellName(sel,effectOf(G,sel))+' · 请选择'+steps(G,sel)[targets.length]:'<b>'+act+'</b><small>'+hint+'</small>';
 const round=1+completedRounds(G);
 $('status').innerHTML='<i class="statusDot"></i><span>'+(done?'':'第 '+round+' 回合 · ')+status+'</span>';
 const notice=$('ruleNotice');
 const messages=[];
 if(!done&&last?.shifted)messages.push('首领封锁已更换 · '+G.bossBlocks.length+' 处');
 const defend=$('defend');
 defend.hidden=!canCounter(G)||ai||waiting(G)||sel!==-1;
 if(!defend.hidden)defend.textContent='破招 · 3 能量＋2 子';
 if(!done&&G.b.some(v=>v>3))messages.push('虚影占位 · 轮到施法方时成真');
 if(!done&&G.mark)messages.push(pos(G.mark.k)+' 已标记 · 移走或保护可解'+(defend.hidden?'':'，也可点破招'));
 if(!done&&Number.isInteger(G.sand))messages.push(pos(G.sand)+' 本手封锁');
 if(!done&&G.log[0]?.skill===9)messages.push('借款到账 · '+owner(G.turn)+'继续行动');
 if(!done&&quietTurn(G))messages.push(owner(G.turn)+' 追加落子 · 本手不可连五或长连');
 if(!done&&G.fullBonus)messages.push(owner(G.fullBonus)+' 满能补牌 +1');
 if(Number.isInteger(G.changedMark))messages.push(pos(G.changedMark)+' 已策反');
 const message=messages.join('　');
 if(notice.textContent!==message){
  notice.hidden=!message;notice.textContent=message;
  if(message&&notice.animate){
   const fade=matchMedia('(prefers-reduced-motion: reduce)').matches?1:260;
   notice.getAnimations?.().forEach(a=>a.cancel());
   notice.animate([{opacity:1},{opacity:0}],{delay:3400,duration:fade,fill:'forwards'});
  }
 }
 $('undo').hidden=sel!==-1||done&&!canUndoLoss();$('cancel').hidden=sel===-1;$('cancel').textContent=sel===-2?'取消破招':'取消技能';$('resultBtn').hidden=!done;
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
 $('items').innerHTML=isRun(G)?icon('gem')+'宝物'+(G.run.items.length?G.run.items.map(k=>relicPic(k)).join(''):'<small>过关后可选取</small>'):'<small>'+icon('time')+' 第 '+(handsPlayed(G)+Number(G.winner===null))+' 手</small>';
 if(tower(G))$('items').innerHTML=icon('gem')+'行囊 <small>'+G.run.kit.length+' 招 · '+G.run.items.length+' 宝物</small>';
 $('items').disabled=!isRun(G);
 $('logBtn').innerHTML=icon('log')+'战报'+icon('arrow');
 $('statsBtn').innerHTML=icon('medal')+'<span>战绩</span>';$('help').innerHTML=icon('book')+'<span>玩法</span>';
 soundView();paint();
}

// 新旧版本保留独立存档，若浏览器能读到旧版，则首次复制其已有棋局和战绩。
const KEY='skillGomoku.v5.0';
let memoryOK=true;
function read(key){try{if(window.songSave?.signed)return key===KEY?window.songSave.read(KEY):null;return JSON.parse(localStorage.getItem(key))}catch{return null}}
const usable=g=>g&&MODES[g.mode]&&g.ps?.length===3&&g.b?.length===225&&Array.isArray(g.run?.items)&&Array.isArray(g.log)&&(!tower(g)||[9,10,11].includes(g.run.paths?.length)&&!!g.run.paths[g.run.floor]);
const ongoing=g=>usable(g)&&(isRun(g)?g.run.hp>0&&g.run.phase!=='over':g.winner===null);
let upgradedSave=false;
// 旧版把所有保护存成布尔值。按历史位置找回仍在盘上的金牌。
function recoverGold(g){
 if(g.goldVersion===1)return;
 g.goldVersion=1;
 let gold=new Set();
 for(const m of g.log.slice().reverse()){
  const i=m.skill,t=m.address||'';
  const pts=(t.match(/[A-O](?:1[0-5]|[1-9])/g)||[]).map(s=>point(s.charCodeAt(0)-65,+s.slice(1)-1));
  const [x,y]=pts;
  if(i===8){gold=new Set([...gold].map(k=>point(14-row(k),col(k))));continue}
  if(x===undefined)continue;
  if(i===10)gold.add(x);
  if((i===3||i===5)&&gold.delete(x))gold.add(y);
  if(i===6)for(const k of area(x))gold.delete(k);
  if(i===29)for(const k of pts)gold.delete(k);
 }
 for(const k of gold)if(g.shield[k]===true){g.shield[k]=2;upgradedSave=true}
}
function mergeCards(g){
 if(!usable(g))return;
 // 旧存档中尚未回应的绝杀按新规则结算，避免恢复为可落子的局面。
 if(g.crisis===1||g.crisis===2){
  if(g.winner===null){
   g.turn=g.crisis;settle(g,g.crisis);
   if(g.log[0]?.skill===27)g.log[0].address='命中 · 直接获胜';
  }
  delete g.crisis;upgradedSave=true;
 }
 recoverGold(g);
 if(bossFight(g)&&!Array.isArray(g.bossBlocks)){shiftBossBlocks(g);upgradedSave=true}
 const id=i=>i===25?0:i===28?6:i;
 const merge=(o,key)=>{
  if(!Array.isArray(o?.[key]))return;
  const before=o[key],after=[...new Set(before.map(id))];
  if(before.some((x,j)=>x!==after[j])){o[key]=after;upgradedSave=true}
 };
 for(const a of g.ps.slice(1)){
  for(const k of ['hand','bag','used'])merge(a,k);
  for(const k of [25,28])if(a.cd?.[k]){
   a.cd[id(k)]=Math.max(a.cd[id(k)]||0,a.cd[k]);a.cd[k]=0;upgradedSave=true;
  }
 }
 const run=g.run;
 for(const k of ['kit','enemy','borrowed','offer'])merge(run,k);
 if(restoreEnemy(g))upgradedSave=true;
 if(tower(g)&&['shop','chest'].includes(run.phase)&&run.offer)run.offer=distinctStock(run,run.offer);
 for(const node of run.paths?.flat()||[])merge(node,'skills');
 merge(g,'newCards');
 g.lastCast=id(g.lastCast);
 for(const m of g.log)if(m.skill>=0){
  m.skill=id(m.skill);
  if(SKILLS[m.skill])m.text=spellName(m.via??m.skill,m.skill);
 }
 for(const m of g.net?.moves||[])m.i=id(m.i);
}
function loadData(){
let data=read(KEY);
if(data?.v!==5||!data.slots||!data.stats||!data.meta){
 const old=read('skillGomoku.v4.0'),o=read('gomokuStats')||{},num=k=>Number.isSafeInteger(o[k])&&o[k]>0?o[k]:0;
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
for(const slot of Object.values(data.slots)){mergeCards(slot?.g);mergeCards(slot?.prev)}
mergeCards(data.room);
return data;
}
let data=loadData();
const resume=data.slots[data.last]?.g;
let G=usable(resume)?resume:newGame(8);
let undoList=usable(data.slots[G.mode]?.prev)?[data.slots[G.mode].prev]:[];
let limited=true,visibleHand=false,view='hall';
let sel=-1,targets=[],hover=-1,audio=null,timer=0,toastTimer,decision=null,modalKind='',chosen=G.mode,difficulty=G.level;
const dlg=$('dialog');
dlg.addEventListener('close',()=>{if(!dlg.open)document.documentElement.classList.remove('dialogOpen')});
function save(initial=false){
 data.active=view!=='hall';
 if(data.active&&G.net){data.room=G}
 else if(data.active){
  data.last=G.mode;
  data.slots[G.mode]={g:G,prev:undoList.length?undoList[undoList.length-1]:null};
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
function tone(n,len=.16,delay=0,kind='sine'){
 if(!data.sound)return;
 try{
  audio=audio||new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume();
  const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+delay;
  o.type=kind;o.frequency.setValueAtTime(n,t);o.frequency.exponentialRampToValueAtTime(n*.93,t+len);
  v.gain.setValueAtTime(.0001,t);v.gain.exponentialRampToValueAtTime(.075,t+.007);v.gain.exponentialRampToValueAtTime(.0001,t+len);
  o.connect(v);v.connect(audio.destination);o.start(t);o.stop(t+len+.01);
 }catch{}
}
let spellTimer;
function hideCast(){clearTimeout(spellTimer);$('spellNotice').hidden=true}
function effectText(g,card,i){
 if(card===14){
  if(i===10)return (isRun(g)||duel(g))?'落一枚免死金牌保护的棋子':'保护一枚己棋，可抵挡天降正义';
  if(i===27)return '15% 直接获胜，未命中结束本手';
 }
 return desc(g,i);
}
function castNotice(p,i){
 if(!SKILLS[i])return;
 const foe=G.net?p!==G.net.my:vsAI(G)&&p===2;
 const who=G.net?(foe?'好友':'我方'):vsAI(G)?(foe?(tower(G)?towerName(G):'电脑'):'我方'):owner(p);
 const box=$('spellNotice'),last=G.log[0],effect=last.skill;
 hideCast();box.classList.toggle('foe',foe);
 box.innerHTML=skillPic(effect)+'<span><small>'+who+' · '+owner(p)+'施法</small><strong>'+spellName(i,effect)+'</strong><span>'+effectText(G,i,effect)+'</span>'+(last?.address?'<em>'+escapeEntry(last.address)+'</em>':'')+'</span><b>×</b>';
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
function clearPick(){clearPreview();sel=-1;targets=[];hover=-1}
function cancelPick(){
 clearPick();statusView();paint();$('cards').querySelectorAll('.selected').forEach(el=>{el.classList.remove('selected');el.setAttribute('aria-pressed','false')});
}
function schedule(){
 clearTimeout(timer);cancelAI();
 if(view!=='game'||dlg.open||G.winner!==null||!botTurn())return;
 timer=setTimeout(()=>{
  if(!botTurn()||dlg.open||view!=='game')return;
  think(m=>{
  if(!m||!execute(...m))execute(-1,[G.b.indexOf(0)]);
  });
 },$('spellNotice').hidden?640:2350);
}
function recordResult(){
 if(G.recorded||G.winner===null)return;
 G.recorded=true;
 let s=data.stats,w=G.winner;
 s.games++;s[w===1?'black':w===2?'white':'draw']++;
 if(tower(G)){
  const m=data.meta;
  m.xp+=G.gained.xp;m.total+=G.gained.xp;m.best=Math.max(m.best,G.run.wins);
  if(G.run.phase==='over'){m.runs++;if(cleared(G.run))m.clears++}
 }
}
// 只向绘制层传入公开的对局结果。技能变更前保留一份盘面，便于演示消除与移子。
function activeFX(){return window.inkFX && window.inkEnabled?.() && !document.hidden}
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
let waterUntil=0;
function counterPrompt(){
 if(!canCounter(G)||waiting(G)||botTurn()||dlg.open)return;
 const reason=counterIssue(G);
 if(reason){toast(reason);return}
 hideCast();window.inkFX?.stop();
 openBox('reaction','解除策反 · '+pos(G.mark.k),
  '<p>支付 3 能量，亲自选出 2 枚己方实子移除。可选被标记或受保护的棋子。</p>'+
  '<div class="summary">选完两枚才生效。每方每局一次，禁言时也能用，破招后仍可行动。</div>'+
  '<div class="dialogActions"><button data-do="close">暂不使用</button><button class="primary" data-do="breakHit">选择棋子</button></div>');
}
function startCounter(){
 if(modalKind!=='reaction'||waiting(G)||botTurn()||counterIssue(G))return;
 closeBox();cancelPick();sel=-2;statusView();paint();
 if($('wood').getBoundingClientRect().top<0)$('wood').scrollIntoView({block:'start'});
}
function execute(i,points){
 if(waiting(G)||G.winner!==null)return false;
 const p=G.turn,human=!botTurn();
 if(human&&!G.net)remember();
 const before=previousBoard(i),prior=G.net&&netUndo.snapshot(G);
 if(!move(G,i,points)){if(human&&!G.net&&(!isRun(G)||G.undos))undoList.pop();return false}
 if(G.net){netUndo.remember(G,prior);transmit(i,points)}
 if(G.lastCast===26&&G.winner===null)waterUntil=performance.now()+(activeFX()?1100:0);
 clearPick();if(G.turn!==p)maskHand();
 if(i===-2){hideCast();tone(420);toast(human?'破招成功，可继续行动':'电脑已破招，移除 '+points.map(pos).join('、'))}
 else if(i>=0){
  data.stats.skills++;tone(285+i*21,.23);tone(570+i*21,.28,.09);
  if(G.effects.length&&!activeFX())showLastPoint(true);
  castNotice(p,i);
 }else{
  tone(p===1?490:635,.095,0,'triangle');tone(940,.049,.004);
  if(p===2&&vsAI(G))showLastPoint();
 }
 const notice=G.log[0].relics||'';
 if(tower(G)&&human&&!G.log[0].continued&&G.winner===null&&encoreIn(G)===12){
  $('cards').scrollTop=0;
  toast((notice?notice+'　':'')+'观众救场！回能 2 点'+(G.newCards.length?' · 获得「'+G.newCards.map(k=>SKILLS[k][0]).join('」「')+'」':''));
 }else if(notice)toast(notice);
 else if(G.newCards.length&&human&&vsAI(G))toast('抽到「'+G.newCards.map(k=>SKILLS[k][0]).join('」「')+'」');
 if(G.winner!==null){endEvent(before,points);return true}
 render();save();playScene(before,points);schedule();
 if(!isRun(G)&&randomMode(G))$('cards').scrollTop=0;
 return true;
}
function showLastPoint(spell=false){
 if(!canvas.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 for(const a of (spell?G.effects:G.last)){
 const [x,y]=center(a),ring=document.createElement('span');
 Object.assign(ring.style,{position:'absolute',pointerEvents:'none',border:spell?'3px solid #ffe591':'2px solid #bb481c',boxShadow:spell?'0 0 10px #ea8022,inset 0 0 10px #ea8022':'none',borderRadius:'50%',width:'6.5%',aspectRatio:'1',left:(canvas.offsetLeft+canvas.clientWidth*x/1200)+'px',top:(canvas.offsetTop+canvas.clientHeight*y/1200)+'px'});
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
 const effect=effectOf(G,i);
 if(!steps(G,effect).length){
  const text=effectText(G,i,effect)+(effect===9?'。本次实际获得 '+Math.min(8-G.ps[G.turn].e,4)+' 点能量':'');
  const detail=effect===29?'。本次将撤回 '+(stoneOrder(G).length===3?'3':'3～'+Math.min(5,stoneOrder(G).length))+' 子，封锁格不受影响':'';
  confirmBox(spellName(i,effect),text+detail+([9,26].includes(effect)?'。确认后仍由你行动。':'。施法会结束本手。'),'确认施法',()=>execute(i,[]),false,skillPic(effect));
  return;
 }
 sel=i;statusView();paint();
 let b=document.querySelector('[data-skill="'+i+'"]');if(b){b.classList.add('selected');b.setAttribute('aria-pressed','true')}
 tone(570,.08);
 if($('wood').getBoundingClientRect().top<0)$('wood').scrollIntoView({block:'start',behavior:'smooth'});
}
function act(k){
 if(view!=='game'||G.winner!==null||botTurn()||waiting(G)||dlg.open||k<0)return;
 if(quietTurn(G)&&performance.now()<waterUntil)return;
 if(!validTarget(G,sel,k,targets)){
  if(targets.includes(k)){targets=[];paint();statusView();return}
  if(sel===-2)toast('请选择自己的实子');
  else if(breaksQuiet(G,sel,k,targets))toast('静如止水追加行动不能连五或长连，请换一个点');
  else if(effectOf(G,sel)===6&&area(k).some(j=>G.shield[j]))toast('受保护的棋子不会被天降正义清除');
  else if(effectOf(G,sel)===5&&(targets.length?G.b[k]===3-G.turn&&!G.shield[k]:G.b[k]===G.turn))toast('这次交换会直接连五或长连，请换一枚棋子');
  else if(G.b[k]>3)toast('虚影已占位，轮到施法者时成真');
  else if(effectOf(G,sel)===26)toast('请留出一处不能连五的追加落点');
  else if(effectOf(G,sel)===3&&targets.length&&G.b[k]===G.b[targets[0]])toast('同色棋子不能交换，请选空位或异色棋子');
  else if(G.shield[k]&&G.b[k]===3-G.turn&&sel>=0&&effectOf(G,sel)!==3)toast('这枚棋子受保护');
  else if(sel>=0)toast('请选择'+steps(G,sel)[targets.length]);
  else if(G.b[k]===3)toast('此处已被封锁');
  return;
 }
 const points=targets.concat(k);
 if(points.length<steps(G,sel).length){targets=points;hover=-1;paint();statusView();tone(500,.085);return}
 execute(sel,points);
}
function canUndoLoss(){return !G.net&&G.mode===2&&G.winner===2&&undoList.length>0}
function undo(){
 if(G.net)return netUndo.request();
 window.inkFX?.stop(true);
 hideCast();
 if(!undoList.length||isRun(G)&&!G.undos||G.winner!==null&&!canUndoLoss())return;
 if(canUndoLoss()){
  if(dlg.open)closeBox();
  if(G.recorded){
   data.stats.games=Math.max(0,data.stats.games-1);
   data.stats.white=Math.max(0,data.stats.white-1);
  }
 }
 clearTimeout(timer);cancelAI();
 const prev=undoList.pop();
 data.stats.skills=Math.max(0,data.stats.skills-G.ps[1].casts-G.ps[2].casts+prev.ps[1].casts+prev.ps[2].casts);
 if(isRun(G))prev.undos=Math.max(0,G.undos-1);
 G=prev;maskHand();
 clearPick();$('fx').classList.remove('flash');render();save();tone(362);schedule();
}
function begin(g,prev=null){waterUntil=0;window.inkFX?.stop(true);
 hideCast();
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
 if(tower(g)){
  const r=g.run,part=r.phase==='fight'?'对战 '+handsPlayed(g)+' 手':r.phase==='result'?(g.winner===1?'待前进':'待重试'):EVENTS[r.phase]?.[0]||'选路线';
  return chapter(r)+' · '+r.hp+' 条命 · '+part;
 }

 return (vsAI(g)?LEVELS[g.level]+' · ':'')+(g.limited?'随机 5 招 · ':'')+handsPlayed(g)+' 手';
}
function saveList(){
 const list=Object.values(data.slots).filter(s=>ongoing(s?.g)).sort((x,y)=>Number(y.g.mode===data.last)-Number(x.g.mode===data.last));
 const note=memoryOK?'各模式独立保存':'浏览器未开放存储 · 只在本页保留';
 if(!list.length)return memoryOK?'':'<p class="memoryWarn">'+note+'</p>';
 return '<section class="saveBox" aria-label="未完成的进度"><div class="row"><h3>'+icon('time')+'游戏进度</h3><small>'+note+'</small></div><div class="saveScroll">'+
 list.map(({g})=>'<div class="saveSlot"><div class="saveName">'+icon(MODES[g.mode][2])+'<strong>'+MODES[g.mode][0]+'</strong><small>'+savedInfo(g)+'</small></div>'+
 '<div class="saveButtons"><button class="primary" data-resume="'+g.mode+'">继续'+(tower(g)?'爬塔':'对局')+'</button><button class="soft" data-reset="'+g.mode+'">重新开始</button><button class="dropSave" data-drop="'+g.mode+'" aria-label="删除'+MODES[g.mode][0]+'进度">删除</button></div></div>').join('')+'</div></section>';
}

function hallView(){
 const major=[5,8,7],minor=[1,2,6];
 const list=saveList();$('hall').classList.toggle('hasSaves',!!list);
 $('hall').innerHTML='<div class="mast"><div class="bigTitle"><h2>技能五子棋</h2><i class="seal">不讲<br>武德</i></div></div>'+
 roomListing()+list+'<div class="modes">'+major.map(m=>{
  const [name,detail,mark]=MODES[m],game=data.slots[m]?.g;
  return '<button class="feature mode'+m+'" data-mode="'+m+'"><span class="scene"></span><span class="filigree"></span><span class="featureLabel"><span class="sigil">'+icon(mark)+'</span><strong>'+name+'</strong><small>'+detail+'</small></span>'+(ongoing(game)?'<span class="resume">可继续</span>':'')+'</button>';
 }).join('')+'</div><div class="overline otherTitle">更多玩法</div>'+
 '<div class="minorModes">'+minor.map(m=>'<button data-mode="'+m+'" title="'+MODES[m][1]+'">'+icon(MODES[m][2])+MODES[m][0]+(ongoing(data.slots[m]?.g)?'<i></i>':'')+'</button>').join('')+'</div>'+
 '<div class="hallFoot"><button data-do="shop">'+icon('shop')+' 局外商店 <span>'+data.meta.xp+' 经验</span></button>'+
 '<small>黑方先手 · 五子连珠获胜</small>'+'</div>';
}
function setup(m){
 if(!MODES[m])return;
 chosen=m;limited=data.slots[m]?.g.limited??true;difficulty=data.slots[m]?.g.level??1;
 showSetup();
}
function showSetup(){
 const m=chosen,slot=data.slots[m]?.g,exists=ongoing(slot);
 let body='<p>'+MODES[m][1]+'</p>';
 if(m===5||m===8)body='<p>双方各抽 5 张暗牌，首手前可换一批。每行动 5 次再抽 1 张。满能普通落子 4 手额外抽牌，此后每 2 手再抽，施法重置。'+(m===5?'换人时自动藏牌，请交给对方再点开。':'你执黑先手，电脑的手牌保密。')+'</p><div class="summary">'+icon('cards')+' 每方每局可破招一次。解除策反需支付 3 能量并移除 2 枚己棋。力拔山兮命中直接获胜。每方起手各有一招「策反大师」或「影分身」，第 4 次行动起解禁。</div>';
 if(m===7){
  const list=data.meta.nextRun;
  body='<p>共三层，每层 9–11 关、3–5 条路线。每战恢复全部招式，打赢天元棋圣即可登顶。三层首领分别封锁 4、6、8 处，每 10 回合更换。</p>'+
   '<div class="summary">新旅程 · '+data.meta.max+' 条命 · '+(list.includes('purse')?92:12)+' 铜钱 · 起手 '+(list.includes('manual')?6:4)+' 招<br>'+
   (list.length?'下次出发自动使用 · '+supplyNames(list)+(exists?'<br>继续旧旅程不会消耗。':''):'战斗赚经验，可到局外商店购买下次爬塔的道具。')+'</div>';
 }
 if([2,4,8].includes(m))body+='<h3>人机难度</h3><div id="levels">'+LEVELS.map((n,j)=>'<button data-level="'+j+'" class="'+(difficulty===j?'picked':'')+'">'+n+'</button>').join('')+'</div>';
 if(supportsPool(m))body+='<h3>新局技能池</h3><div id="pools"><button data-pool="1" class="'+(limited?'picked':'')+'">双方各随机 5 招</button><button data-pool="0" class="'+(!limited?'picked':'')+'">全部招式</button></div><p>本模式不补牌。持续抽牌请选「'+(m===4?'技能人机':'技能竞技')+'」。</p>';
 if(exists)body+='<p class="flavor">已保存 · '+savedInfo(slot)+'</p>';
 openBox('mode',MODES[m][0],'<div class="setupOptions">'+body+'<p id="tapTip">触屏先点预览，再点原位确认。点别处可改选。</p></div>'+'<div class="dialogActions">'+(exists?'<button data-do="continue" class="primary">继续'+(m===7?'爬塔':'对局')+'</button>':'')+'<button class="'+(exists?'':'primary')+'" data-do="new">'+(exists?'重新开始':m===7?'开始新旅程':'开始新局')+'</button></div>');
}
function startNew(m,l,pool=false){
 const prev=data.slots[m]?.g,launch=()=>{
  const r=freshRun();
  if(m===7)r.supplies=supplyIds(data.meta.nextRun);
  const next=newGame(m,l,r,undefined,pool);
  // begin 将新档与已经清空的待用清单一起保存。续关、重试也不用经过此处。
  if(m===7)data.meta.nextRun=[];
  begin(next);
 };
 if(ongoing(prev)){
  confirmBox('重新开始？','会替换「'+MODES[m][0]+'」的当前进度。'+(tower(prev)?'已获得的经验与永久解锁会保留。'+(prev.run.supplies?.length?'当前旅程的限定道具将失效。':'')+(data.meta.nextRun.length?'新旅程将使用「'+supplyNames(data.meta.nextRun)+'」。':''):'其他模式的进度不受影响。'),'确认重新开始',launch,true);
 }else launch();
}
function restart(){
 if(!isRun(G)||!G.run.hp||cleared(G.run)){startNew(G.mode,G.level,G.limited);return}
 openBox('restart','重开选项','<p>'+titleOf(G)+'，剩余 '+G.run.hp+' 条命。</p><div class="dialogActions"><button data-do="fresh" class="danger">'+'重新爬塔'+'</button>'+(G.winner===null?'<button class="primary" data-do="forfeit">本局认输</button>':'<button class="primary" data-do="result">查看结算</button>')+'</div><button data-do="close" class="minor">继续当前进度</button>');
}

function relicView(k,active=false){
 const [title,text]=RELICS[k],tag=active?'button':'div';
 return '<'+tag+(active?' data-prize="'+k+'"':'')+' class="opt line">'+relicPic(k)+'<span><strong>'+title+'</strong><small>'+text+'</small></span>'+(active?icon('arrow'):'')+'</'+tag+'>';
}
function results(){
 if(G.winner===null)return;
 if(G.net){netResults();return}
 if(tower(G)){towerResult();return}
 let r=G.run,w=G.winner,title=w===0?'平局':owner(w)+'获胜',body='',action='';
 const recap='<div class="summary">'+titleOf(G)+' · 共 '+handsPlayed(G)+' 手 · 施法 '+(G.ps[1].casts+G.ps[2].casts)+' 次</div>';
 {body=recap+(canUndoLoss()?'<button class="soft netWide" data-do="undoLoss">悔棋 · 回到落子前</button>':'');action='<button data-do="fresh" class="primary">再来一局</button>'}
 openBox('result',title,body+'<div class="dialogActions"><button data-do="close">查看棋盘</button>'+action+'</div>');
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
  '<span><strong>'+tag+'</strong><small>'+desc+'</small>'+(key==='boss'?'<small class="ahead">封锁 '+bossCount(r)+' 处 · 每 10 回合更换</small>':'')+routePreview(r,j)+(f?'<small class="earn">'+(key==='boss'&&tier(r)<3?'35 铜钱 · ':f.coins?f.coins+' 铜钱 · ':'')+f.xp+' 基础经验</small>':'')+'</span><b>'+(f?'迎战':'进入')+icon('arrow')+'</b></button>'+(f&&skills.length?'<button data-view="'+j+'">'+icon('eye')+' 查看对手招式</button>':'')+'</div>';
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
 '<p>'+(learn&&!r.offer.length?'本次可用的新招式已领完，可直接离开。':learn?(shop?'选购一招，或留下铜钱继续登塔。':'任选一招带走，也可将宝箱折成铜钱。'):!r.relics.length?'宝物已集齐，可离开。':'选一项带走，宝物在本次登塔中持续生效。')+'</p><div class="stack">'+
 (learn?r.offer.map(i=>{
  const fee=shop?shopCost(i):0;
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
 openBox('bag','随身行囊','<p>'+r.hp+' / '+r.max+' 条命 · '+r.coins+' 铜钱 · 本次获得 '+r.xp+' 经验</p>'+(r.supplies?.length?'<h3>本次旅程限定</h3><div class="stack">'+supplyIds(r.supplies).map(k=>supplyRow(k,r)).join('')+'</div>':'')+'<h3>招式 · 每战恢复</h3><div class="stack">'+r.kit.map(i=>skillRow(i)).join('')+'</div><h3>宝物 · 持续生效</h3><div class="stack">'+(r.items.map(k=>relicView(k)+(k==='phoenix'&&r.featherUsed?'<small>本趟已触发，羽毛已耗尽</small>':'')).join('')||'<p>前往藏宝阁或山间茶馆寻找宝物。</p>')+'</div>');
}
function previewEnemy(j){
 if(!tower(G))return;
 const n=G.run.paths[G.run.floor][j];if(!n||!FOES[n.key])return;
 foeInfo(n.key,n.skills);
}
function foeInfo(key,skills,live=false){
 const f=FOES[key],boss=key==='boss',a=G.ps[2];
 openBox('enemy',foeName(G.run,key)+' · '+f.grade,'<p>棋力 · '+LEVELS[f.level]+(live?'　当前能量 '+a.e+' / 8':'')+'</p><p>'+
 (!skills.length?'这位小童只会普通落子。':'对手第 '+(boss?4:3)+' 次行动起可施法，所有招式用后保留，共享 3 回合冷却。同一招冷却 '+repeatDelay(key)+' 回合，两者同时计时。冷却结束仍需满足能量与落点条件。')+
 (boss?'本层首领设 '+bossCount(G.run)+' 处金边封锁，每 10 个完整回合更换。可用天降正义或大扫除清除。'+(live&&bossFight(G)?'距下次更换还有 '+shiftIn(G)+' 回合。':''):key==='mid'?'开局随机封锁两点。':['fire','moon'].includes(key)?'开局随机封锁五点。':'')+'</p><div class="relicopts">'+skills.map(i=>'<div>'+skillRow(i,G,false,2)+(live&&repeatLeft(G,i)?'<small>本招还需冷却 '+repeatLeft(G,i)+' 回合</small>':'')+'</div>').join('')+'</div>'+(live&&skills.length?'<p>'+(waitToCast(G)?(a.castAt==null?'首次施法还需行动 '+waitToCast(G)+' 次':'全套招式冷却剩余 '+waitToCast(G)+' 回合'):'共享冷却已结束')+'</p>':''));
}
function towerResult(){
 const r=G.run,over=r.phase==='over',win=G.winner===1,clear=cleared(r);
 const title=clear?'登顶成功！':!r.hp?'本次旅程结束':win?'击败了'+towerName(G):G.winner===0?'平局，再来一盘':G.wardSaved?'护心灯生效，本层首次战败不扣命':G.revived?'涅槃羽护住了最后一条命':'惜败，失去一条命';
 const msg=over?'本次共赢下 '+r.wins+' 战，获得 '+r.xp+' 经验。解锁与经验会保留。':win?'带着全部招式与宝物，前往第 '+(r.foe==='boss'?(tier(r)+1)+' 层':(r.floor+2)+' 关')+'。':'重试保留招式、宝物和本次旅程道具。下局初始能量 '+startingEnergy(G,r.attempt+1)+' / 8。';
 openBox('result',title,'<div class="line resultInfo">'+hpView(G)+'<span>+'+G.gained.xp+' 经验'+(G.merit?'（含表现 '+G.merit+'）':'')+(G.gained.coins?'　+'+G.gained.coins+' 铜钱'+(has(G,'purse')?'（含聚宝盆 +6）':''):'')+(G.healed?'　+1 条命':'')+'</span></div>'+(G.merit?'<p class="flavor">表现经验已入账 · 行动 +'+Math.min(6,Math.floor(G.ps[1].moves/2))+' · 施法 +'+Math.min(3,G.ps[1].casts)+' · 连子 +'+(G.merit-Math.min(6,Math.floor(G.ps[1].moves/2))-Math.min(3,G.ps[1].casts))+'</p>':'')+(G.cashout?'<p class="summary">通关结余 '+G.cashout.coins+' 铜钱，折合 '+G.cashout.xp+' 经验（已计入）</p>':'')+'<p class="flavor">'+msg+'</p><p>'+titleOf(G)+' · 共 '+handsPlayed(G)+' 手 · 我方施法 '+G.ps[1].casts+' 次</p>'+
 '<div class="dialogActions">'+(over?'<button data-do="shop">局外商店</button><button class="primary" data-do="fresh">重新爬塔</button>':'<button data-do="close">查看棋盘</button><button class="primary" data-do="'+(win?'advance':'retry')+'">'+(win?'继续爬塔':'再战本关')+'</button>')+'</div><button class="minor" data-do="mode">返回大厅</button>');
}

function supplyRow(k,activeRun=null){
 const [name,price,mark,desc]=SUPPLIES[k];
 const got=data.meta.nextRun.includes(k);
 const state=activeRun&&k==='ward'?(wardReady(activeRun)?' · 本层可用':' · 本层已用'):'';
 const action=activeRun?'':'<button class="soft" data-buy="'+k+'" '+(got||data.meta.xp<price?'disabled':'')+' aria-label="'+name+(got?' 已备好':' '+price+' 经验')+'">'+(got?icon('check')+'已备好':price+' 经验')+'</button>';
 return '<div class="opt line supply '+(got&&!activeRun?'prepared':'')+'"><span class="supplyMark '+k+'">'+icon(mark)+'</span><span><strong>'+name+state+'</strong><small>'+desc+'</small></span>'+action+'</div>';
}
function showShop(message='',tab){
 const m=data.meta,lifeCost=m.max===3?100:200;
 const complete=m.max>=5&&Object.keys(UNLOCKS).every(k=>m.unlocked.includes(+k));
 const travel=tab?tab==='travel':complete||m.nextRun.length>0;
 const keep=modalKind==='shop'&&dlg.open&&message&&typeof message==='string'?dlg.scrollTop:0;
 const item=(art,name,detail,k,cost,got)=>'<div class="opt line">'+art+'<span><strong>'+name+'</strong><small>'+detail+'</small></span><button class="soft" data-buy="'+k+'" '+(got||m.xp<cost?'disabled':'')+'>'+(got?'已解锁':cost+' 经验')+'</button></div>';
 const permanent='<h3>初始生命 · '+m.max+' / 5</h3>'+item(pic(59),m.max<5?'第 '+(m.max+1)+' 条命':'生命已满级','下次新开爬塔时生效','life',lifeCost,m.max>=5)+
 '<h3>爬塔招式 · '+m.unlocked.length+' / 6</h3><p>永久解锁后，新招有机会出现在爬塔的宝箱和商店中。</p><div class="stack">'+
 Object.entries(UNLOCKS).map(([k,c])=>item(skillPic(+k),SKILLS[k][0]+' · '+SKILLS[k][1]+' 能量',SKILLS[k][2],k,c,m.unlocked.includes(+k))).join('')+'</div>';
 const supplies='<p>下次新开五子棋爬塔时自动使用，仅该趟有效。继续旧档不消耗。每种限购一件，不同道具可叠加。</p>'+
 '<div class="stack">'+Object.keys(SUPPLIES).map(k=>supplyRow(k)).join('')+'</div>';
 openBox('shop','局外商店','<div class="account"><b>等级 '+level()+'</b><span>可用 <strong>'+m.xp+'</strong> 经验</span></div><div class="meter"><i style="width:'+m.total%100+'%"></i></div><p>累计 '+m.total+' 经验，距升级还差 '+(100-m.total%100)+'。消费经验不会降级。</p>'+
 '<div class="shopTabs" role="group" aria-label="商品类型"><button data-shop="permanent" aria-pressed="'+!travel+'">永久解锁</button><button data-shop="travel" aria-pressed="'+travel+'">下次爬塔'+(m.nextRun.length?' · '+m.nextRun.length:'')+'</button></div>'+
 (typeof message==='string'&&message?'<p class="flavor" role="status">'+message+'</p>':'')+(travel?supplies:permanent)+'<button class="minor" data-do="close">返回</button>');
 if(keep)dlg.scrollTop=keep;
}
function buy(k){
 if(modalKind!=='shop'||!dlg.open)return;
 const m=data.meta,life=k==='life',supply=Object.prototype.hasOwnProperty.call(SUPPLIES,k);
 if(supply?m.nextRun.includes(k):life?m.max>=5:!Object.prototype.hasOwnProperty.call(UNLOCKS,k)||m.unlocked.includes(+k))return;
 const price=supply?SUPPLIES[k][1]:life?(m.max===3?100:200):UNLOCKS[k];
 if(!Number.isFinite(m.xp)||m.xp<price)return;
 m.xp-=price;
 if(supply)m.nextRun.push(k);
 else if(life)m.max++;
 else m.unlocked.push(+k);
 save();if(view==='hall')hallView();tone(660);tone(880,.2,.1);
 if(supply)showShop('「'+SUPPLIES[k][0]+'」已备好，下次新开爬塔自动使用。','travel');
 else showShop(life?'下次爬塔将带着 '+m.max+' 条命出发。':'「'+SKILLS[k][0]+'」已加入爬塔奖励池。','permanent');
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
const bookIds=g=>tower(g)?ALL_IDS:IDS.filter(i=>g.mode!==6||i!==9&&i!==14);
function showHelp(){
 const game=view!=='hall';
 const m=game?G.mode:8;
 const intro='<p>黑方先手。横、竖或斜线连成至少五子获胜，无禁手。棋盘填满无人获胜即为平局。</p>';
 const section=(h,p)=>'<h3>'+h+'</h3><p>'+p+'</p>';
 const dark=section('技能竞技 · 技能人机','各自随机抽 5 张牌，首手前可换一批。满 8 能量时，连续普通落子 4 手额外抽 1 张，此后每 2 手再抽 1 张。施法后重新计数。额外补牌与常规抽牌独立。免死金牌可反复使用，力拔山兮未命中时留牌，其他牌用完弃掉。每行动 5 次补 1 张。双方起手各有一张强牌，自己的第 4 次行动起才能使用。双方手牌保密，已出过的招式可在战报中查看。同屏时请在换人后再查看手牌。');
 const climb=section('奇妙爬塔','三层地图，每层 9–11 关，3–5 条路线。顺着连线前进，击败第三层首领登顶。藏宝阁三选一，茶馆二选一。每次刷新宝物花 8 铜钱，持有如意算盘时每处首次刷新免费。临时借牌仅本战有效，基础牌已齐时不再补发。通常起手 4 招，可换一批。局外商店的「下次爬塔」道具只在下一趟新旅程生效，继续旧档不消耗，同一趟重试和换层保留效果。在行囊里可查看本次道具。玩家的一般招式每战限用一次，临时借来的招式只在当局有效。再来一遍遇到已持有招式时改抽一张基础牌。对手技能随机生成并公开，同关重试不换招。怪物施法后保留技能，全部招式共享 3 回合冷却。同一招在精英怪手中冷却 4 回合，首领冷却 5 回合，两种冷却同时计时。普通怪随机封 2 点，精英随机封 5 点。三层首领分别封锁 4、6、8 个空位，标为金边菱形。每过 10 个完整回合，首领封锁换位，不影响技能封锁。免死金牌会保留。满能连续普通落子 4 手借 1 张牌，此后每 2 手再借 1 张，施法重置。')+
 '<p>观众救场 · 每行动 12 次，回复 2 点能量，从「策反大师」「影分身」「拆东补西」中随机借一招。若三招都在手里，就只回能量。</p><p>输棋通常扣一条命，平局不扣命。护心灯每层可免去一次扣命，最后一条命优先用护心灯，再用涅槃羽。原地再战时，初始能量每次增加 1 点，最多加 2 点，总能量上限 8。每战能悔棋一次，持回梦枕可悔两次。每战根据胜负、施法和棋局表现发经验，直接计入局外商店。主动认输不计。</p>'+
 '<p>登顶后每 5 枚剩余铜钱折合 1 点局外经验。岔路处可选择去向。宝箱和商店随机给出三招，可选一招或跳过。铜钱只供本次登塔使用。局外商店可用经验解锁新招、增加初始生命，或购买下次爬塔的道具。累计每 100 经验升一级。</p>';
 const old=['','两人同屏对弈，轮流落子。','你执黑先手，可选择电脑难度。输棋后可在结算框或棋盘下悔棋，撤回最后一轮。','两人同屏轮流行动，免死金牌会留在手中，其他招式限用一次。','你执黑先手，双方免死金牌会留在手中，其他招式限用一次。','','无限能量，不含高利贷和现学现卖。免死金牌可反复用，其他技能施法后再行动 3 次可重用。'];
 const catalog='<details><summary>爬塔宝物图鉴 · '+relicPool.length+' 件</summary><div class="stack">'+relicPool.map(k=>relicView(k)).join('')+'</div></details>';
 const details=game?(tower(G)?climb+catalog:duel(G)?dark:section(MODES[m][0],old[m]+(supportsPool(m)?(G.limited?'双方各随机获得 5 招，不补牌。':'双方均可使用全部招式。'):''))):dark+climb+catalog;
 const index=g=>{const ids=bookIds(g);return '<details><summary>'+MODES[g.mode][0]+' · 技能图鉴 · '+ids.length+' 招</summary><div class="stack">'+ids.map(i=>skillRow(i,g,true)).join('')+'</div></details>'};
 openBox('help','玩法说明 <small class="release">v5.6</small>',intro+details+(!game||!plain(G)?section('落子与施法','双方各行动一手为一个回合。技能竞技和技能人机每方每局可对策反大师破招一次。需支付 3 能量并选择 2 枚己方实子移除，不能透支，禁言时也能用。力拔山兮命中直接获胜。破招和高利贷都不结束本手。影分身两枚虚影先占位，下一次轮到施法者时成真。可在成真前抢先取胜、拆掉相连的实子，或用天降正义清除虚影。连落多子只算一手。现学现卖会立即施放对手最近用的招式，按该招选点，只支付现学现卖的费用，不额外落子。对手未施法时改用飞沙走石。点击技能，按提示在棋盘选点，再点技能或按 Esc 取消。红金圈是策反标记，下一次轮到施法方时生效，可移走或保护解除。金色叉号是飞沙走石的临时封锁。青色单圈代表普通保护，双圈代表免死金牌，均可抵挡天降正义。你中有我在所有模式下都不能直接换出己方五连或长连。此路不通先落一子，再封锁另一处空位。选技能时黄色圈提示可选目标。方形路障不可落子。乾坤大挪移可移动双方棋子，包括保护棋，异色可交换，同色不可交换。高利贷借能后仍可落子或施放技能。若同时连五，施法方获胜。')+(m===6?'':'<p>闪电数字为能量消耗。通常初始 3 点。黑白各行动一次后，双方同时恢复 1 点，最多 8 点。跳过和追加手不额外回能。招财锭在普通落子后单独结算。禁言时只能普通落子。</p>')+(game?index(G):index({mode:5})+index({mode:7})):'')+
 section('好友联机','房主建房，把邀请链接或 7 位房间码发给好友。对局中点「申请悔棋」，经对方同意后退回你上次行动前，之后的应手也会撤回。拒绝、关闭或超时都保留原局面。两人同意再战后自动换先手。返回大厅会断开连接，先由房主重连房间，好友再用原设备重连。')+section('进度与操作','点顶部「返回大厅」保存离开。大厅列出未完成的进度，可直接继续或重新开始。六种玩法各有一个存档。手机先点交叉点预览，再点同一点确认。点别处改选，按「取消预览」清除。多步技能逐点确认。鼠标单击落子，也可用方向键移动，回车落子。经典人机落败时可以在结算面板悔棋，撤销本次负场。换设备可用「存档与同步」迁移进度。')+'<hr><small>技能五子棋 · 不讲武德　松月棋社</small>');
}
function showEnemy(){
 if(tower(G)&&G.run.foe)return foeInfo(G.run.foe,G.run.enemy,true);

}

// 房间信令只负责找到对手。只同步公开棋步，两端分别持有自己的暗牌和抽牌序列。
const NETGAME='gomoku',ISGO=NETGAME==='go',VERSION='qipan-560-'+NETGAME;
let link=null,roomMode=5,roomSize=9,peerLoading=null;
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
  $('fx').classList.remove('flash');waterUntil=0;
  G=previous;render();save();tone(362);
 }
});
const publicRoll=g=>g.net?{seed:(g.net.roll+Math.imul(g.net.moves.length+1,2654435761))>>>0}:g;
const roomModeName=m=>({1:'经典双人',3:'旧版双人',5:'技能竞技',6:'神仙打架'})[m];
const roomSubtitle=(m,n)=>roomModeName(m)+(ISGO?' · '+n+' 路 · 提 '+goal({n})+' 子':' · 15 路');
function roomListing(){
 const g=data.room;
 return '<section class="onlineStrip"><button data-do="online" class="playNet">'+icon('globe')+' 好友联机 '+icon('arrow')+'</button>'+
 (goodRoom(g)?'<button class="roomResume" data-do="reconnect">'+icon('restart')+' '+(g.winner===null?'继续联机':'重返房间')+' · '+g.net.code+'</button><button class="dropRoom" data-drop-room="1">删除房间</button>':'<small>创建房间，邀请好友在线对弈</small>')+'</section>';
}
function netMenu(prefill=''){
 const config='<p>'+(prefill?'已填入好友的房间码，点击「加入房间」即可。棋盘和模式由房主决定。':'同一棋种、两台设备。房主选择玩法，创建房间后分享链接。好友可直接输入下方的房间码。')+'</p><div class="roomOptions" '+(prefill?'hidden':'')+'>'+
 '<div class="netChoices">'+[5,1,6].map(m=>'<button class="'+(m===roomMode?'picked':'')+'" data-netmode="'+m+'">'+roomModeName(m)+'</button>').join('')+'</div>'+
 (ISGO?'<div id="sizes">'+[9,13].map(n=>'<button data-netsize="'+n+'" class="'+(roomSize===n?'picked':'')+'">'+(n===9?'简单':'普通')+' · '+n+' 路<small>先提 '+goal({n})+' 子</small></button>').join('')+'</div>':'')+
 '<button data-do="host" class="primary netWide">创建房间</button></div><hr>'+
 '<div class="joinRow"><input id="roomInput" maxlength="7" autocorrect="off" spellcheck="false" autocomplete="off" autocapitalize="characters" placeholder="输入 7 位房间码" aria-label="房间码" value="'+(goodCode(prefill)?prefill:'')+'"><button class="soft" data-do="join">加入房间</button></div><p id="netNote" role="status"></p>'+
 (goodRoom(data.room)?'<button class="minor" data-do="reconnect">重连上次房间 · '+data.room.net.code+'</button>':'')+
 '<p class="netTip">双方请使用 v5.6 并保持联网。房间码通过 PeerJS 配对。房间服务不可用时，可手动直连。</p><button class="minor manualEntry" data-do="direct">手动直连 · 交换邀请和回信</button>';
 openBox('netmenu',NETGAME==='go'?'围棋 · 好友联机':'五子棋 · 好友联机',config);
 const field=$('roomInput');
 if(field)field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();enterOnline(false,field.value.trim().toUpperCase())}};
}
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
 const text=inviteText(link.code);
 try{await navigator.clipboard.writeText(text);$('copyStatus').textContent='已复制，发给好友即可。'}
 catch{const el=$('invite');if(el){el.hidden=false;el.value=text;el.select()}$('copyStatus').textContent='请手动复制上方内容。'}
}
function roomWait(ctx,msg){
 const code=ctx.code;
 openBox('netwait',ctx.host?'等待好友加入':'加入好友房间','<div class="roomCode">'+code+'</div><p id="netNote" role="status">'+msg+'</p>'+
 (ctx.host?'<div class="summary">'+roomSubtitle(ctx.mode,ctx.n)+'</div><button class="primary netWide" data-do="copyInvite">'+(inviteText(code)===code?'复制房间码':'复制邀请链接')+'</button><input id="invite" hidden readonly><p id="copyStatus"></p>':'')+
 '<button class="minor" data-do="direct">改用手动直连</button><button class="minor" data-do="close">取消连接</button>');
}
function enterOnline(host,code,reuse=false){
 if(!goodCode(code)){const el=$('netNote');if(el)el.textContent='房间码应为 7 位字母或数字。';return}
 const old=data.room;
 if(goodRoom(old)&&old.net.code===code){if(old.net.manual){resumeRoom();return}reuse=true}
 const start=()=>launchPeer(host,code,reuse?old:null);
 if(!reuse&&goodRoom(old)&&old.winner===null){
  confirmBox('换一个房间？','新对局连接成功后会替换上次联机进度。本地对局不受影响。','继续',start,true);
 }else start();
}
function resumeRoom(){
 if(!goodRoom(data.room))return;
 const g=data.room;if(g.net.manual){if(g.net.host)directStart(true,true);else acceptInvitation();return}launchPeer(g.net.host,g.net.code,g);
}
async function launchPeer(host,code,old=null){
 stopLink();
 const ctx=link={host:old?old.net.host:host,code,mode:old?.mode??roomMode,n:old?.n||roomSize,old,guest:old?.net.guest||freshCode(16),live:false,ready:false,other:false,lastSeen:Date.now()};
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
  if(!ctx.host)sendNet({t:'join',v:VERSION,guest:ctx.guest,id:ctx.old?.net.id||'',count:ctx.old?.net.moves.length||0,...netUndo.hello(ctx.old)});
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
 const g=newGame(info.mode,1,freshRun(),undefined,false,info.n);
 g.net={host:ctx.host,manual:!!ctx.manual,code:ctx.code,id:info.id,guest:ctx.guest,round:info.round,roll:info.roll,my:(ctx.host===(info.round%2===1))?1:2,moves:[]};
 const other=g.ps[3-g.net.my];other.hand=[];other.bag=[];other.mulligan=0;
 return g;
}
function matchInfo(ctx,round){
 return {id:freshCode(16),round,mode:ctx.mode,n:ctx.n,roll:crypto.getRandomValues(new Uint32Array(1))[0]};
}
function showMatch(ctx,g){
 clearTimeout(ctx.timeout);ctx.live=true;ctx.ready=false;ctx.other=false;ctx.lastSeen=Date.now();
 clearInterval(ctx.heartbeat);
 ctx.heartbeat=setInterval(()=>{
  if(ctx!==link||!ctx.live)return;
  if(Date.now()-ctx.lastSeen>80000||!sendNet({t:'ping'}))linkError('好友暂时离线，双方可从大厅重连。');
 },12000);
 begin(g);toast('房间 '+ctx.code+' · 你执'+(g.net.my===1?'黑，先行':'白，后行'));
}
function remoteMove(g,m){
 const q=3-g.net.my;
 if(!m||g.turn!==q||!Number.isInteger(m.i)||m.i< -2||m.i>=0&&!IDS.includes(m.i)||!Array.isArray(m.a)||m.a.length>3||m.a.some(k=>!Number.isInteger(k)||k<0||k>=g.b.length))return false;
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
function netReceive(ctx,m){
 if(!m||typeof m!=='object'||m.t==='ping')return;
 if(m.t==='no')return linkError('房间已有玩家，或双方存档不匹配。请用原设备重连，或创建新房间。');
 if(!ctx.live&&ctx.host&&m.t==='join'){
  const old=ctx.old;
  if(m.v!==VERSION||!goodToken(m.guest)||old&&(old.net.guest!==m.guest||old.net.id!==m.id)||!old&&m.id){
   sendNet({t:'no'});return;
  }
  ctx.guest=m.guest;
  const sync=netUndo.reconcile(old?clone(old):makeMatch(ctx,matchInfo(ctx,1)),m);
  if(!sync){sendNet({t:'no'});return}
  const g=sync.g,z=g.net;
  sendNet({t:'start',v:VERSION,...netUndo.hello(g),mode:g.mode,n:g.n||9,id:z.id,roll:z.roll,round:z.round,count:z.moves.length,event:z.moves[z.moves.length-1]});
  showMatch(ctx,g);return;
 }
 if(m.t==='start'&&!ctx.host&&m.v===VERSION&&goodToken(m.id)&&[1,3,5,6].includes(m.mode)&&[9,13].includes(m.n)&&Number.isSafeInteger(m.roll)&&Number.isSafeInteger(m.round)&&m.round>0){
  if(ctx.live&&(!ctx.ready||G.winner===null||m.round!==G.net.round+1))return;
  ctx.mode=m.mode;ctx.n=m.n;
  const old=!ctx.live&&ctx.old;
  if(old&&old.net.id!==m.id)return linkError('房主已更换棋局，请新建房间。');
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
  clearPick();tone(630,.12);
  if(m.e.i===-2){hideCast();toast('好友已破招，移除 '+m.e.a.map(pos).join('、'))}
  if(m.e.i>=0){data.stats.skills++;castNotice(3-G.net.my,m.e.i)}
  if(G.effects.length&&!activeFX())showLastPoint(true);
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
 openBox('result',v,(ISGO?huntSummary(G):'')+'<p>第 '+z.round+' 局 · 共 '+handsPlayed(G)+' 手 · 下一局交换先后手。</p><div class="dialogActions"><button data-do="close">查看棋盘</button><button data-do="again" class="primary" '+(link?.ready?'disabled':'')+'>'+(link?.ready?'等待好友':link?.other?'接受再战':'再来一局')+'</button></div>');
}
function roomButton(d){
 if('dropRoom' in d){
  if(view==='hall'&&data.room&&!link)confirmBox('删除最近房间？','这会清除本机重连记录，好友也将无法和你续上这局。其他进度不会变化。','确认删除',()=>{delete data.room;save();render();toast('已删除房间进度')},true);
  return true;
 }
 if('netmode' in d){roomMode=+d.netmode;netMenu($('roomInput')?.value.toUpperCase());return true}
 if('netsize' in d){roomSize=+d.netsize;netMenu($('roomInput')?.value.toUpperCase());return true}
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
  netMenu(code);
  try{history.replaceState(null,'',location.href.split('#')[0])}catch{}
 }
}

// 无需房间服务器的备用方式。邀请和应答均由用户私下交换，正文不存入存档。
function manualMenu(){
 stopLink();
 const old=data.room;
 openBox('directMenu','手动直连','<p>两人先打开同一款游戏。房主生成邀请，对方粘贴邀请后生成回信，房主填入回信即可。连接码包含网络地址信息，请只私发给好友。</p><div class="summary">'+roomSubtitle(roomMode,roomSize)+'<br>开新局会在连接成功后替换上次联机进度。</div>'+
 '<div class="dialogActions"><button class="primary" data-do="makeOffer">我是房主</button><button data-do="pasteOffer">我是好友</button></div>'+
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
async function directStart(host,resume=false){
 const incoming=host?null:parseDescription($('incoming').value,'offer');
 if(!host&&!incoming){$('directHint').textContent='邀请格式不对，请确认是同一款游戏并完整粘贴。';return}
 let old=goodRoom(data.room)&&((host&&resume)||(!host&&!data.room.net.host&&incoming.code===data.room.net.code))?data.room:null;
 stopLink();
 const ctx=link={host,old,mode:old?.mode??roomMode,n:old?.n||roomSize,code:old?.net.code||incoming?.code||freshCode(),guest:old?.net.guest||freshCode(16),live:false,manual:true};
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
 agreeUndo:()=>netUndo.approve(),
 undoLoss:undo,
 direct:manualMenu,makeOffer:()=>directStart(true),pasteOffer:acceptInvitation,answerInvite:()=>directStart(false),copyLong,acceptReply,directAgain:()=>directStart(true,true),
 online:()=>netMenu(),host:()=>enterOnline(true,freshCode()),join:()=>enterOnline(false,$('roomInput').value.trim().toUpperCase()),copyInvite:copyRoom,reconnect:resumeRoom,again:agreeAgain,
 counter:counterPrompt,breakHit:startCounter,
 close:closeBox,
 confirm:()=>{const fn=decision;closeBox();if(fn)fn()},
 mode:goHome,shop:showShop,bag:showBag,cover:toggleHand,advance:()=>{if(tower(G)&&G.run.phase==='result'&&G.winner===1){closeBox();advance()}},new:()=>startNew(chosen,difficulty,limited),
 continue:()=>{let slot=data.slots[chosen];if(ongoing(slot?.g))begin(slot.g,slot.prev)},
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
  if(ongoing(slot))startNew(slot.mode,slot.level,slot.limited)
 }
 else if('resume' in d){chosen=+d.resume;commands.continue()}
 else if('node' in d)towerAction('node',d.node);
 else if('act' in d)towerAction(d.act,d.val);
 else if('shop' in d&&modalKind==='shop')showShop('',d.shop);
 else if('buy' in d)buy(d.buy);
 else if('view' in d)previewEnemy(+d.view);
 else if('pool' in d){limited=d.pool==='1';showSetup()}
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
 if(quietTurn(G)&&performance.now()<waterUntil)return;
 if(!validTarget(G,sel,k,targets)){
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

 tapLabel.textContent=pos(k)+'　再点此处'+(sel===-1?'落子':sel===-2?'确认移除':'确认');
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
  const k=hover<0?112:near(hover,...arrows[e.key]);if(k!==-1)hover=k;paint();
 }else if(e.key==='Enter'&&document.activeElement===canvas){e.preventDefault();act(hover<0?112:hover)}
});
$('home').onclick=()=>{if(view!=='hall')return goHome();
 try{if(parent!==window&&parent.songyueHub)return parent.songyueHub.home()}catch{}
 location.href='./index.html'};$('mode').onclick=goHome;
$('shop').onclick=showShop;
document.addEventListener('visibilitychange',()=>{if(document.hidden)hidePrivate()});
window.addEventListener('blur',hidePrivate);
window.addEventListener('pagehide',hidePrivate);
$('sound').onclick=()=>{data.sound=!data.sound;soundView();tone(528);save()};
$('statsBtn').onclick=showStats;$('help').onclick=showHelp;
$('undo').onclick=undo;$('restart').onclick=restart;$('cancel').onclick=cancelPick;
$('reroll').onclick=()=>{if(reroll(G)){clearPick();render();save();reveal()}};
$('resultBtn').onclick=results;
$('logBtn').onclick=()=>openBox('log','本局战报','<p>'+titleOf(G)+' · 共 '+handsPlayed(G)+' 手</p><div class="stack" style="margin-top:12px">'+entries()+'</div>');
$('items').onclick=()=>{if(tower(G))showBag()};
window.songGame={
 detach(){window.inkFX?.stop(true);clearTimeout(timer);cancelAI(true);stopLink()},
 safe:()=>view==='hall'&&!dlg.open,
 refresh(){
  if(view!=='hall'||dlg.open)return;
  data=loadData();
  const cur=data.slots[data.last]?.g;
  G=usable(cur)?cur:newGame(8);
  undoList=usable(data.slots[G.mode]?.prev)?[data.slots[G.mode].prev]:[];
  chosen=G.mode;difficulty=G.level;clearPick();maskHand();render();soundView();
 }
};
view='hall';if(upgradedSave)save(true);render();openInvitation();
try{if(parent!==window&&parent.location.origin===location.origin)parent.songyueHub?.ready(window)}catch{}


})();
