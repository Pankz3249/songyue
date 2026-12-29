(function(L){
'use strict';
const pi=Math.PI,tau=pi*2,{max,min,sin,cos,abs}=Math;
const clamp=(v,a,b)=>min(b,max(a,v));
const hues=['#ff8879','#71caff','#60edbb','#d39aff','#ffda95'];
const gold='#ffdda0',white='#fff4da',dim='#afc2d5',navy='#0a1930';
const fonts='"STKaiti","Kaiti SC","KaiTi","Noto Serif CJK SC","Noto Serif CJK JP","Songti SC",serif';
const sans='"PingFang SC","Microsoft YaHei","Noto Sans CJK SC","Noto Sans CJK JP",sans-serif';
function render(c,W,H,images,s,t,world){
 const zones=[],spots={cards:{},seats:[]},mid=W/2,small=W<630,short=H<620,wide=W>=760&&W/H>=1.1;
 const now=s.fxOn?t:0,hover=s.hover,press=s.press;
 const X=min(1330,W),left=(W-X)/2;
 const pad=small?13:clamp(X*.032,17,48),navH=short?48:small?56:74;
 const g=s.fx?.before||s.g;
 const lin=(x,y,x1,y1,...cl)=>{let p=c.createLinearGradient(x,y,x1,y1);cl.forEach((v,i)=>p.addColorStop(i/(cl.length-1),v));return p};
 function fade(x,y,r,a,b='#07132300'){let p=c.createRadialGradient(x,y,0,x,y,r);p.addColorStop(0,a);p.addColorStop(1,b);return p}
 function paint(bg,stroke,w=1){
  if(bg){c.fillStyle=bg;c.fill()}if(stroke&&w>0){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
 }
 function rect(x,y,w,h,r,bg,stroke,width){
  c.beginPath();
  r=min(r,w*.5,h*.5);
  if(c.roundRect)c.roundRect(x,y,w,h,r);
  else {c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r)}
  c.closePath();paint(bg,stroke,width);
 }
 function ellipse(x,y,rx,ry,bg,stroke,b=1,start=0,end=tau){c.beginPath();c.ellipse(x,y,rx,ry,0,start,end);paint(bg,stroke,b)}
 function dot(x,y,r,bg,stroke,b=1){ellipse(x,y,r,r,bg,stroke,b)}
 function poly(p,bg,st,b=1){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(bg)c.closePath();paint(bg,st,b)}
 function text(txt,x,y,size,col=white,weight=500,align='center',family=sans,limit){
  c.font=(Math.round(weight/100)*100)+' '+size+'px '+family;c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;
  if(limit)c.fillText(txt,x,y,limit);else c.fillText(txt,x,y)
 }
 function star(x,y,r,col=gold){
  const p=[];for(let i=0;i<8;i++){const d=i%2?r*.235:r;p.push([x+cos(pi/4*i)*d,y+sin(pi/4*i)*d])}poly(p,col);
 }
 function shine(x,y,w,h,u){
  const a=x-w+u*w*2;
  c.fillStyle=lin(a-w*.32,y,a+w*.42,y+h*.13,'#fff8cb00','#fff9d454','#ffffff00');c.fillRect(x,y,w,h)
 }
 function card(id,x,y,w,rot=0,opt={}){
  if(w<1)return;
  if(world&&opt.kind){world.card(id,x,y,w,rot,opt);return}
  const h=1.5*w,mx=-w/2,my=-h/2,kind=id<0?4:L.suit(id),index=id<0?0:kind===4?1:L.rank(id)-1;
  const tw=images[kind].width/(kind===4?2:4),th=tw*1.5;
  c.save();c.translate(x,y);
  if(opt.kind==='deck'||opt.kind==='pile')c.scale(1,.773);
  c.rotate(rot);
  if(opt.squeeze!=null)c.scale(max(.02,opt.squeeze),1);
  if(w>32&&!opt.flat){
   c.shadowColor=opt.glow||'#010817e6';c.shadowBlur=w*(opt.glow?.17:.105);c.shadowOffsetY=opt.glow?0:w*.06;
   rect(mx,my+1,w,h,w*.073,'#22192a');c.shadowColor='transparent';
   rect(mx,my+1.3,w,h,w*.073,'#835c37','#311718',1.4);
  }
  rect(mx,my,w,h,w*.067);c.clip();
  c.drawImage(images[kind],index%4*tw,Math.floor(index/4)*th,tw,th,mx,my,w,h);
  if(opt.dim){c.fillStyle='#06132673';c.fillRect(mx,my,w,h)}
  if(opt.shine!=null)shine(mx,my,w,h,opt.shine);
  c.restore()
 }
 function hit(id,x,y,w,h,label){
  zones.push({id,x,y,w,h,label:label||id})
 }
 function icon(k,x,y,r,col){
  c.save();c.translate(x,y);c.scale(r/12,r/12);const path=(a)=>poly(a,null,col,1.85);
  if(k==='back'||k==='next'){if(k==='next')c.rotate(pi);path([[2,-7],[-5,0],[2,7]])}
  if(k==='home'){path([[-10,0],[0,-9],[10,0]]);path([[-7,-2],[-7,9],[-2,9],[-2,3],[2,3],[2,9],[7,9],[7,-2]])}
  if(k==='close'){path([[-6,-6],[6,6]]);path([[6,-6],[-6,6]])}
  if(k==='info'){dot(0,0,9.5,null,col,1.7);text('?',0,1,15,col,700,'center','serif')}
  if(k==='light'||k==='dark'){star(-2,1,9,col);star(7,-6,4,col);star(6,7,3,col);if(k==='dark')path([[-9,-10],[10,9]])}
  if(k==='sound'||k==='mute'){
   poly([[-10,-3],[-6,-3],[-1,-8],[-1,8],[-6,3],[-10,3]],col);
   if(k==='sound'){for(let a of [6,10])ellipse(-1,0,a,a,null,col,1.65,-.77,.77)}
   else {path([[4,-3],[10,3]]);path([[10,-3],[4,3]])}
  }
  if(k==='log'){for(const a of [-6,0,6]){path([[-4,a],[9,a]]);dot(-8,a,1.3,col)}}
  if(k==='minus'||k==='add'){path([[-6,0],[6,0]]);if(k==='add')path([[0,-6],[0,6]])}
  c.restore()
 }
 function btn(id,label,x,y,w,h,style='',sz=16,glyph,alt){
  const main=style==='gold',active=hover===id||press===id,on=style==='on',off=style==='off';
  if(!off)hit(id,x,y,w,h,alt||label);
  c.save();if(press===id)c.translate(0,1.4);
  const col=main?'#352314':off?'#798b9e':active||on?white:gold;
  if(main){
   c.shadowColor='#ffad4240';c.shadowBlur=18;
   rect(x,y,w,h,11,lin(x,y,x+w,y+h,'#daa463','#ffebbd','#ffe0a3','#dfad70'),'#ffe6b5',1.3);
   c.shadowColor='transparent';rect(x+4,y+4,w-8,h-8,8,null,'#90603985');
   if(active)rect(x,y,w,h,11,'#fff5cd36');
   if(w>160){star(x+22,y+h/2,5,'#976335');star(x+w-22,y+h/2,5,'#976335')}
  }else if(style!=='bare'||active)rect(x,y,w,h,min(11,h/2),off?'#0a192a96':on?'#60513b':active?'#3c4261f0':'#132342e6',on?'#ffdc94':off?'#67829c2f':active?'#f1d49bc0':'#b4b5ab58',on?1.6:1);
  if(glyph)icon(glyph,label?x+16:x+w/2,y+h/2,12,col);
  if(label)text(label,x+w/2+(glyph?10:0),y+h/2+.25,sz,col,main||on?700:550,'center',main?fonts:sans,w-(glyph?34:9));
  c.restore()
 }
 function panel(x,y,w,h,rad=22){
  c.save();c.shadowColor='#010713b8';c.shadowBlur=30;c.shadowOffsetY=9;
  rect(x,y,w,h,rad,lin(x,y,x+w*.4,y+h,'#253651f7','#152138f9','#0f1527fc'),'#ac9467',1.15);
  c.restore();rect(x+5,y+5,w-10,h-10,rad-4,null,'#aabed82b');
  const a=x+w/2;poly([[a-w*.28,y],[a+w*.28,y]],null,lin(a-w*.28,y,a+w*.28,y,'#edc47b00','#ffedbc','#edc47b00'),1.8);
  star(a,y,6);
 }
 function tag(str,x,y,w,size=13){
  for(let k of [-1,1]){
   const xx=x+k*w*.5;poly([[xx,y],[xx+k*size*2.4,y]],null,lin(xx,y,xx+k*size*2.4,y,'#ffcf7c','#e7b76600'),1.1);
   star(xx,y,3.8)
  }
  text(str,x,y,size,gold,600,'center',fonts)
 }
 function backdrop(){
  c.clearRect(0,0,W,H);
  if(world)world.begin(W,H,s,t);
  else{
   const m=L.viewRoom(W,H),img=images[m.index];
   c.drawImage(img,m.x*img.width,m.y*img.height,m.w*img.width,m.h*img.height,0,0,W,H);
   const a=L.theater(W,H,s,0);
   const ww=a.rx/.473,hh=a.ry/.232;
   const rh=W/H<1.09?hh*.84:hh;
   c.drawImage(images[15],mid-ww/2,a.cy-rh*.508,ww,rh);
   for(const v of a.seats){
    const [u,b,w,h]=v.tile,p=images[v.index];
    c.drawImage(p,u*p.width,b*p.height,w*p.width,h*p.height,v.x-v.w/3,v.y-v.w/2,v.w*2/3,v.w);
   }
   // Pre-rendered using the live table's camera. Trim only the transparent upper margin.
   c.save();c.translate(mid,a.cy);
   if(g?.dir<0)c.scale(-1,1);
   c.drawImage(images[14],-ww/2,hh*(550/1944-.508),ww,hh*(1394/1944));
   c.restore()
  }
  c.fillStyle=lin(0,0,0,navH*1.6,'#030a0ed4','#05090d4a','#030b0d00');
  c.fillRect(0,0,W,navH*1.6);
  c.fillStyle=lin(0,H-95,0,H,'#050a0800','#050d0a94','#050b0aea');
  c.fillRect(0,H-95,W,95);
  if(s.fxOn)for(let i=0;i<(small?12:29);i++){
   const u=(i*.618+1)%1,v=((i*i*.1733+now/52000)%1);
   c.globalAlpha=.23+.21*sin(now/1100+3*i);
   dot(u*W+sin(i+now/2900)*11,H-v*H,i%3*.44+.48,'#ffdea3')
  }
  c.globalAlpha=1
 }
 function nav(){
  const y=navH/2-20,a=small?7:pad-4;let x=W-a;
  if(!g)btn('cast',W<530?'角色':'角色图鉴',a+95,y,W<530?48:96,40,'bare',15,null,'角色图鉴');
  btn('exit',s.online?'联机房间':g?'牌局大厅':'返回棋社',a,y,94,40,'bare',15,'back');
  if(g&&W>875){
   c.save();c.shadowColor='#090f2d';c.shadowBlur=7;
   text(s.online?(s.disconnected?'正在重连':'房间 '+s.code):'流 光 牌 局',mid,navH/2-6,short?16:18,white,700,'center',fonts);
   c.restore()
  }
  function tool(id,ic,alt){x-=42;btn(id,'',x,y,41,40,'bare',14,ic,alt)}
  x-=70;spots.music={x,y,w:70,h:40};
  tool('help','info','玩法说明');tool('sound',s.sound?'sound':'mute',s.sound?'关闭音效':'开启音效');
  if(g)tool('log','log','出牌记录');
  const gw=W<424?40:small?105:123;
  const compactLoad=gw===40&&s.loading;
  btn('quality',gw===40?(s.loading?'…':''):s.loading?'载入中…':world?'高配  ·  3D':'低配  ·  静态',x-gw-5,y+2,gw,36,'',small?13:14,compactLoad?null:'light','画质设置，'+(s.loading?'正在载入 3D':world?'当前高配 3D':'当前低配静态'))
 }
 function lobby(){
  const room=H-navH,config=s.config,saved=!!s.save;
  const pw=wide?min(450,X*.412):min(445,W-24);
  const ph=wide?min(520,room-22):min(saved?451:406,(room-16)*(saved?.65:.60));
  const px=wide?left+X-pad-pw:mid-pw/2,py=wide?navH+(room-ph)*.45:navH+room-ph-clamp(room*.043,12,56);
  const hx=wide?(left+px)/2:mid,hw=wide?(px-left):W;
  const area=wide?min(room*.94,635):py-navH-8,hy=wide?navH+(room-area)*.4:navH;
  const fs=min(hw*.135,area*.20,80),compact=ph<348;
  const titleY=hy+area*(wide?.17:.155);
  c.save();c.shadowColor='#00112b';c.shadowBlur=15;c.shadowOffsetY=3;
  if(wide)tag('松 月 棋 社',hx,titleY-fs*.89,123,15);
  text('流 光 牌 局',hx,titleY,fs,lin(hx,titleY-fs*.53,hx,titleY+fs*.55,'#fffddc','#ffedba','#e5ac5e'),900,'center',fonts,hw*.89);
  c.restore();
  const cw=min(hw*.265,area*(wide?.32:area>=242?.268:.31),198),cy=hy+area*(wide?.575:.561);
  for(let i=-2;i<=2;i++){
   const idx=i+2,tilt=i*.223,ids=[31,77,6,52,96];
   const x=hx+cw*i*.556,y=cy+cw*.073*i*i+(s.fxOn?2.4*sin(now*.00145+i*.58):0);
   card(ids[idx],x,y,cw,tilt,{kind:'fan',shine:s.fxOn?clamp((now%5200-idx*160)/1080,0,1):1});
  }
  if(wide||area>=242){
   c.save();c.shadowColor='#000b20';c.shadowBlur=6;
   text(config.simple?'同色同点可接  ·  先出完者胜':'同色可接  ·  同点追光  ·  先出完者胜',hx,hy+area*.944,min(wide?18:15,hw/23),white,600,'center',fonts,hw-10);
   c.restore()
  }
  panel(px,py,pw,ph);
  const gap=clamp(pw*.063,16,30),l=px+gap,r=px+pw-gap,bw=r-l,cx=px+pw/2;
  const bh=clamp(ph*.117,34,53),ah=clamp(ph*.099,32,44);
  const extra=saved?bh+7:0;
  const free=ph-extra,top=py+free*.111,sy=py+free*.264,iy=py+free*.398;
  const start=py+ph-bh-(compact?13:21),knob=min(41,ah,free*.136);
  const fy=min(py+free*.738,start-extra-knob/2-(compact?5:12));
  const ly=min(py+free*.58,fy-knob-(compact?4:9));
  const label=compact?14:16;
  const tabH=min(40,free*.13);
  for(let i=0;i<2;i++)btn('type'+i,i?'追光玩法':'基础玩法',l+i*(bw+8)*.5,top-tabH*.5+3,(bw-8)*.5,tabH,Number(!config.simple)===i?'on':'',compact?14:16);
  text('总人数',l,sy,label,white,600,'left');text(config.n+' 人局',r,sy,label,gold,600,'right');
  const tile=(bw-6*5)/7;
  for(let i=0;i<7;i++)btn('n'+(i+2),''+(i+2),l+i*(tile+5),iy-ah/2,tile,ah,config.n===i+2?'on':'',min(19,tile*.52),null,(i+2)+' 人局');
  text('本机玩家',l,ly,label,white,600,'left');
  if(!small&&pw>376)text('同屏轮流',l+76,ly,12,dim,400,'left');
  btn('less','',r-knob*2-50,ly-knob/2,knob,knob,config.h===1?'off':'',16,'minus','减少本机玩家');
  text(''+config.h,r-knob-25,ly,18,gold,700);
  btn('more','',r-knob,ly-knob/2,knob,knob,config.h===config.n?'off':'',16,'add','增加本机玩家');
  const bots=config.n-config.h;
  text(bots?'随机 AI  ×  '+bots:'全员同屏轮流',l,fy,label,white,600,'left');
  if(bots){
   for(let i=0;i<2;i++)btn('speed'+i,['常速','快速'][i],r-2*knob-50+(knob+28)*i,fy-knob/2,knob+22,knob,Number(config.fast)===i?'on':'',14)
  }else text('交接时遮牌',r,fy,13,dim,500,'right');
  if(saved){
   btn('continue','继续上局  ·  '+s.save.players.length+' 人局',l,start-extra,bw,bh,'gold',compact?17:19);
  }
  btn('network','好友联机',l,start,bw*.39,bh,'',compact?14:17);
  btn('start',saved?'重新发牌':'开始发牌',l+bw*.39+8,start,bw*.61-8,bh,saved?'':'gold',compact?16:19)
 }
 function table(){
  const n=g.players.length,turn=g.turn,seat=s.view,viewer=g.players[seat],mine=turn===seat&&!viewer.bot;
  const pp=g.players[turn],count=n-1;
  const stage=L.theater(W,H,s,now),shown=!s.gate;
  const foot=short?52:(small?68:64),band=short?29:39;
  const landscape=W/H>1.09;
  const cw=min(221,W*(small?.248:.16),H*(landscape?(short?.145:.173):.188));
  const spread=min(cw*.7,24),handH=cw*1.5+spread;
  const cy=stage.cy-H*(short?.009:.002);
  const big=min(H*(landscape?(short?.126:.139):.152),W*.219,174);
  const dx=big*.79;
  const landed=s.fx?.ev?.kind==='play'&&s.fx.progress>=(s.fx.ev.got.length?.395:.54);
  const display=landed?s.g:g;
  const field=hues[display.colour],lit=mine&&shown&&g.phase!=='end';
  const pulse=(sin(now*.0045)+1)/2;
  const depth=min(.32,g.bag.length*.00485);
  const leftDeck=landscape?mid-min(W*.22,big*2.52):mid-dx;
  const pileX=landscape?mid:mid+dx;
  spots.deck={x:leftDeck,y:cy-big*depth*.54,w:big,r:-.16};
  spots.top={x:pileX,y:cy,w:big,r:.143};
  const deck=spots.deck,top=spots.top;
  for(let j=0;j<count;j++){
   const v=stage.seats[j],pl=v.slot,u=display.players[pl],a=pl===display.turn;
   if(world&&shown&&!s.fx&&g.phase!=='end'){
    const ww=min(v.w*.61,W/(count+.1));
    hit('greet'+pl,v.x-ww*.5,v.y-v.w*.49,ww,v.w*.55,'与'+L.actors[v.model].name+'互动')
   }
   const x=v.x,sw=min(144,W/(count+.22)-4),tight=sw<77;
   const bh=tight?33:short?26:small?29:34;
   const bw=tight?sw:min(sw,Math.max(87,u.name.length*17+56));
   const y=v.edge+(tight?10:small?6:-4);
   const tally=u.hand.length,ac=tally===1?'#ff9571':gold;
   spots.seats[pl]={model:v.model,x:v.x+(v.grip-.5)*v.w,y:v.y+v.w*(v.cardY-.5),w:Math.max(24,v.w*.082),r:0};
   c.save();c.shadowColor=a?'#ffd573':'#151029ac';c.shadowBlur=a?9+pulse*9:5;
   rect(x-bw/2,y-bh/2,bw,bh,9,a?'#683b20f7':'#100e20dd',a?'#fff0b5':'#ffecbb8a',a?1.8:1);
   c.shadowColor='transparent';
   const name=s.online&&s.roster?.[pl]?.live===false?'托管':u.name;
   if(tight){
    text(name,x,y-8,11,white,700,'center',sans,bw-5);
    text(tally+' 张',x,y+8,11,ac,700)
   }else{
    const nx=x+bw*.5-bh*.5-1;
    rect(nx-bh*.37,y-bh*.37,bh*.74,bh*.74,5,ac);
    text(''+tally,nx,y,Math.min(bh*.54,17),'#392022',800,'center',sans,bh*.65);
    text(name,x-bh*.426,y,small?12:14,white,600,'center',sans,bw-bh-7)
   }
   if(a)star(x,y+bh*.5,6,'#ffea8e');
   c.restore();
  }
  c.save();
  // Draw the two piles on the felt. Only the central scene is in 3D;
  // the UI and menus stay on the screen plane at all resolutions.
  const hot=lit&&g.phase==='play'&&!L.legal(g).length;
  if(!world){
   const thick=Math.ceil(depth*big*.62);
   c.save();c.translate(deck.x,deck.y);c.scale(1,.773);c.rotate(deck.r);
   for(let i=thick;i>0;i-=1.25){
    rect(-big*.5,i-big*.75,big,big*1.5,big*.07,i%3<1.4?'#ceb58f':'#977854')
   }
   c.restore()
  }
  if(g.bag.length||g.pile.length>=2)card(-1,deck.x,deck.y,big,deck.r,{kind:'deck',pile:g.bag.length,hot,glow:hot?'#ffcc65':''});
  else rect(deck.x-big*.5,cy-big*.56,big,big*1.12,8,'#061a1680','#93ab94');
  for(let i=min(4,g.pile.length-1);i>0;i--){
   card(g.pile[g.pile.length-1-i],top.x+sin(i*7)*big*.033,cy+i*1.45,big,[-.13,-.139,.195,-.214,.26][i],{flat:true,kind:'pile'})
  }
  card(L.top(g),top.x,cy,big,top.r,{kind:'pile'});
  const size=clamp(big*.145,12,17),labelY=cy+big*.638+size*.75;
  const plaque=(x,str,col)=>{
   rect(x-big*.669,labelY-size*.876,big*1.338,size*1.76,15,'#171327ed',col+'73');
   text(str,x,labelY+.6,size,col,650,'center',sans,big*1.18)
  };
  if(!s.drag){
   plaque(deck.x,(hot?'摸一张':'牌堆')+' · '+g.bag.length,hot?gold:'#e6dfd1');
   plaque(top.x,L.suits[display.colour]+' · '+L.title(L.rank(L.top(display))),field);
  }
  if(hot)hit('deck',deck.x-big*.56,deck.y-big*.57,big*1.12,big*1.38,'摸一张牌');
  c.restore();
  const panelTop=H-foot-handH,footerY=H-foot/2;
  const latest=display.logs[0];

  const ly=landscape?cy:min(panelTop-band*.36,labelY+max(band*.93,(panelTop-labelY-band)*.45));
  const fs=clamp(W/27,12,16);
  const lw=min(landscape?W*.238:X-pad*2,latest.length*fs+40),lx=landscape?mid+W*.25:mid;
  if(!s.drag&&(!s.fx||landed)&&(!short||landscape||labelY+band*1.32<panelTop)){
   rect(lx-lw/2,ly-band*.392,lw,band*.78,band*.24,'#0f1327cf','#efdeb282');
   text(latest,lx,ly,fs,g.phase==='chase'?gold:white,500,'center',sans,lw-14);
  }
  const hand=L.sorted(viewer.hand),capacity=max(5,min(12,Math.floor((X-2*pad-50)/max(39,cw*.47))));
  const focus=s.focus!=null?hand.indexOf(s.focus):-1;
  const pages=max(1,Math.ceil(hand.length/capacity)),page=clamp(focus<0?s.page:Math.floor(focus/capacity),0,pages-1);
  Object.assign(spots,{capacity,pages,page});
  const row=hand.slice(page*capacity,(page+1)*capacity),edge=pages>1?44:0;
  const total=row.length,space=X-pad*2-edge*2-cw;
  const picked=lit&&row.includes(s.pick)&&L.legal(g).includes(s.pick)?row.indexOf(s.pick):-1;
  const expand=picked>=0&&picked<total-1;
  const gap=expand?min(cw*.99,max(space/max(1,total-1),space-33*(total-2))):0;
  const d=min(cw*.699,(space-gap)/max(1,total-1-Number(expand)));
  const width=d*(total-1-Number(expand))+gap;
  const hy=H-foot-cw*.777+(landscape&&!short&&W/H>1.35?H*.044:0);
  const allowed=lit?L.legal(g):[];
  const selected=allowed.includes(s.pick)?s.pick:null,handCards=[];
  spots.seats[seat]={x:mid,y:hy,w:cw,r:0};
  for(let j=0;j<total;j++){
   const i=row[j],f=total>1?j/(total-1)*2-1:0,x=mid-width/2+j*d+(expand&&j>picked?gap-d:0);
   const can=allowed.includes(i),id='c'+i,chosen=i===selected,floating=hover===id&&can;
   const y=hy+(f*f-.65)*min(cw*.143,21)-(chosen?min(spread*.69,19):floating?8:0);
   const rot=chosen?0:f*min(small?.127:.213,total*.041);spots.cards[i]={x,y,w:cw,r:rot};
   handCards.push({id,i,x,y,rot,can,chosen,floating})
  }
  function finger(a){
   const {i,x,y,can,chosen,rot}=a;
   if(s.drag?.id===i)return;
   if(s.fx?.ev?.id===i&&s.fx.ev.by===seat)return;
   if(s.fx?.type==='deal'&&s.fx.progress<.25+.74*(row.indexOf(i)*n+seat)/(6*n-1))return;
   if(can&&!world)rect(x-cw*.47,y-cw*.73,cw*.94,cw*1.45,9,null,gold,1);
   card(shown?i:-1,x,y,cw,rot,{kind:'hand',pick:chosen?1:0,hover:a.floating?1:0,hot:can,dim:lit&&!can,glow:chosen?'#ffdc83':can?'#fed78785':null,shine:chosen?(now%2100)/2100:1});
   if(chosen&&!world){rect(x-cw*.5-2,y-cw*.75-2,cw+4,cw*1.5+4,cw*.075,null,'#fff5b3',2);star(x,y-cw*.75-2,7)}
  }
  handCards.filter(a=>!a.chosen).forEach(finger);handCards.filter(a=>a.chosen).forEach(finger);
  if(s.drag&&world&&lit){
   const d=s.drag;
   card(d.id,d.x,d.y,d.w,d.r,{kind:'air',lift:.55,pitch:.31,yaw:d.r*.68,bend:.105,pick:1});
   rect(top.x-big*.64,top.y-big*.72,big*1.28,big*1.44,14,null,d.ready?'#fff4bc':'#ffe8a1bd',d.ready?3:1.4)
  }
  if(lit){
   for(let j=0;j<handCards.length;j++){
    const a=handCards[j],start=a.x-cw*.49,w=j===total-1?cw*.98:a.chosen?gap:d;
    const topEdge=a.y-cw*.74,areaH=min(cw*1.48,H-foot-topEdge);
    if(a.can)hit(a.id,start,topEdge,w,areaH,L.name(a.i)+(a.chosen?'，再次点击打出':'，选择'));
    else hit('why'+a.i,start,topEdge,w,areaH,L.name(a.i)+'，不可出')
   }
  }
  if(pages>1){
   const ay=hy-18;
   btn('prev','',left+4,ay-10,37,43,page===0?'off':'',14,'back','上一组手牌');
   btn('next','',left+X-41,ay-10,37,43,page===pages-1?'off':'',14,'next','下一组手牌');
   text((page+1)+'/'+pages,left+X-23,ay+49,12,gold);
  }
  const footerW=min(X-pad*2,1150),x=mid-footerW/2,R=x+footerW,buttonH=min(49,foot-10);
  const btnW=min(164,footerW*(small?.29:.25)),opt=g.phase!=='play',passW=small?62:86;
  const available=footerW-btnW-10-(lit&&opt?passW+8:0);
  const hint=!lit?pp.name+' 行动中':g.phase==='chase'?'追光 · 可再出一张':g.phase==='drawn'?'摸到可出的牌':hot?'没有能接的牌':selected!==null?L.name(selected):'轮到你出牌';
  text(s.drag?(s.drag.ready?'松手出牌':'拖到右侧明牌上'):hint,x,footerY-10,small?16:19,lit?gold:white,700,'left',fonts,available);
  const sub=viewer.name+' · '+viewer.hand.length+' 张　'+(lit&&!opt&&!hot?(selected!==null?'再点确认':world?'点选或拖牌':'点牌选择'):g.dir>0?'顺时针':'逆时针');
  text(sub,x,footerY+12,small?12:14,dim,450,'left',sans,available);
  if(lit&&opt)btn('pass',g.phase==='chase'?'收手':'保留',R-btnW-passW-8,footerY-buttonH/2,passW,buttonH,'',15);
  if(lit)btn(hot?'draw':'play',hot?'摸一张':selected!==null&&L.rank(selected)===13?'选择花色':'出牌',R-btnW,footerY-buttonH/2,btnW,buttonH,hot||selected!==null?'gold':'off',small?16:18);
  else btn(s.online?'room':'speed',s.online?'房间 '+s.code:'电脑 · '+(s.config.fast?'快速':'常速'),R-btnW,footerY-buttonH/2,btnW,buttonH,'',small?13:15)
 }
 // 直接投影 GPU 使用的关节矩阵，青色为衣料和挂件，珊瑚色为胸部随动关节。
 function skeleton(v,horizontal,ay){
  const j=L.actors[v.model].joints;
  const points=j.map(({x,y,z},i)=>{
   const a=L.rig.transform(v.matrix,i,x,y,z);
   return [v.x+(a[0]-512)*v.w/1536,v.y+(a[1]-768)*v.w/1536]
  });
  c.save();c.beginPath();c.rect(0,0,horizontal?W*.535:W,horizontal?H:ay-28);c.clip();
  c.fillStyle='#03132242';c.fillRect(0,0,W,H);
  const colour=i=>i===30||i===32?'#ff886c':(i>11&&i<=25)||i===31||i===33?'#6ef5ea':'#ffdf98';
  const width=clamp(v.w*.0025,1.5,3.5);
  for(let i=1;i<j.length;i++){
   const p=[points[j[i].parent],points[i]];
   poly(p,null,'#041622b8',width+2.5);poly(p,null,colour(i),width)
  }
  points.forEach(([x,y],i)=>dot(x,y,i>=30?width*2.7:width*1.73,colour(i),'#061d32',1.25));
  c.restore()
 }
 function gallery(){
  c.clearRect(0,0,W,H);
  const k=s.actor??3,v=L.portrait(W,H,s,t),actor=L.cast[k];
  const horizontal=W/H>=1.09,base=horizontal?W*.756:mid;
  const row=min(506,horizontal?W*.432:W-20),unit=row/7;
  const ay=horizontal?H*(world?.49:.60):H-(world?169:101);
  const end=horizontal?ay+min(90,max(unit*.49+28,H*.157)):H-38;
  if(world)world.begin(W,H,s,t);
  else{
   const m=L.viewRoom(W,H),img=images[m.index],pic=images[v.index],[u,b,w,h]=v.tile;
   c.drawImage(img,m.x*img.width,m.y*img.height,m.w*img.width,m.h*img.height,0,0,W,H);
   c.fillStyle=fade(v.x,H*.36,v.w*.7,'#19356366','#060e23f6');c.fillRect(0,0,W,H);
   for(const r of [.352,.363])dot(v.x,v.y-v.w*.103,v.w*r,null,'#efc7859c',1);
   c.drawImage(pic,u*pic.width,b*pic.height,w*pic.width,h*pic.height,v.x-v.w/3,v.y-v.w/2,v.w*2/3,v.w);
  }
  const titleY=horizontal?H*.203:30;
  if(horizontal){
   c.fillStyle=lin(W*.44,0,W*.79,0,'#06102400','#071125c9','#081227f5');
   c.fillRect(0,0,W,H);
   tag('流 光 牌 局',base,H*.085,min(133,row*.46),H<650?13:16);
  }else{
   c.fillStyle=lin(0,ay-unit*.45-75,0,ay,'#04132600','#061426c7','#071329ff');c.fillRect(0,0,W,H);
   c.fillStyle=lin(0,0,0,83,'#04112af5','#04112a99','#04112a00');c.fillRect(0,0,W,H)
  }
  if(world&&s.bones)skeleton(v,horizontal,ay);
  c.save();c.shadowColor='#031025';c.shadowBlur=9;
  btn('close','牌局大厅',small?8:26,small?10:20,100,40,'bare',15,'back','返回牌局大厅');
  const pinned=k===(s.favorite??3);
  btn('pinActor',pinned?'已选牌友':'设为牌友',horizontal?base-54:W-117,horizontal?H*.375-17:10,108,35,pinned?'on':'',14);
  const fs=horizontal?min(H*.079,70):23;
  text(actor.name.split('').join(' '),base,titleY,fs,lin(0,titleY-fs*.46,0,titleY+fs*.51,'#fffbeb','#ffecca','#e9b25d'),700,'center',fonts);
  if(horizontal)text(actor.detail,base,H*.288,H<650?14:17,'#ffe4b4',500,'center',fonts);
  else if(H>W*1.76&&!(world&&s.closeup))text(actor.detail,base,67,14,'#ffe4b4',500,'center',fonts);
  c.restore();
  for(let i=0;i<7;i++){
   const a=L.cast[i],x=base+(i-3)*unit,r=unit*.425,p=images[a.index],sel=i===k;
   const sw=320*p.width/1024;
   c.save();
   if(sel){c.shadowColor='#ffc668';c.shadowBlur=13}
   dot(x,ay,r+1,lin(x,ay-r,x,ay+r,sel?'#f5b961':'#577086',sel?'#6c472c':'#091731'),sel?'#ffe2a7':'#bcb9b4ad',sel?2:1);
   c.shadowColor='transparent';dot(x,ay,r-.5);c.clip();
   c.drawImage(p,a.face[0]*p.width-sw/2,a.face[1]*p.height-sw/2,sw,sw,x-r,ay-r,r*2,r*2);
   if(!sel&&hover!=='actor'+i)dot(x,ay,r,'#0c163535');
   c.restore();
   if(i===(s.favorite??3))star(x,ay+r+1,6,'#ffdf96');
   hit('actor'+i,x-unit*.492,ay-unit*.49,unit*.984,unit*.98,'查看'+a.name)
  }
  if(world){
   const h=horizontal?min(43,H*.069):35,fs=row<311?12:row<411?14:16;
   function line(y,items){
    const step=row/items.length;
    items.forEach(([id,label,tone,alt],i)=>{
     const on=id.startsWith('demo-')&&s.demo?.kind===id.slice(5)&&t-s.demo.start<L.durationFor(s.demo.kind);
     btn(id,label,base-row/2+step*i+3,y-h/2,step-6,h,on?'on':tone||'',fs,null,alt)
    })
   }
   const y=horizontal?H*.622:H-114,gap=horizontal?min(76,H*.106):42;
   line(y,[['demo-wink','眨眼'],['demo-glance','侧眸'],['demo-hush','浅笑'],['demo-smile','开怀']]);
   line(y+gap,[['demo-shock','惊讶'],['demo-play','演示出牌','gold'],['demo-spring','回弹演示']]);
   line(y+gap*2,[['closeup',s.closeup?'还原视角':'人物特写',s.closeup?'on':''],
    ['bones',s.bones?'隐藏骨架':'显示骨架',s.bones?'on':''],
    ['motion','动态 · '+['轻柔','自然','明显'][s.motion??1],'','切换随动强度并重播出牌']]);
   if(horizontal){
    const info=s.bones?(L.actors[v.model].chest?'金色 主骨  ·  青色 衣饰  ·  珊瑚色 胸部':'金色 主骨  ·  青色 衣饰'):
     (s.pixels?s.pixels+'   /   ':'')+'实时 3D  ·  切换动态可重播出牌';
    text(info,base,y+gap*2+min(H*.093,69),H<650?12:14,dim,500,'center',sans,row)
   }
  }else btn('cast3d',s.loading?'正在载入模型…':s.reason?'3D 暂不可用 · 重试':'开启 3D 动作',base-row/2,end-21,row,42,s.loading?'off':'gold',15);
 }
 function curtain(){
  zones.length=0;c.fillStyle='#01091bc9';c.fillRect(0,0,W,H)
 }
 function popup(){
  const id=s.popup;
  curtain();
  const quality=id==='quality',rules=id==='help',log=id==='log',choose=id==='colour',handoff=id==='gate',menu=id==='menu';
  const bodyH=quality?447:rules?613:log?552:choose?344:handoff?300:menu?305:251;
  const w=min(W-24,rules||log?542:418),h=min(H-24,bodyH);
  const x=(W-w)/2,y=(H-h)/2,z=x+w,Y=y+h;
  panel(x,y,w,h,20);
  const name={quality:'画质设置',help:'玩法说明',log:'出牌记录',gate:'交接手牌',colour:'选择下一花色',menu:'暂停牌局',replace:'重新发牌？',restart:'重新发牌？'}[id];
  tag(name,mid,y+39,min(w-152,name.length*22+28),20);
  if(!handoff)btn('close','',z-49,y+13,36,39,'bare',13,'close','关闭');
  if(quality){
   for(let i=0;i<2;i++){
    const q=i?'high':'low',active=!!world===!!i,yy=y+75+i*99;
    const caption=i?'高配  ·  实时 3D':'低配  ·  静态画面';
    const note=i?(s.mobile?'仅本次开启，按需加载模型和高清表情':'骨骼随动、高清表情，点牌友可互动'):'静态人物和牌桌，关闭表情及骨骼动画';
    rect(x+21,yy,w-42,87,13,active?'#594936':hover===q?'#284a3c':'#131c31e6',active?gold:'#809789',active?1.6:1);
    text(caption,x+39,yy+26,18,active?gold:white,700,'left',fonts);
    if(i&&s.loading)text('载入中…',z-39,yy+26,13,gold,600,'right');
    else if(active)text('当前',z-39,yy+26,13,gold,600,'right');
    text(note,x+39,yy+58,14,'#e0ece2',400,'left',sans,w-78);
    hit(q,x+21,yy,w-42,87,caption+'，'+note)
   }
   text('渲染分辨率',x+24,y+294,14,white,600,'left');
   text(s.pixels||'',z-24,y+294,14,gold,600,'right');
   const tab=(w-66)/5;
   ['auto','720','1080','1440','2160'].forEach((r,j)=>btn('res-'+r,['自动','720p','1080p','2K','4K'][j],x+21+j*(tab+6),y+316,tab,41,(s.resolution||'auto')===r?'on':'',w<380?12:14));
   text('2K 对应 1440p  ·  4K 对应 2160p',mid,y+379,13,dim);
   text(s.loading?'可继续打牌，选静态可取消切换':s.reason||(s.mobile?'每次进入先用静态画面，切换画质无需重新发牌':world?'按窗口比例适配，卡顿时可降低分辨率':'静态档也可选 4K，空闲时无需重绘'),mid,Y-35,14,dim,500,'center',sans,w-40);
  }else if(rules){
   const lines=[
    ['接牌','每人 6 张。同花色、同数字或同功能都能接。','先出完手牌的人获胜，剩 1 张时自动提醒。'],
    ['摸牌','无牌可接时摸 1 张，能出就可打出或保留。','摸到的牌不能接时自动换人。'],
    (g?g.simple:s.config.simple)?['基础玩法','每次打出一张，随后轮到下一位。','行动牌会改变顺序，流光牌能换色。']:['追光','用不同花色接上相同数字，可再出一张新花色','的数字牌，也可以收手。每手最多追光一次。'],
    ['行动牌','跳过下一位。逆转顺序，两人局自己再出。','加二让下家摸 2 张并跳过，不可叠加。'],
    ['换色','流光牌随时可接，打出后指定下一花色。','对方须接指定花色，也可以再用流光牌。'],
    ['操作','点牌两次或按「出牌」确认。高配可拖到明牌。','多人同屏时，请交接设备后再查看手牌。']
   ];
   const step=(h-131)/6,fs=min(w/24,step*.22,15);
   lines.forEach(([a,b,d],j)=>{
    const yy=y+72+step*j;
    if(j>0)poly([[x+22,yy-7],[z-22,yy-7]],null,'#ffeca91d');
    star(x+22,yy+6,4);text(a,x+34,yy+6,fs+1,gold,700,'left');
    text(b,x+20,yy+step*.42,fs,'#e5edf3',450,'left',sans,w-40);
    text(d,x+20,yy+step*.71,fs,'#d0deea',450,'left',sans,w-40)
   });
   btn('closeOk','知道了',x+23,Y-54,w-46,40,'gold',16)
  }else if(log){
   const steps=9,lines=g.logs.slice(s.history*steps,(s.history+1)*steps);
   lines.forEach((line,i)=>{
    const yy=y+83+i*(h-145)/steps;
    text('#'+(g.steps-s.history*steps-i),x+22,yy,12,gold,600,'left');
    text(line,x+66,yy,14,i?dim:white,i?450:600,'left',sans,w-85)
   });
   btn('recent','较新',x+18,Y-60,90,41,s.history===0?'off':'',14);
   btn('older','较早',z-108,Y-60,90,41,g.logs.length<=steps*(s.history+1)?'off':'',14);
   text('最近 32 手',mid,Y-39,13,dim)
  }else if(choose){
   text('选定后打出流光牌',mid,y+76,14,dim);
   for(let i=0;i<4;i++){
    const xx=x+20+(w-32)/2*(i%2),yy=y+110+Math.floor(i/2)*98,ww=(w-48)/2;
    const uid='hue'+i;
    rect(xx,yy,ww,86,12,lin(xx,yy,xx+ww,yy+86,hues[i]+'63','#132035'),hover===uid?white:hues[i],hover===uid?2:1);
    card(i*24+6,xx+ww*.26,yy+43,39,-.09);text(L.suits[i],xx+ww*.692,yy+43,20,white,700,'center',fonts);
    hit(uid,xx,yy,ww,86,'指定'+L.suits[i])
   }
  }else if(handoff){
   const person=g.players[g.turn].name;
   for(let j=-1;j<2;j++)card(-1,mid+j*35,y+110+abs(j)*5,52,j*.26);
   text('请把设备交给 '+person,mid,y+185,20,white,700,'center',fonts);
   text('其他玩家请暂时移开视线',mid,y+215,14,dim);
   btn('ready','查看我的手牌',x+28,Y-64,w-56,46,'gold',18)
  }else if(menu){
   text(s.warning?'本机存档不可用，退出将丢失进度':'进度已自动保存在本机',mid,y+81,14,dim);
   btn('closeOk','继续对局',x+29,y+111,w-58,48,'gold',18);
   btn('restart','重新发牌',x+29,y+173,w-58,46);
   btn('lobby','回牌局大厅',x+29,y+232,w-58,46)
  }else{
   text('当前牌局尚未结束。',mid,y+91,17,white);
   text('确认后将替换这局的本机存档。',mid,y+123,14,dim);
   btn('closeOk','取消',x+22,Y-78,(w-54)*.4,50);
   btn('confirm','确认发牌',x+32+(w-54)*.4,Y-78,(w-54)*.6,50,'gold',17)
  }
 }
 c.save();c.lineCap='round';c.lineJoin='round';
 const kit={world,c,W,H,mid,g,s,t,now,spots,zones,card,btn,rect,text,poly,ellipse,dot,star,lin,fade,tag,panel,curtain,fonts,sans,hues,gold,dim,white};
 if(s.popup==='cast'){
  gallery();c.restore();return {zones,spots}
 }
 backdrop();
 if(!g)lobby();else table();
 if(s.fx){
  zones.length=0;L.animate(kit,s.fx);
  if(s.g.phase!=='end')nav()
 }else if(g?.phase==='end')L.finish(kit);
 else nav();
 if(s.popup){spots.music=null;popup()}
 if(s.toast&&t<s.toast.end){
  const ww=min(W-24,40+s.toast.txt.length*15);rect(mid-ww*.5,H*.51-23,ww,46,16,'#031328fa','#dbb77e');
  text(s.toast.txt,mid,H*.51,14,white,550,'center',sans,ww-15)
 }
 c.restore();
 return {zones,spots}
}
L.render=render;
})(globalThis.LG);
