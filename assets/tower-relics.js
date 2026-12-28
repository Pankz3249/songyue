// 两种棋共用宝物目录。仅在爬塔的真实战斗触发，观战和 AI 估分不改行囊。
(function(){
 'use strict';
 window.createTowerRelics=function(kind,draw,skills){
  const go=kind==='go';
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
  const wardReady=r=>packed(r,'ward')&&r.wardSpent!==(r.tier||1);
  function supplyRow(k,activeRun,m,icon){
   const [name,price,mark,desc]=SUPPLIES[k];
   const got=m.nextRun.includes(k);
   const state=activeRun&&k==='ward'?(wardReady(activeRun)?' · 本层可用':' · 本层已用'):'';
   const action=activeRun?'':'<button class="soft" data-buy="'+k+'" '+(got||m.xp<price?'disabled':'')+' aria-label="'+name+(got?' 已备好':' '+price+' 经验')+'">'+(got?icon('check')+'已备好':price+' 经验')+'</button>';
   return '<div class="opt line supply '+(got&&!activeRun?'prepared':'')+'"><span class="supplyMark '+k+'">'+icon(mark)+'</span><span><strong>'+name+state+'</strong><small>'+desc+'</small></span>'+action+'</div>';
  }
  function shopView(m,UNLOCKS,{pic,skillPic,icon},message,tab){
   const lifeCost=m.max===3?100:200;
   const complete=m.max>=5&&Object.keys(UNLOCKS).every(k=>m.unlocked.includes(+k));
   const travel=tab?tab==='travel':complete||m.nextRun.length>0;

   const item=(art,name,detail,k,cost,got)=>'<div class="opt line">'+art+'<span><strong>'+name+'</strong><small>'+detail+'</small></span><button class="soft" data-buy="'+k+'" '+(got||m.xp<cost?'disabled':'')+'>'+(got?'已解锁':cost+' 经验')+'</button></div>';
   const permanent='<h3>初始生命 · '+m.max+' / 5</h3>'+item(pic(59),m.max<5?'第 '+(m.max+1)+' 条命':'生命已满级','下次新开爬塔时生效','life',lifeCost,m.max>=5)+
   '<h3>爬塔招式 · '+m.unlocked.length+' / 6</h3><p>永久解锁后，新招有机会出现在爬塔的宝箱和商店中。</p><div class="stack">'+
   Object.entries(UNLOCKS).map(([k,c])=>item(skillPic(+k),skills[k][0]+' · '+skills[k][1]+' 能量',skills[k][2],k,c,m.unlocked.includes(+k))).join('')+'</div>';
   const supplies='<p>下次新开'+(go?'围棋':'五子棋')+'爬塔时自动使用，仅该趟有效。继续旧档不消耗。每种限购一件，不同道具可叠加。</p>'+
   '<div class="stack">'+Object.keys(SUPPLIES).map(k=>supplyRow(k,null,m,icon)).join('')+'</div>';
   return '<div class="account"><b>等级 '+(1+Math.floor(m.total/100))+'</b><span>可用 <strong>'+m.xp+'</strong> 经验</span></div><div class="meter"><i style="width:'+m.total%100+'%"></i></div><p>累计 '+m.total+' 经验，距升级还差 '+(100-m.total%100)+'。消费经验不会降级。</p>'+
   '<div class="shopTabs" role="group" aria-label="商品类型"><button data-shop="permanent" aria-pressed="'+!travel+'">永久解锁</button><button data-shop="travel" aria-pressed="'+travel+'">一次性道具'+(m.nextRun.length?' · '+m.nextRun.length:'')+'</button></div>'+
   (typeof message==='string'&&message?'<p class="flavor" role="status">'+message+'</p>':'')+(travel?supplies:permanent)+'<button class="minor" data-do="close">返回</button>';
  }
  function purchase(m,UNLOCKS,k){
   const life=k==='life',supply=Object.prototype.hasOwnProperty.call(SUPPLIES,k);
   if(supply?m.nextRun.includes(k):life?m.max>=5:!Object.prototype.hasOwnProperty.call(UNLOCKS,k)||m.unlocked.includes(+k))return;
   const price=supply?SUPPLIES[k][1]:life?(m.max===3?100:200):UNLOCKS[k];
   if(!Number.isFinite(m.xp)||m.xp<price)return;
   m.xp-=price;
   if(supply)m.nextRun.push(k);
   else if(life)m.max++;
   else m.unlocked.push(+k);
   if(supply)return ['「'+SUPPLIES[k][0]+'」已备好，下次新开爬塔自动使用。','travel'];
   return [life?'新开爬塔时将带着 '+m.max+' 条命出发。':'「'+skills[k][0]+'」已加入爬塔奖励池。','permanent'];
  }
  function startRun(g,max,shuffle){
   const r=g.run;
   r.hp=r.max=max;
   Object.assign(r,{tier:1,phase:'map',xp:0,coins:packed(r,'purse')?92:12,kit:[],mulligan:packed(r,'manual')?3:1,foe:null});
   if(packed(r,'treasure'))r.items=shuffle(g,pool.slice()).slice(0,2);
  }
  function startingEnergy(g,attempt=g.run.attempt){
   return Math.min(8,3+Number(packed(g.run,'spring'))*3+Number(owns(g,'jade'))*2+Math.min(2,attempt-1));
  }
  const shared={
   jade:['聚灵玉','每战初始能量 +2。'],
   flame:['破军令','每战首次施法少消耗 2 能量。'],
   shield:['玄武印',go?'每普通落子 3 次，封住第 3 枚棋子的四邻空位一手。':'每普通落子 3 次，第 3 枚自带保护，可抵挡天降正义。'],
   silence:['锁魂链','每战首次施法，额外封住对手下一手的技能。'],
   gold:['招财锭','每次普通落子立即额外获得 1 能量，上限 8。与自然回能分开结算。'],
   bell:['回响铃','每战首次施法不消耗这张牌。'],
   scroll:['无字天书','每行动 3 次，借一张基础牌，本战有效。'],
   wind:['流云佩','每战开局借一张随机基础牌，本战有效。'],
   scroll2:['袖里乾坤','每战第 2 次普通落子后，借两张基础牌。'],
   phoenix:['涅槃羽','最后一条命即将耗尽时，保留它并可重试。本趟限一次。'],
   abacus:['如意算盘','每次进入藏宝阁或茶馆，首次刷新宝物免费。'],
   purse:['聚宝盆','每次获胜多得 6 铜钱，击败首领也算。'],
   mirror:['回梦枕','每战多一次悔棋机会，合计两次。'],
   lantern:['长明灯','施法后能量降到 0 时，立即回复 2 点。每战限一次。'],
   flask:['归元壶','每战第 5 次普通落子后，能量回满至 8。'],
   fan:['窃招扇','每战对手首次施法时，借到该招。已持有则借一张基础牌。'],
   coupon:['折桂签','云游商店每招少花 8 铜钱。刷新费用不变。'],
   drum:['凯旋鼓','每次击败精英或首领，恢复 1 条命，不超过生命上限。'],
  };
  const exclusive=go?{
    lasso:['缚虎索','每战首次普通落子使相邻敌串只剩一气时，对手下一手不能施法。'],
    needle:['续命针','每战首次普通落子救回仅剩一气的己串，令其至少有两气，回 2 能量并借「长蛇出洞」。'],
    koi:['双鱼佩','每战首次一手提走至少两子，回 3 能量并借「趁胜追击」。技能提子也算。'],
    flag:['锁边旗','每战首次普通落在最外一线，封住沿边相邻的空点一手。没有空点时保留。'],
    vase:['四海瓶','每战首次普通落子使该串达到四气或更多，借「四气通达」。'],
    spike:['困龙钉','每战普通落在至少两枚敌棋旁时，吸取最多 2 能量。成功吸取后本战不再触发。'],
    cicada:['金蝉壳','每战首次被提子时，解除禁言和停回能，并借「弃子腾挪」。'],
    eye:['玲珑眼','每战首次普通落子围出一个上下左右都是己棋的空点，回 2 能量并借「妙手回春」。'],
    star:['星罗盘','每战首次普通落在星位，借「星火燎原」。已持有则借基础牌。'],
    net:['金丝网','本手提走敌棋后，封住被提的空点，对手下一手不可落在这些点。'],
    tide:['回潮珠','每战首次被提子时，回 2 能量并借「劫后反攻」。已持有则借基础牌。'],
    bridge:['并蒂莲','普通落子连接至少两串己棋，额外回复 2 能量。']
   }:{
    axe:['开山斧','每战首次普通落在封锁旁，清除周围八格内的封锁，包括首领封锁。'],
    bastion:['护城碑','每战首次普通落子堵住敌方能连五的落点，这枚棋子获得保护并回 2 能量。'],
    thunder:['雷纹印','每战首次普通落子连成四子，对手下一手不能施法。'],
    dragon:['潜龙符','每战首次普通落在棋盘最外两圈，借「左右逢源」。'],
    yin:['两仪锁','每战首次普通落子与敌方实子形成中心对称时，借「你中有我」。'],
    sword:['七星剑','每战第 7 枚普通落子获得保护，并借「拆东补西」。'],
    glass:['照妖镜','每战首次遇到敌方「影分身」，立即消去第一枚虚影，另一枚正常生效。'],
    beacon:['烽火台','每战对手首次普通落子连成四子时，回 2 能量并借「天降正义」。'],
    link:['连星坠','每战首次普通落子连成至少三子，保护经过该点的所有三连及更长连线。'],
    center:['定星盘','每战首次普通落在天元附近的 3×3 内，借「影分身」。已持有则借基础牌。'],
    sand:['解语铃','每战首次遭到禁言时，立即解除这次禁言。'],
    moon:['双生镜','第 4 次普通落子时，若中心对称点为空且仍给对手留有空位，生成一枚虚影，下次行动前成真。']
  };
  const items={...shared,...exclusive};
  const pool=Object.keys(items);
  const owns=(g,key)=>g.run.items.includes(key);
  const art={scroll:0,wind:1,scroll2:2,phoenix:3,abacus:4,purse:5,mirror:6,lantern:7,
   link:8,center:9,sand:10,moon:11,star:12,net:13,tide:14,bridge:15,
   flask:16,fan:17,coupon:18,drum:19,lasso:20,needle:21,koi:22,flag:23,vase:24,spike:25,cicada:26,eye:27,
   axe:28,bastion:29,thunder:30,dragon:31,yin:32,sword:33,glass:34,beacon:35};
  function catalogue(view){
   const group=(title,list)=>'<h3>'+title+' · '+list.length+' 件</h3><div class="stack">'+list.map(k=>view(k)).join('')+'</div>';
   return '<details><summary>爬塔宝物图鉴 · '+pool.length+' 件</summary><p>宝物在本趟旅程内生效。每战限次的效果在重试时重置。借到的招式仅本战可用，已有同招时改借基础牌，基础牌已齐时不重复发牌。</p>'+
    group(go?'围棋专属':'五子棋专属',Object.keys(exclusive))+group('两种棋通用',Object.keys(shared))+'</details>';
  }
  // 只在本战行囊显示进度，图鉴和下次战斗不继承。
  function status(g,k){
   if(g.run.phase!=='fight')return '';
   const a=g.ps[1],target={scroll2:2,flask:5,sword:7}[k];
   if(target)return a.stones>=target?'本战已触发':'普通落子 '+a.stones+' / '+target;
   const used={star:g.starUsed,tide:g.tideUsed,link:g.linkUsed,center:g.centerUsed,
    sand:g.chimeUsed,lantern:g.lampUsed,flame:a.casts>0,bell:a.casts>0,silence:a.casts>0};
   return (g.relicUsed?.[k]||used[k])?'本战已触发':'';
  }
  function picture(k,pic){
   if(!(k in art))return pic(({jade:53,flame:54,shield:55,silence:56,gold:57,bell:58})[k]??61);
   const i=art[k];
   return '<span aria-hidden="true" class="picture relicArt" style="background-position:'+i%4*100/3+'% '+Math.floor(i/4)*100/8+'%"></span>';
  }
  function start(g){
   if(owns(g,'mirror'))g.undos=2;
   if(owns(g,'wind'))g.newCards.push(...draw(g,1,1));
  }
  const ready=g=>g.run.hp===1&&owns(g,'phoenix')&&!g.run.featherUsed;
  function lose(g){
   if(wardReady(g.run)){g.run.wardSpent=g.run.tier||1;g.wardSaved=true}
   else if(ready(g)){g.run.featherUsed=true;g.revived=true}
   else g.run.hp=Math.max(0,g.run.hp-1);
  }
  function heal(g){
   const r=g.run;
   const healed=Number(!!g.heal&&r.hp<r.max);
   const drum=owns(g,'drum')&&['fire','moon','boss'].includes(r.foe)&&r.hp+healed<r.max;
   if(healed||drum){
    g.healed=healed+Number(drum);r.hp+=g.healed;
    if(drum)g.drumHeal=true;
   }
  }
  // 仅沿四个轴延伸，断点、封锁和未成真的虚影都不算实子。堵五时假定中心为白子。
  function lines(g,x,side=1){
   const runs=[];
   for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){
    const line=[x];
    for(const dir of [-1,1]){
     let c=x%15,r=Math.floor(x/15);
     while(true){
      c+=dir*dx;r+=dir*dy;
      if(c<0||r<0||c>14||r>14||g.b[r*15+c]!==side)break;
      line.push(r*15+c);
     }
    }
    runs.push(line);
   }
   return runs;
  }
  function clearWalls(g,x){
   const walls=[];
   for(let y=Math.max(0,Math.floor(x/15)-1);y<=Math.min(14,Math.floor(x/15)+1);y++){
    for(let c=Math.max(0,x%15-1);c<=Math.min(14,x%15+1);c++){
     const k=y*15+c;
     if(g.b[k]===3){walls.push(k);g.b[k]=0;g.shield[k]=false;g.effects.push(k)}
    }
   }
   if(g.bossBlocks)g.bossBlocks=g.bossBlocks.filter(k=>!walls.includes(k));
   return walls.length;
  }
  function trigger(g,p,i,x,shape={}){
   const a=g.ps[1],notes=[],has=id=>owns(g,id);
   const note=(id,msg)=>notes.push(items[id][0]+' · '+msg);
   // 一场战斗内的开关随局面存档、悔棋，重试时从空白局面开始。
   const available=id=>has(id)&&!g.relicUsed?.[id];
   function once(id){
    if(!available(id))return false;
    (g.relicUsed??={})[id]=true;return true;
   }
   const silence=id=>{g.ps[2].ban=Math.max(1,g.ps[2].ban||0);note(id,'对手下一手禁言')};
   function gain(id,n){
    const count=Math.min(8-a.e,n);
    a.e+=count;note(id,count?'能量 +'+count:'能量已满');
   }
   function borrow(id,n,card){
    let added;
    if(card!=null&&!a.hand.includes(card)){a.hand.push(card);added=[card]}
    else added=draw(g,1,n);
    g.newCards.push(...added);
    note(id,added.length?'借到'+added.map(k=>'「'+skills[k][0]+'」').join(''):'基础牌已齐');
   }
   if(p===1&&i!==-2){
    if(i===-1){
     if(has('gold'))gain('gold',1);
     if(has('scroll2')&&a.stones===2)borrow('scroll2',2);
     if(has('shield')&&a.stones%3===0)note('shield',go?'封住四邻空位':'落子受保护');
     if(has('flask')&&a.stones===5)gain('flask',8);
     if(go){
      if(shape.star&&has('star')&&!g.starUsed){g.starUsed=true;borrow('star',1,17)}
      if(shape.joined&&has('bridge'))gain('bridge',2);
      if(shape.atari&&once('lasso'))silence('lasso');
      if(shape.rescue&&once('needle')){gain('needle',2);borrow('needle',1,2)}
      if(shape.border?.length&&once('flag')){
       g.blocked=[...new Set([...g.blocked,...shape.border])];
       note('flag','封住 '+shape.border.length+' 个边线空点');
      }
      if(shape.liberties>=4&&once('vase'))borrow('vase',1,19);
      if(shape.invasion&&a.e<8&&g.ps[2].e>0&&once('spike')){
       const n=Math.min(2,8-a.e,g.ps[2].e);
       a.e+=n;g.ps[2].e-=n;note('spike','吸取 '+n+' 能量');
      }
      if(shape.eye&&once('eye')){gain('eye',2);borrow('eye',1,22)}
     }else{
      if(available('axe')){
       const cleared=clearWalls(g,x);
       if(cleared){once('axe');note('axe','解除 '+cleared+' 处封锁')}
      }
      if(available('bastion')&&lines(g,x,2).some(v=>v.length>=5)){
       once('bastion');if(!g.shield[x])g.shield[x]=true;gain('bastion',2);note('bastion','堵点受保护');
      }
      if((has('link')&&!g.linkUsed)||available('thunder')){
       const runs=lines(g,x);
       if(has('link')&&!g.linkUsed&&runs.some(v=>v.length>=3)){
        g.linkUsed=true;note('link','连线受保护');
        for(const v of runs)if(v.length>=3)for(const k of v)if(!g.shield[k])g.shield[k]=true;
       }
       if(runs.some(v=>v.length===4)&&once('thunder'))silence('thunder');
      }
      if(Math.max(Math.abs(x%15-7),Math.abs(Math.floor(x/15)-7))>=6&&once('dragon'))borrow('dragon',1,20);
      if(g.b[224-x]===2&&once('yin'))borrow('yin',1,5);
      if(a.stones===7&&has('sword')){
       if(!g.shield[x])g.shield[x]=true;
       note('sword','落子受保护');borrow('sword',1,16);
      }
      if(has('center')&&!g.centerUsed&&Math.abs(x%15-7)<=1&&Math.abs(Math.floor(x/15)-7)<=1){
       g.centerUsed=true;borrow('center',1,2);
      }
      const y=224-x;
      if(has('moon')&&a.stones===4&&!g.b[y]&&g.b.some((v,k)=>!v&&k!==y)){
       g.b[y]=4;g.effects.push(y);note('moon','对称点生成虚影');
      }
     }
    }
    if(i>=0&&has('lantern')&&!g.lampUsed&&a.e===0){g.lampUsed=true;gain('lantern',2)}
    if(has('scroll')&&a.moves%3===0)borrow('scroll',1);
    if(go&&g.removed.length>=2&&once('koi')){gain('koi',3);borrow('koi',1,21)}
    if(go&&has('net')&&g.removed.length){
     const empty=g.removed.filter(k=>!g.b[k]);
     g.blocked=[...new Set([...g.blocked,...empty])];
     if(empty.length)note('net','封住 '+empty.length+' 个提子点');
    }
   }else if(p===2){
    if(i>=0&&once('fan'))borrow('fan',1,i);
    if(go&&g.removed.length&&once('cicada')){
     a.ban=0;a.debt=0;note('cicada','解除禁言和停回能');borrow('cicada',1,3);
    }
    if(!go&&i===2&&g.b[x]===5&&once('glass')){
     g.b[x]=0;g.last=g.last.filter(k=>k!==x);note('glass','击散第一枚虚影');
    }
    if(!go&&i===-1&&available('beacon')&&lines(g,x,2).some(v=>v.length===4)){
     once('beacon');gain('beacon',2);borrow('beacon',1,6);
    }
    if(!go&&i===7&&has('sand')&&!g.chimeUsed){g.chimeUsed=true;a.ban=0;note('sand','解除禁言')}
    if(go&&g.removed.length&&has('tide')&&!g.tideUsed){g.tideUsed=true;gain('tide',2);borrow('tide',1,15)}
   }
   if(notes.length)g.log[0].relics=notes.join('　');
  }
  return {items,pool,picture,start,ready,lose,trigger,heal,catalogue,status,
   SUPPLIES,supplyIds,supplyNames,wardReady,shopView,purchase,supplyRow,startRun,startingEnergy};
 };
})();
