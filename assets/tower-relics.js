// 两种棋共用宝物目录。仅在爬塔的真实战斗触发，观战和 AI 估分不改行囊。
(function(){
 'use strict';
 window.createTowerRelics=function(kind,draw,skills){
  const go=kind==='go';
  const items={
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
   ...go?{
    star:['星罗盘','每战首次普通落在星位，借「星火燎原」。已持有则借基础牌。'],
    net:['金丝网','本手提走敌棋后，封住被提的空点，对手下一手不可落在这些点。'],
    tide:['回潮珠','每战首次被提子时，回 2 能量并借「劫后反攻」。已持有则借基础牌。'],
    bridge:['并蒂莲','普通落子连接至少两串己棋，额外回复 2 能量。']
   }:{
    link:['连星坠','每战首次普通落子连成至少三子，保护经过该点的所有三连及更长连线。'],
    center:['定星盘','每战首次普通落在天元附近的 3×3 内，借「影分身」。已持有则借基础牌。'],
    sand:['解语铃','每战首次遭到禁言时，立即解除这次禁言。'],
    moon:['双生镜','第 4 次普通落子时，若中心对称点为空且仍给对手留有空位，生成一枚虚影，下次行动前成真。']
   }
  };
  const pool=Object.keys(items);
  const owns=(g,key)=>g.run.items.includes(key);
  const art={scroll:0,wind:1,scroll2:2,phoenix:3,abacus:4,purse:5,mirror:6,lantern:7,
   link:8,center:9,sand:10,moon:11,star:12,net:13,tide:14,bridge:15};
  function picture(k,pic){
   if(!(k in art))return pic(({jade:53,flame:54,shield:55,silence:56,gold:57,bell:58})[k]??61);
   const i=art[k];
   return '<span aria-hidden="true" class="picture relicArt" style="background-position:'+i%4*100/3+'% '+Math.floor(i/4)*100/3+'%"></span>';
  }
  function start(g){
   if(owns(g,'mirror'))g.undos=2;
   if(owns(g,'wind'))g.newCards.push(...draw(g,1,1));
  }
  const ready=g=>g.run.hp===1&&owns(g,'phoenix')&&!g.run.featherUsed;
  function lose(g){
   if(ready(g)){g.run.featherUsed=true;g.revived=true}
   else g.run.hp=Math.max(0,g.run.hp-1);
  }
  // 三连只沿四个轴延伸，断点、封锁和未成真的虚影都不算实子。
  function protectLines(g,x){
   let found=false;
   for(const [dx,dy] of [[1,0],[0,1],[1,1],[1,-1]]){
    const line=[x];
    for(const dir of [-1,1]){
     let c=x%15,r=Math.floor(x/15);
     while(true){
      c+=dir*dx;r+=dir*dy;
      if(c<0||r<0||c>14||r>14||g.b[r*15+c]!==1)break;
      line.push(r*15+c);
     }
    }
    if(line.length>=3){
     found=true;
     for(const k of line)if(!g.shield[k])g.shield[k]=true;
    }
   }
   return found;
  }
  function trigger(g,p,i,x,star=false,joined=false){
   const a=g.ps[1],notes=[],has=id=>owns(g,id);
   const note=(id,msg)=>notes.push(items[id][0]+' · '+msg);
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
     if(go){
      if(star&&has('star')&&!g.starUsed){g.starUsed=true;borrow('star',1,17)}
      if(joined&&has('bridge'))gain('bridge',2);
     }else{
      if(has('link')&&!g.linkUsed&&protectLines(g,x)){g.linkUsed=true;note('link','连线受保护')}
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
    if(go&&has('net')&&g.removed.length){
     const empty=g.removed.filter(k=>!g.b[k]);
     g.blocked=[...new Set([...g.blocked,...empty])];
     if(empty.length)note('net','封住 '+empty.length+' 个提子点');
    }
   }else if(p===2){
    if(!go&&i===7&&has('sand')&&!g.chimeUsed){g.chimeUsed=true;a.ban=0;note('sand','解除禁言')}
    if(go&&g.removed.length&&has('tide')&&!g.tideUsed){g.tideUsed=true;gain('tide',2);borrow('tide',1,15)}
   }
   if(notes.length)g.log[0].relics=notes.join('　');
  }
  return {items,pool,picture,start,ready,lose,trigger};
 };
})();
