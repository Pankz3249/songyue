// 全部动画只读局面。每一帧由进度重新计算路径，旋转屏幕时仍会落到正确位置。
(function(L){
'use strict';
const {min,max,sin,cos,PI,abs,sqrt}=Math,T=PI*2;
const clamp=u=>min(1,max(0,u)),mix=(a,b,u)=>a+(b-a)*u;
function frac(i){const v=sin(i*32.876+4.579)*1117.7;return v-Math.floor(v)}
function arc(a,b,u,lift){
 const v=u*u*(3-2*u),d=sin(PI*u);
 return {x:mix(a.x,b.x,v)+d*(b.y-a.y)*.105,y:mix(a.y,b.y,v)-lift*d,
  w:mix(a.w,b.w,v)*(1+.16*d),r:mix(a.r,b.r,v)+(a.x>b.x?-1:1)*d*.32};
}
function trail(k,a,b,u,lift,col){
 const {c,poly,star}=k;
 c.save();c.globalCompositeOperation='lighter';
 for(let j=0;j<4;j++){
  let last=null;
  for(let i=0;i<14;i++){
   const v=i/13,t=max(0,u-(1-v)*.49);
   const p=arc(a,b,t,lift),m=p.w*(j-1.5)*.156*sin(t*PI);
   const pt=[p.x+m,p.y+m*.5];
   c.globalAlpha=(.05+v*.55)*sin(t*PI);
   if(last)poly([last,pt],null,j===1?'#fff5b3':col,max(.7,v*p.w*(j===2?.13:.034)));
   if(i%5===0)star(pt[0],pt[1],p.w*.066,'#ffe4a2');
   last=pt;
  }
 }
 c.restore()
}
// 带重力的光粒。落牌冲击波和结算烟花使用不同的初速和阻力。
function burst(k,x,y,r,p,col,fire=false,seed=0){
 if(p<=0||p>=1)return;
 const {c,ellipse,poly,star,fade,dot}=k;
 c.save();c.globalCompositeOperation='lighter';
 const q=1-(1-p)**3;
 c.globalAlpha*=(1-p)**2;
 dot(x,y,r,fade(x,y,r,col+'bc'));
 if(!fire)for(let j=0;j<3;j++)ellipse(x,y,r*q*(.92+j*.19),r*q*(.74+j*.13),null,j===1?'#fff6b2':col,3-j);
 const count=fire?55:36;
 for(let i=0;i<count;i++){
  const a=i*T/count+frac(i+seed)*.12;
  const speed=.57+frac(i*4+seed)*.58;
  const u=fire?1-(1-p)**2:q,d=r*speed*u;
  const dx=d*cos(a),dy=d*sin(a),fall=(fire?.63:.33)*r*p*p;
  const X=x+dx,Y=y+dy+fall,trail=.29*(1-p);
  c.globalAlpha=(fire||!k.world?1:.56)*(1-p)*(.59+frac(i)*.41);
  poly([[X-dx*trail,Y-(dy+fall*1.8)*trail],[X,Y]],null,i%3?col:'#fff2bd',max(.6,2.6*(1-p)));
  if(i%4===0)star(X,Y,r*.052*(1-p),'#fff5dc');else dot(X,Y,max(.5,1.8*(1-p)),col)
 }
 c.restore();
}
// 四种花色的落牌纹样。使用出牌时的花色，流光牌会折射四道不同颜色的光。
function flourish(k,at,colour,p,prism){
 if(p<=0||p>=1)return;
 const {c,poly,star,dot,hues,ellipse}=k;
 const r=at.w*(.46+.69*(1-(1-p)**3));
 const col=hues[colour];
 c.save();c.translate(at.x,at.y);c.globalCompositeOperation='lighter';
 c.globalAlpha*=sin(PI*sqrt(p))*.88;
 if(prism){
  for(let j=0;j<4;j++){
   c.rotate(PI/2);
   ellipse(0,0,r,r,null,hues[j],at.w*.052,p*2,p*2+1.47);
   star(r*cos(p*2),r*sin(p*2),r*.11,'#fffcd2')
  }
 }else if(colour===0){
  c.rotate(p*.77);
  for(let i=0;i<14;i++){
   c.rotate(T/14);
   poly([[r*.47,-.13*r],[r*.81,0],[r*1.23,.38*r],[r*.95,.23*r],[r*.66,.14*r]],i%2?'#ff632ca6':'#ffb15491');
   poly([[r*.66,.09*r],[r*1.07,.26*r],[r*.86,.11*r]],'#ffe484')
  }
 }else if(colour===1){
  for(let j=0;j<3;j++){
   c.rotate(T/3);
   const pts=[];
   for(let i=0;i<=22;i++){
    const v=i/22,a=v*1.97+p*1.88,d=r*(.55+v*.58);
    pts.push([cos(a)*d,sin(a)*d])
   }
   poly(pts,null,'#6cc8ffa6',r*.087);
   poly(pts,null,'#d7ffff',r*.018);
   for(let j=0;j<5;j++)dot(pts[22][0]+(frac(j)-.5)*.29*r,pts[22][1]+(frac(j+9)-.5)*.29*r,.032*r*frac(j+8),'#baf9ff')
  }
 }else if(colour===2){
  for(let j=0;j<13;j++){
   const a=j*T/13+p*.86,d=r*(.79+.39*frac(j));
   c.save();c.translate(cos(a)*d,sin(a)*d);c.rotate(a+p*3);c.scale(r*.23,r*.23);
   poly([[-1,0],[-.3,-.34],[.35,-.23],[1,.17],[.43,.34],[-.44,.22]],'#3fe5a4bc');
   poly([[-1,0],[.25,0],[1,.17]],null,'#fff8b8',.07);c.restore()
  }
 }else{
  const pts=[];
  for(let j=0;j<8;j++){
   const a=j*T/7+p*.83,d=r*(.82+frac(j%7)*.32);
   const x=cos(a)*d,y=sin(a)*d;
   pts.push([x,y]);star(x,y,r*(.06+.075*frac(j+3)),'#fef8ff');
  }
  poly(pts,null,col,1.5)
 }
 c.restore()
}
// The flight changes the pitch and curvature as the sheet leaves the hand.
// The projected shadow grows softer at the apex and tightens as the card settles.
function airborne(k,id,at,u,turn,landing,rebound=0){
 const up=4*u*(1-u),ease=u*u*(3-2*u);
 const yaw=turn?PI*(1-ease):.15*up*(at.r<0?-1:1);
 const pitch=mix(landing?.21:.785,landing?.785:.21,ease)-up*.39-rebound*.28;
 k.card(id,at.x,at.y,at.w,at.r,{kind:'air',yaw,pitch,
  lift:.008+up*.81+rebound*.2,bend:.002+.15*up-.083*rebound})
}
// The reverse follows the *new* direction. A penalty fans out towards
// the actual recipient, including the local hand on the near edge.
function actionLight(k,e,p){
 if(p<=0||p>=1)return;
 const {c,spots,ellipse,poly,star,text,s,H,W}=k;
 const rank=L.rank(e.id);
 if(rank<10||rank>12)return;
 const {top,seats}=spots,b=seats[e.target],x=top.x,y=top.y;
 const w=min(top.w,W*.172),q=1-(1-p)**2,alpha=min(1,p*8,(1-p)*4);
 c.save();c.globalCompositeOperation='lighter';
 if(rank===11){
  const dir=s.g.dir,r=w*(.76+.63*q),tilt=.57;
  c.translate(x,y);c.scale(1,tilt);
  for(let side=0;side<2;side++){
   const t=dir*(q*3.51+.12)+side*PI;
   const tint=side?'#59dfff':'#ffad49';
   const points=[];
   for(let i=0;i<=40;i++){
    const a=t-(1-i/40)*dir*2.44;
    points.push([cos(a)*r,sin(a)*r]);
    if(i%4===0)star(cos(a)*r*1.124,sin(a)*r*1.124,w*.037,tint)
   }
   c.globalAlpha=alpha*.38;poly(points,null,tint,w*.16);
   c.globalAlpha=alpha;poly(points,null,tint,w*.075);poly(points,null,'#fff6be',w*.021);
   c.save();c.translate(r*cos(t),r*sin(t));c.rotate(t);c.scale(1,dir);
   poly([[-w*.168,-w*.078],[0,w*.261],[w*.168,-w*.078],[0,0]],'#fff7cd');
   star(0,.05*w,w*.133,'#fff3c5');c.restore()
  }
 }else if(rank===12){
  const end={x:b.x,y:b.y+(e.target===s.view?-.37:.29)*w};
  for(let j=0;j<e.got.length;j++){
   const u=clamp((p-j*.16)/.57);
   if(!u)continue;
   const pts=[];
   for(let i=0;i<=24;i++){
    const v=clamp(u-(24-i)/38),off=sin(v*PI)*(j?1:-1)*w;
    pts.push([mix(x,end.x,v)+off*.48,mix(y,end.y,v)-w*.42*sin(PI*v)+off*.26])
   }
   c.globalAlpha=alpha*(1-u*.78)*.62;
   poly(pts,null,'#ff522e',w*.105);
   c.globalAlpha*=1.4;poly(pts,null,'#ffdb8e',w*.026);
   star(...pts[24],w*.129,'#ffb836');
   if(u>=1)burst(k,end.x,end.y,w*.65,clamp((p-.57-j*.16)*3),'#ff8e48',true,j+1)
  }
  if(p>.42){
   c.globalAlpha=alpha;c.globalCompositeOperation='source-over';
   c.shadowColor='#ac2d06';c.shadowBlur=9;
   text('+'+e.got.length,end.x+min(w*.42,W*.048),max(48,min(H-55,end.y-38*(p-.42))),max(24,w*.34),'#fff2b5',900)
  }
 }else{
  c.globalAlpha=alpha;c.translate(x,y);c.rotate(-.91+.26*q);
  const r=w*(.95-.25*q);
  ellipse(0,0,r,r,null,'#ff8f57',w*.072);
  poly([[-r,0],[r,0]],null,'#ffbe74',w*.094);
  star(r,0,.18*w,'#fff4b3')
 }
 c.restore()
}
function animate(k,fx){
 const {c,H,mid,g,s,spots,card,hues,gold,white,rect,text,fonts,lin}=k;
 const {deck,top,seats,cards}=spots,p=fx.progress,e=fx.ev;
 if(fx.type==='deal'){
  const n=g.players.length;
  for(let j=0;j<6*n;j++){
   const u=(p-.74*j/(6*n-1))/.25;
   if(u<=0||u>=1)continue;
   const who=j%n,own=who===s.view;
   const id=own?L.sorted(g.players[who].hand)[Math.floor(j/n)]:-1;
   const goal=(own&&cards[id])||seats[who],v=arc(deck,goal,u,deck.w*.36);
   const flip=own&&!s.gate?cos(u*PI):1;
   if(k.world)airborne(k,own&&!s.gate?id:-1,v,u,own&&!s.gate,false);
   else card(flip<0?id:-1,v.x,v.y,v.w*.91,v.r,{flat:true,squeeze:abs(flip),shine:u});
  }
  return;
 }
 const played=e.kind==='play',by=seats[e.by];
 const start=played?(fx.source||cards[e.id]||by):deck,stop=played?top:seats[e.target];
 const accent=played?hues[s.g.colour]:gold;
 let label='';
 if(played){
  const split=e.got.length?.395:.54;
  // 对手先伸手再放牌；落点和音效沿用原时刻。玩家拖出的牌从手指位置立即出发。
  const release=k.world&&e.by!==s.view?L.releaseAt(fx.duration,e.got.length):0;
  if(p<release)return;
  const u=clamp((p-release)/(split-release)),v=clamp((p-split)/(1-split));
  const lift=fx.source?top.w*.105:min(H*.117,top.w*.75);
  if(u<1&&!k.world)trail(k,start,stop,u,lift,accent);
  const at=arc(start,stop,u,lift),face=e.by===s.view&&!s.gate;
  const flip=face?-1:cos(u*PI);
  const bounce=1+.125*sin(v*PI*3)*(1-v)**3;
  c.save();c.globalAlpha=k.world?.57:1;
  if(!k.world||e.extra||L.rank(e.id)>9)burst(k,top.x,top.y,top.w*1.19,v,accent);
  flourish(k,top,s.g.colour,v,L.rank(e.id)===13);
  c.restore();
  if(k.world)airborne(k,e.id,at,u,!face,true,sin(v*PI*2.6)*(1-v)**3);
  else card(flip>0?-1:e.id,at.x,at.y,at.w*bounce,at.r,{squeeze:abs(flip),glow:accent,shine:clamp((p-.27)*1.7)});
  const rank=L.rank(e.id);
  actionLight(k,e,v);
  if(e.win)label='终 局';
  else if(e.extra)label='追 光  ·  再出一张';
  else if(rank===13)label='换 色  ·  '+L.suits[s.g.colour];
  else if(rank===12)label=g.players[e.target].name+'  +'+e.got.length;
  else if(rank===11)label=g.players.length===2?'逆 转  ·  再出一手':'逆 转';
  else if(rank===10)label='跳 过  ·  '+g.players[e.target].name;
  else if(e.chase)label='追 光';
  if(e.last)label=(label?label+'    ':'')+g.players[e.by].name+' 剩 1 张';
 }else if(e.kind==='pass')label=e.chase?'收 手':'保 留';
 else if(!e.got.length)label='过 牌';
 for(let i=0;i<e.got.length;i++){
  const v=played?(p-.44-i*.13)/.425:p;
  if(v<=0||v>=1)continue;
  const goal=seats[e.target],at=arc(deck,goal,v,deck.w*.54);
  const flip=e.target===s.view&&!s.gate?cos(PI*v):1;
  if(k.world){
   const known=e.target===s.view&&!s.gate;
   airborne(k,known?e.got[i]:-1,at,v,known,false);
   continue
  }
  trail(k,deck,goal,v,deck.w*.54,gold);
  card(flip<0?e.got[i]:-1,at.x,at.y,at.w,at.r,{glow:'#ffd682',squeeze:abs(flip),shine:v});
 }
 if(label){
  const u=clamp((p-(played?.32:0))/(played?.68:1));
  const w=min(k.W-20,label.length*19+93),y=top.y-top.w*.77+12*(1-u)**3;
  c.save();c.globalAlpha=min(1,u*6,(1-u)*8);
  rect(mid-w/2,y-19,w,38,19,lin(mid-w/2,y,mid+w/2,y,'#061527d0','#041425ff','#061527d0'),accent);
  text(label,mid,y,18,white,700,'center',fonts,w-15);
  c.restore();
 }
}
function finish(k){
 const {c,W,H,mid,g,s,t,curtain,card,btn,poly,text,dot,ellipse,star,lin,fade,tag,fonts,white,gold,hues}=k;
 curtain();
 const dt=s.fxOn?max(0,t-s.victory):1900,enter=1-(1-clamp(dt/690))**4;
 const h=min(H-12,785),o=(H-h)/2,cy=o+h*.402,base=min(W*.31,h*.205);
 const tints=[gold,'#8aeafa','#ff9f9a','#c8a1ff','#fff2a9'];
 const tie=g.winner<0,winner=g.players[g.winner],colour=tie?gold:hues[g.colour];
 const label=tie?'和 局':winner.name==='你'?'你 赢 了':winner.name+' 获胜';
 c.fillStyle=lin(0,0,0,H,'#01092883','#02133159','#020916eb');c.fillRect(0,0,W,H);
 if(s.fxOn){
  for(let j=0;j<6;j++){
   const p=((dt-j*287)%3600)/1370;
   burst(k,(j%2?.79:.21)*W+(frac(j)-.5)*W*.2,o+h*(.14+frac(19+j)*.46),min(W*.26,h*.237),(p),tints[j%5],true,j*999);
  }
  for(let i=0;i<92;i++){
   const p=(dt*(.00014+frac(i)*.00024)+frac(i+31))%1,a=i*12+dt*.004;
   const x=frac(i*9)*W+cos(i+p*8)*25,y=(H+35)*p-18;
   c.save();c.translate(x,y);c.rotate(a);c.globalAlpha=clamp(dt/590)*sin(PI*p)*.83;
   c.fillStyle=tints[i%5];c.fillRect(-2,-5,4*cos(a),8*frac(i+4)+2);c.restore()
  }
 }
 c.save();c.translate(mid,cy);c.scale(.65+.35*enter,.65+.35*enter);
 const r=base*1.202;
 dot(0,0,r*2.8,fade(0,0,r*2.8,colour+'b4','#05143a00'));
 c.save();c.rotate(dt*.000091);
 for(let j=0;j<32;j++){
  const w=r*(j%2?.042:.108);
  poly([[0,0],[r*2.2,w],[r*2.2,-w]],lin(0,0,r*2.2,0,'#ffb45794','#ffeab347','#e4b46c00'));
  c.rotate(T/32)
 }
 for(let j=0;j<72;j++){
  c.rotate(T/72);
  const a=j%6===0;
  if(a)star(r,0,base*.046,white);
  else poly([[r*.98,0],[r*1.02,0]],null,'#ffebb386',1)
 }
 c.restore();
 for(const z of [.91,.952,1.044])ellipse(0,0,r*z,r*z,null,z<.94?'#fdcd81af':'#ffe3a738',1.3);
 for(const d of [-1,1]){
  c.save();c.scale(d,1);
  for(let j=0;j<12;j++){
   const a=.41+j*.114,px=sin(a)*r*.825,py=cos(a)*r*.86;
   c.save();c.translate(px,py);c.rotate(-a);
   const b=r*(.117+.032*sin(PI*j/11));
   poly([[0,0],[b*.31,-b*.3],[b*.98,-b*.39],[b*.62,-b*.074]],lin(0,0,b,-b*.33,'#c98642','#fff1b1'));
   poly([[0,0],[b*.65,.046*b],[b,.37*b],[b*.38,b*.27]],'#efb971');c.restore()
  }
  c.restore()
 }
 const float=s.fxOn?sin(dt*.0026)*base*.025:0;
 const cw=base*(1+.93*(1-enter));
 card(L.top(g),0,float,cw,-.96*(1-enter),{glow:colour,shine:(dt%2900)/1750});
 const u=base*.29;
 c.save();c.translate(0,-base*.945);
 const points=[[-1,-.41],[-.44,-.01],[0,-.73],[.44,-.01],[1,-.41],[.72,.39],[-.72,.39]];
 poly(points.map(([a,b])=>[u*a,u*b]),lin(0,-u*.68,0,u*.5,'#fff1aa','#d28d3c','#ffe08c'),white,1.2);
 star(0,-u*.79,u*.18);dot(0,u*.023,u*.116,colour,'#fffacc',1.2);c.restore();
 for(let j=0;j<11;j++){
  const a=frac(j)*T;
  star(cos(a)*base*.83,sin(a)*base*.88,base*.04*(1+.78*sin(dt*.005+j)),white)
 }
 c.restore();
 tag('流 光 牌 局',mid,o+h*.064,122,16);
 const sy=o+h*.708,fs=min(h*.084,W*.143,65);
 c.save();c.globalAlpha=enter;c.shadowColor='#000a1e';c.shadowBlur=13;c.shadowOffsetY=3;
 text(label,mid,sy+(1-enter)*32,fs,lin(0,sy-fs*.5,0,sy+fs*.55,'#fffdee','#ffebae','#f1ac57'),900,'center',fonts,W-26);
 c.restore();
 text(g.players.length+' 人局     ·     共出 '+g.plays+' 张     ·     '+(tie?'牌堆已空':'终牌 '+L.name(L.top(g))),mid,o+h*.798,min(16,W/25),white,500,'center',k.sans,W-23);
 const width=min(412,W-32),bh=min(53,h*.1),by=o+h*.90-bh*.5;
 if(s.online){btn('room','返回联机房间',mid-width*.5,by,width,bh,'gold',18);return}
 btn('lobby','牌局大厅',mid-width/2,by,width*.414,bh,'',16);
 btn('again','再来一局',mid-width*.086+11,by,width*.586-11,bh,'gold',18);
}
L.animate=animate;L.finish=finish;
})(globalThis.LG);
