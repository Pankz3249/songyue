// 松月棋社 · 动效。全部以 1200 单位的棋盘坐标绘制，不触碰游戏随机数或回合。
(()=>{
'use strict';
const $=id=>document.getElementById(id);
const wood=$('wood'),board=$('board'),layer=$('inkLayer'),notice=$('spellNotice'),flash=$('fx');
if(!layer?.getContext)return;
let c,job=0,animation=null;
const tau=Math.PI*2,pi=Math.PI,{sin,cos,sqrt,abs,min,max,hypot,atan2}=Math;
const sat=x=>min(1,max(0,x)),norm=(t,a,b)=>sat((t-a)/(b-a)),out=t=>1-(1-t)**3,
 smooth=t=>t*t*(3-2*t),mix=(x,y,t)=>x+(y-x)*t;
const rnd=i=>{const n=sin(354.71*i+19.83)*8652.118;return n-Math.floor(n)};
const gold='#ffd57a',cream='#fff7cd',coral='#ff6942',jade='#67ffdd',cyan='#63dfff',purple='#d4a3ff',rose='#ff9cbb',ink='#071e2b';
const serif='"STKaiti","KaiTi","Kaiti SC","Songti SC","Noto Serif CJK SC","SimSun",serif';
const dark='#0a1726';
function local(x,y,a,f,z=1){
 c.save();c.translate(x,y);if(a)c.rotate(a);if(z!==1)c.scale(z,z);f();c.restore()
}
function alpha(a,f){if(a<=.001)return;c.save();c.globalAlpha*=sat(a);f();c.restore()}
function color(fill,stroke,w=1){
 if(fill){c.fillStyle=fill;c.fill()}
 if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
}
function shape(x,y,points,fill,stroke,w){
 c.beginPath();c.moveTo(x,y);
 for(const q of points)if(q.length===2)c.lineTo(...q);else if(q.length===4)c.quadraticCurveTo(...q);else c.bezierCurveTo(...q);
 if(fill)c.closePath();color(fill,stroke,w)
}
function line(x,y,X,Y,col,w=3){c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);color(null,col,w)}
function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function arc(x,y,r,col,w=3,a=0,b=tau){
 c.beginPath();c.arc(x,y,max(0,r),a,b);color(null,col,w);
}
function dot(x,y,r,col){
 c.beginPath();c.arc(x,y,max(0,r),0,tau);color(col)
}
function oval(x,y,r,s,col,w=0,a=0){
 c.beginPath();c.ellipse(x,y,max(.1,r),max(.1,s),a,0,tau);color(w?null:col,w?col:null,w)
}
function stops(g,cols){cols.forEach((col,i)=>g.addColorStop(i/(cols.length-1),col));return g}
function grad(x,y,u,v,...cols){return stops(c.createLinearGradient(x,y,u,v),cols)}
function halo(x,y,r,col,a=1){
 if(r<=1||a<=0)return;
 const g=c.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,col);g.addColorStop(.42,col+'75');g.addColorStop(1,col+'00');
 const old=c.globalAlpha;c.globalAlpha*=sat(a);box(x-r,y-r,2*r,2*r,g);c.globalAlpha=old
}
function ray(x,y,X,Y,col,w=6){
 line(x,y,X,Y,col+'32',w*5);line(x,y,X,Y,col+'90',w*2);line(x,y,X,Y,cream,w*.66)
}
function star(x,y,r,col=cream,a=0){
 if(r<=0)return;
 local(x,y,a,()=>shape(0,-r,[[r*.09,-r*.1,r*.75,0],[r*.09,r*.1,0,r],[-r*.09,r*.1,-r*.75,0],[-r*.09,-r*.1,0,-r]],col))
}
function glyph(str,x,y,size,col,stroke=dark,w=6){
 c.font='900 '+size+'px '+serif;c.textAlign='center';c.textBaseline='middle';
 if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.strokeText(str,x,y)}
 c.fillStyle=col;c.fillText(str,x,y)
}
function sparks(x,y,t,r,col=gold,n=22,gravity=55,seed=1){
 if(t<0||t>=1)return;
 for(let j=0;j<n;j++){
  const k=j+seed*139,a=tau*(j+rnd(k)*.9)/n,u=t*(1+.6*rnd(k+26));if(u>=1)continue;
  const speed=r*(.34+.66*rnd(k+45)),d=speed*(1-(1-u)**2),d0=d-speed*(.075+rnd(k)*.11)*(1-u);
  const x1=x+cos(a)*d,y1=y+sin(a)*d+gravity*u*u,shine=j%4===0?cream:col;
  alpha(1-u*u,()=>{
   line(x+cos(a)*d0,y+sin(a)*d0+gravity*u*u*.84,x1,y1,shine,2+rnd(k+12)*5);
   if(j%5===0)star(x1,y1,(1-u)*18,cream,a+u)
  })
 }
}
function pulse(x,y,t,r,col,w=7){
 if(t<0||t>=1)return;
 const d=(.18+out(t)*.82)*r;
 alpha((1-t)**1.25,()=>{arc(x,y,d,col,w*2);arc(x,y,d+6,cream,3);arc(x,y,d*.82,col,2);halo(x,y,d*.96,col,.4)})
}
function seal(x,y,r,t,col,text,spin=1){
 local(x,y,t*spin,()=>{
  arc(0,0,r,col,4);arc(0,0,r*.74,col,2);
  for(let j=0;j<8;j++){
   c.rotate(pi/4);
   arc(0,0,r*.93,cream,4,.06,.62);
   shape(r*.76,0,[[r*.95,-7],[r*1.07,0],[r*.95,7]],col);
   for(let k=1;k<4;k++)line(r*.8,k*6,r*.87,k*6,col,2);
  }
 });
 if(text)glyph(text,x,y+1,r*1.04,cream,'#502311',6)
}
function frame(x,y,w,h,col,opacity=1){
 alpha(opacity,()=>{
  c.strokeStyle=col;c.lineWidth=2;c.strokeRect(x-w/2,y-h/2,w,h);
  for(let dx of [-1,1])for(let dy of [-1,1]){
   let X=x+dx*w/2,Y=y+dy*h/2,l=min(30,w*.28,h*.28);
   shape(X-l*dx,Y,[[X,Y],[X,Y-l*dy]],null,col,7);
   star(X,Y,11)
  }
 })
}
function chip(x,y,r,p,protection){
 if(p===3){
  local(x,y,pi/4,()=>{
   box(-r*.7,-r*.7,r*1.4,r*1.4,'#19313c');box(-r*.6,-r*.6,r*1.2,r*1.2,'#3c5961');
   line(-r*.3,0,r*.3,0,'#c2e3de',4);line(0,-r*.3,0,r*.3,'#c2e3de',4)
  });return
 }
 const black=p===1,g=c.createRadialGradient(x-r*.35,y-r*.45,1,x,y,r);
 dot(x+3,y+5,r,'#2f100e66');
 dot(x,y,r,stops(g,black?['#747780','#282932','#070810']:['#ffffff','#f9f4e9','#bfab92']));
 if(protection){
  const ring=radius=>{arc(x,y,radius,'#115259',6);arc(x,y,radius,'#78fce7',3)};
  ring(r+2);
  if(protection===2&&r>7)ring(r-7)
 }
}
function link(A,B,t,col=gold,bend=0,width=5){
 if(!A||!B)return;
 let [x,y]=A,[X,Y]=B,dx=X-x,dy=Y-y,d=hypot(dx,dy)||1;
 const point=u=>[x+dx*u-bend*sin(pi*u)*dy/d,y+dy*u+bend*sin(pi*u)*dx/d];
 let end=smooth(norm(t,.04,.62)),start=smooth(norm(t,.49,1)),a=point(start);
 for(let j=1;j<=14;j++){
  const b=point(mix(start,end,j/14));ray(...a,...b,col,width);a=b
 }
 halo(...a,50,col,.9);star(...a,24,cream,t*4)
}
function focus(x,y,t,col=gold,r=140){
 alpha(sin(pi*t),()=>{
  for(let i=0;i<4;i++){
   let a=t*1.9+i*pi/2;
   arc(x,y,r*(1.2-.6*out(t)),col,6,a,a+1.12);
   star(x+cos(a)*r*(1.2-.6*out(t)),y+sin(a)*r*(1.2-.6*out(t)),12,cream)
  }
 });
 pulse(x,y,t,r*1.25,col);sparks(x,y,t,r,col,14)
}
function mask(t,a=.55){box(0,0,1200,1200,'rgba(5,15,29,'+sat(a*t)+')')}
function oldPieces(e,until=1){
 if(!e.old)return;
 for(const k of e.effects){
  const v=e.old.b[k];
  if(v&&v!==e.pieces[k])alpha(until,()=>chip(...e.center(k),e.space*.435,v,e.old.shield?.[k]))
 }
}
function rock(x,y,r,a,hot){
 local(x,y,a,()=>{
  const pts=Array.from({length:11},(_,j)=>{const z=j*tau/11,h=r*(.8+rnd(j)*.26);return [cos(z)*h,sin(z)*h]});
  shape(...pts[0],pts.slice(1),grad(-r,-r,r,r,'#fbaa3e','#843623','#231a29','#53231e'),hot?'#ffb335':'#602322',r*.09);
  for(let j=0;j<11;j++){
   const v=pts[j],u=pts[(j+1)%11];
   shape(...v,[u,[r*.15,-r*.15]],['#130e2666','#ff803922','#ffb66055','#270b15af'][j%4]);
   if(hot&&j%2===0)shape(...v,[[v[0]*.58,v[1]*.5],[v[0]*.52+r*.1,v[1]*.48-r*.15],[0,0]],null,'#ffb64a',r*.035)
  }
 },1)
}
// 落点和爆破范围分开计算，边线上的九宫格会按盘内格数裁切。
function bounds(e){
 const k=e.points[0],s=e.space,a=k%e.n,b=Math.floor(k/e.n);
 const [l,u]=e.center(max(0,b-1)*e.n+max(0,a-1)),[r,d]=e.center(min(e.n-1,b+1)*e.n+min(e.n-1,a+1));
 return [(l+r)/2,(u+d)/2,r-l+s,d-u+s]
}
function meteor(e,t){
 const [x,y]=e.A,[X,Y,w,h]=bounds(e),hit=.405;
 mask(1,.41);
 if(t<hit){
  oldPieces(e);let u=t/hit;
  box(X-w/2,Y-h/2,w,h,'#ff3a1236');frame(X,Y,w,h,'#ffcc60');seal(x,y,84+75*(1-u),u*2.6,'#ffd092');
  const a=atan2(y<350?-800:840,x<610?-560:560),d=1120*(1-u**1.65);
  local(x-cos(a)*d,y-sin(a)*d,a,()=>{
   halo(-90,0,310,'#ff400f');halo(0,0,158,'#ffca43');
   for(let j=0;j<19;j++){
    const l=200+rnd(j)*405,v=(j-9)*8+sin(u*30+j)*9;
    shape(18,v*.7,[[-130,v*1.5,-l,v+sin(j+u*8)*50],[-220,v*.2,18,-v*.13]],grad(-l,0,0,0,'#f6300000','#ff4708ba',j%2?'#ffba22':'#fff9b1'));
    const p=(u*1.4+rnd(j))%1;
    line(-p*l,v*1.6,-p*l-40,v*1.64,j%3?gold:coral,3)
   }
   halo(3,0,111,'#ffef8d');rock(0,0,68+12*u,u*3,true);
   arc(0,0,75,cream,6,-1.1,1.18);star(71,27,27)
  });return
 }
 const u=norm(t,hit,1),z=out(u);
 oldPieces(e,1-norm(u,0,.13));
 halo(x,y,470*(.4+z),'#ff3709',1-u);halo(x,y,320*(.4+z),'#ffce54',1-u);
 alpha(1-u,()=>{
  box(X-w/2,Y-h/2,w,h,'#ff812b88');frame(X,Y,w,h,'#fff692');
  for(let j=0;j<13;j++){
   const a=j*2.4,r=(95+rnd(j)*145)*z;
   local(x,y,a,()=>{
    const f=[[r*.32,3],[r*.45,-14],[r*.54,-9],[r*.7,-26],[r,1]];
    shape(0,0,f,null,'#63212c',8);shape(0,0,f,null,'#ffc24a',3)
   })
  }
 });
 for(let j=0;j<23;j++){
  const a=j*2.4,r=(95+205*rnd(j+3))*z;
  halo(x+r*cos(a),y+r*sin(a)-u*75,(1-u)*86+24,j%2?'#ff5711':'#ffb629',1-u);
  if(j%2)rock(x+cos(a)*r*1.13,y+sin(a)*r-145*sin(u*pi)+140*u*u,(6+14*rnd(j))*(1-u),u*8+j,false)
 }
 pulse(x,y,u,371,'#ff9b28',17);sparks(x,y,u,510,'#ffb739',49,160);
 halo(x,y,251,cream,1-norm(u,.07,.35));
 for(const k of e.pieces.keys())if(e.shield[k]&&e.pieces[k]){
  const [a,b]=e.center(k);
  if(abs(X-a)<w/2&&abs(Y-b)<h/2){chip(a,b,e.space*.43,e.pieces[k],e.shield[k]);seal(a,b,49,t*2,jade);star(a+25,b-29,17)}
 }
}
function sweep(e,t){
 const [x,y]=e.A,[X,Y,w,h]=e.climb?bounds(e):[x,y,e.space,e.space],f=x>760?-1:1;
 const u=smooth(norm(t,.08,.81)),tx=x+f*mix(-249,248,u),ty=y+36-97*(u-.52)**2;
 mask(1,.27);frame(X,Y,w,h,jade,.65);
 for(const k of e.effects)if(e.old?.b[k]===3){
  const [a,b]=e.center(k),q=sat((f*(tx-a)+35)/215);
  if(q<1)alpha(1-q,()=>local(a+f*q*241,b-91*sin(q*pi),q*5,()=>chip(0,0,32,3),1-q*.75));
  sparks(a,b,q,141,cream,11,40,k)
 }
 for(let j=0;j<12;j++){
  const a=ty+(j-6)*12;
  shape(tx,a,[[tx-f*150,a+30,tx-f*365*u,a-52]],null,grad(tx,a,tx-f*350,a,'#ffffef',j%2?'#6effe180':'#fff1a544','#ffffff00'),j%3?3:10)
 }
 halo(tx,ty,153,'#7dfadf',.76);
 // 铜箍竹柄、红绳和逐根弯曲的扫帚毛。
 local(tx,ty+(y<370?15:0),f*(.46+.61*u),()=>{
  if(y<370)c.scale(1,-1);
  box(-12,-366,24,275,grad(-12,0,12,0,'#60230e','#ffda84','#b96825','#55180d'));
  for(let j=0;j<4;j++){box(-14,-351+64*j,28,8,'#65311d');box(-13,-351+64*j,26,3,'#e9c06e')}
  shape(-27,-138,[[-51,-37,-114,36],[0,79,109,39],[54,-35,27,-138]],'#a7551c','#5c311c',5);
  for(let j=-24;j<=24;j++){
   const v=j/24;
   shape(v*21,-115,[[v*39,-41,v*104-f*15,58-v*v*19+8*rnd(j)]],null,['#ffc969','#db8635','#f7a646','#ffdf82','#884218'][(j+25)%5],4.3)
  }
  for(let j=0;j<4;j++){let w=30+j*2;box(-w,-139+j*11,w*2,12,grad(-w,0,w,0,'#7d2212','#ff7451','#c4160a','#6c130e'));box(-w,-139+j*11,w*2,2,gold)}
  shape(-58,-52,[[0,-37,58,-52]],null,'#673a20',9);shape(-58,-54,[[0,-39,58,-54]],null,gold,3)
 });
 for(let j=0;j<12;j++)if(u>rnd(j))star(x+f*(rnd(j)-.5)*341,y+rnd(j+19)*223-111,13+8*sin(t*14+j))
}
function drop(x,y,r,a,col=cyan){
 local(x,y,a,()=>{
  shape(0,-1.8*r,[[r*.5,-r*.65,r*1.6,r*.8,0,r],[-r*1.6,r*.8,-.5*r,-.65*r,0,-1.8*r]],grad(-r,0,r,r,'#e1ffff',col,'#137cbb'),cream,1.8);
  oval(-.32*r,.1*r,.13*r,.37*r,'#ffffff')
 })
}
function koi(x,y,a,t,red){
 const q=sin(t*18)*20,white='#fff4cf',pigment=red?'#ff5933':'#13738b';
 local(x,y,a,()=>{
  shape(-40,0,[[-71,q,-114,q-31],[-104,q-2,-124,q+32],[-67,q+8,-40,0]],'#f2ffffac',white,2);
  for(const side of [-1,1]){
   shape(15,side*12,[[2,side*53,-29,side*46],[-19,side*16,-6,side*11]],'#fffbe6b8',cream,2)
  }
  shape(55,0,[[53,-35,3,-36,-50,q*.5],[-60,q,-75,q,-80,q],[-57,q+1,-49,q+12,-7,25],[31,37,57,16,55,0]],white,'#fffeed',2);
  oval(24,-3,17,21,pigment);oval(-13,12,14,10,pigment);oval(-41,3+q*.43,10,6,pigment);
  for(const side of [-1,1])dot(42,side*14,3.6,ink)
 })
}
function water(t){
 const u=norm(t,.22,1),q=out(u),h=norm(t,0,.22);
 box(0,0,1200,1200,grad(0,0,0,1200,'#021635c9','#02465de3','#061d39dd'));
 halo(600,610,590,'#198ab8',.63);
 for(let i=0;i<11;i++){
  const y=200+i*91;
  shape(0,y,[[420,y+40*sin(t*9+i),800,y-53,1200,y+14]],null,'#65cce629',3)
 }
 if(t<.22){
  dot(600,600,9,cream);oval(600,600,96-40*h,34-20*h,'#ebffffa0',3);
  drop(600,100+470*h*h,35,0);star(588,72+470*h*h,25);return
 }
 for(let i=0;i<7;i++){
  const s=norm(u,i*.087,1.13+i*.06);if(!s)continue;
  const r=out(s)*845;
  alpha((1-s)**1.4,()=>{
   oval(600,612,r,r*.65,'#022437',27);
   oval(600,600,r,r*.65,i%2?cyan:'#45d7c7',19);
   oval(600,593,r,r*.65,'#e0ffff',4);
   oval(600,600,r*.91,r*.592,'#caffff',3);
   for(let j=0;j<6;j++){const a=u*1.4+j*pi/3+i;star(600+r*cos(a),599+.65*r*sin(a),12+9*cos(j+i+u*5))}
  })
 }
 if(u<.78){
  for(let j=0;j<36;j++){
   const r=(68+249*rnd(j))*q,a=j*2.4;
   const z=sat(u*(1.32+.52*rnd(j+16)));if(z===1)continue;
   const x=600+cos(a)*r,y=600+.58*sin(a)*r-sin(z*pi)*(42+215*rnd(j+68));
   if(j%4===0)shape(600,605,[[mix(600,x,.73),y-41,x,y]],null,'#9fffffac',5);
   drop(x,y,4+10*rnd(j+43),a*.45+u*4)
  }
 }
 halo(600,600,209,'#bcffff',1-u);
 for(const s of [-1,1]){
  const a=2.7*u+(s===1?pi:0),r=175+176*q;
  alpha(norm(u,0,.19),()=>{
   for(let j=0;j<16;j++){
    const b=a-.021*j;
    oval(600+r*cos(b),600+r*.67*sin(b),26-j,10-j*.5,'#bffbff2b',2,b)
   }
   koi(600+r*cos(a),600+r*.67*sin(a),atan2(.67*cos(a),-sin(a)),t+s,s===1)
  })
 }
 alpha(norm(u,.23,.44),()=>{
  for(let j=0;j<12;j++){
   local(600,580,j*tau/12+t*.45,()=>shape(0,0,[[-46,-50,0,-135*q],[46,-50,0,0]],'#76fbfa26','#d6fffbc9',3))
  }
  glyph('静',600,584,116,cream,'#035877',6)
 })
}
function goldCoins(x,y,t,n=7,col=gold){
 for(let i=0;i<n;i++){
  const u=norm(t,i*.045,.74+i*.045),X=x+(rnd(i)-.5)*340*sin(pi*u*.68),Y=y-230*u+64*u*u-80*sin(pi*u);
  if(u===0||u===1)continue;
  alpha(sin(pi*u)**.5,()=>local(X,Y,i*.5,()=>{
   c.scale(.14+.86*abs(cos(6*u+i)),1);
   dot(0,0,34,'#91440f');dot(0,-3,33,col);arc(0,-3,26,'#b65d16',3);box(-9,-12,18,18,'#99440a');star(20,-25,14)
  }))
 }
}
function ward(x,y,t,col,text,r=100){
 const u=out(norm(t,0,.42));
 alpha(u,()=>{
  const h=r*(1+.12*sin(t*6));
  halo(x,y,h*2,col,.57);
  dot(x,y,h,grad(x,y-h,x,y+h,col+'99','#12263950','#072d4466',col+'db'));
  seal(x,y,h,t*1.5,col,text);
  star(x+h*cos(t*4),y+h*sin(t*4),23);
  if(t<.7)sparks(x,y,t/.7,r*1.7,col,18,64)
 })
}
function scroll(x,y,t,word,col){
 const h=96,w=63*out(norm(t,.08,.42)),v=smooth(norm(t,.11,.6));
 local(x,y-72*v,-.25+.44*v,()=>{
  box(-w,-h,2*w,h*2,grad(-w,0,w,0,'#73452b','#ffdf9d','#fffad5','#efbd75'));
  for(const k of [-h,h]){box(-w-15,k-5,2*w+30,12,'#692e18');box(-w-12,k-4,2*w+24,4,gold)}
  if(w>10)frame(0,0,w*1.7,h*1.75,'#b77c42');
  if(v>.4)glyph(word,0,-2,73,'#9a2419',null);
  star(w,-h,22,col)
 })
}
function whirlwind(x,y,r,t,col,sign=1){
 const h=out(t);
 for(let j=0;j<6;j++){
  const a=j*pi/3+t*sign*6,d=r*(.25+.65*h+j*.029);
  arc(x,y,d,j%2?col:cream,4+j%3,a,a+.7);
  arc(x,y,d-9,col+'76',8,a+.2,a+1);
  local(x+d*cos(a),y+d*sin(a),a+pi/2,()=>shape(0,0,[[-27,13],[-24,-13]],col))
 }
}
function die(x,y,t){
 let u=out(norm(t,0,.62)),q=u*2*pi,h=abs(sin(t*3*pi))*(1-u)*124;
 local(x,y-h,(u-1)*5-.24,()=>{
  const w=74;
  for(let i=10;i>=0;i-=2){
   c.beginPath();
   if(c.roundRect)c.roundRect(-w,-w+i,w*2,w*2,23);else c.rect(-w,-w+i,w*2,w*2);
   color(i?'#b27850':grad(0,-w,0,w,'#ffffe9','#f8d096'),'#78431e',2)
  }
  for(let a of [-1,1])for(let b of [-1,1])dot(a*36,b*36,14,'#c93623');
  if(u<1)dot(0,0,14,'#473334');star(58,-63,19,cream,q)
 },.45+.55*u)
}
function feather(x,y,a,z,col){
 local(x,y,a,()=>{
  shape(0,0,[[36,-6,82,-65,147,-23],[113,-17,108,-3],[91,-7],[95,1],[65,0],[69,8],[25,20,0,0]],grad(0,0,147,0,col+'78',col,cream),cream,2);
  shape(0,0,[[74,-24,90,-12,140,-23]],null,'#28576188',3)
 },z)
}
function wings(x,y,t,col){
 const h=smooth(norm(t,0,.48));
 for(const s of [-1,1])for(let j=0;j<5;j++){
  local(x,y,0,()=>{c.scale(s,1);feather(0,0,-1.1*h+.23*j+.2*sin(7*t),h*(1.67-j*.17),col)})
 }
}
function bloom(x,y,t,col,r=102){
 const q=out(norm(t,0,.55));
 halo(x,y,r*1.8,col,.7);
 for(let i=0;i<12;i++)local(x,y,i*pi/6+t*.6,()=>{
  const d=r*q*(i%2?.78:1.13);
  shape(0,0,[[-d*.52,-d*.41,0,-d],[d*.52,-d*.41,0,0]],grad(0,0,0,-d,'#2954544a',col+'cb',cream),cream,2)
 });
 dot(x,y,22,cream);star(x,y,42)
}
function reverse(e,t){
 const [x,y]=e.A;
 mask(1,.26);whirlwind(x,y,301,t,cyan,-1);
 for(let j=0;j<60;j++){
  const a=j*pi/30-t*.7;
  line(x+(j%5?207:184)*cos(a),y+(j%5?207:184)*sin(a),x+219*cos(a),y+219*sin(a),j%5?cyan:cream,4)
 }
 for(let i=0;i<2;i++){
  const a=-t*(i?12:3)-1.4,d=i?173:108;ray(x,y,x+cos(a)*d,y+sin(a)*d,cyan)
 }
 for(const [j,k] of e.effects.entries()){
  const [u,v]=e.center(k),q=out(norm(t,.06*j,.64+.06*j));
  const X=mix(u,x,q)+sin(q*pi)*90,Y=mix(v,y,q)-sin(q*pi)*116;
  line(X,Y,mix(u,x,q*.94),mix(v,y,q*.94),cyan,6);
  if(q<1)chip(X,Y,(1-q*.81)*34,e.old?.b[k]||1,q<.4&&e.old?.shield?.[k]);
  pulse(u,v,t,94,cyan)
 }
 star(x,y,47)
}
function rotate(e,t){
 const f=smooth(norm(t,.04,.88));
 mask(1,.55);
 local(600,600,f*pi/2,()=>{
  const s=.56+.35*abs(f-.5)*2;
  c.scale(s,s);box(-590,-590,1180,1180,'#102739f5');frame(0,0,1180,1180,gold);
  for(let i=0;i<e.n;i++){
   const p=e.center(i)[0]-600;
   line(p,-533,p,533,'#c5d8cf61',2);line(-533,p,533,p,'#c5d8cf61',2)
  }
  e.old?.b.forEach((v,k)=>{if(v){const [x,y]=e.center(k);chip(x-600,y-600,31,v,e.old.shield?.[k])}})
 });
 whirlwind(600,600,506,t,gold);
}
function mountain(t,won){
 mask(1,.54);
 for(let i=0;i<3;i++){
  const q=out(norm(t,.07*i,.5+i*.04)),x=600+(i-1)*185,y=865;
  const h=(i===1?478:316)*q;
  shape(x-245,y,[[x-122,y-h*.53],[x-88,y-h*.52],[x,y-h],[x+182,y-h*.14],[x+229,y]],grad(0,y-h,0,y,'#ffbf6c','#612e29','#192234'),gold,5);
  shape(x,y-h,[[x-45,y-h*.47],[x+14,y-h*.62],[x+134,y]],'#ffc76063');
  shape(x,y-h,[[x-63,y-h*.68],[x-12,y-h*.74],[x-9,y-h*.61],[x+23,y-h*.74],[x+67,y-h*.67]],cream)
 }
 if(t>.35){const col=won?gold:coral;ward(600,625,norm(t,.31,.97),col,won?'破':'憾',114);sparks(600,612,norm(t,.37,1),400,col,36)}
}
function slash(x,y,t,a,col=gold,len=214){
 const u=out(norm(t,0,.38)),w=1-smooth(norm(t,.4,1));
 local(x,y,a,()=>{
  shape(-len*w,20,[[0,-30*u,len*u,-10],[0,28*u,-len*w,20]],col+'ce',cream,3);
  ray(-len*w,18,len*u,-10,col,5);star(len*u,-10,27,cream)
 });
 sparks(x,y,norm(t,.16,1),len*.86,col,12)
}
function shatter(e,k,t){
 const [x,y]=e.center(k);
 if(t<.27)chip(x,y,33,e.old?.b[k]||2);
 const u=norm(t,.17,1),r=out(u);
 whirlwind(x,y,131,t,gold);
 for(let j=0;j<17;j++){
  const a=2.39*j,r0=(42+rnd(j)*181)*r;
  rock(x+r0*cos(a),y+r0*sin(a)+u*u*114,5+rnd(j)*11,j+t*5,false)
 }
 sparks(x,y,u,241,gold,26,162)
}
function chain(A,B,t,col){
 const a=atan2(B[1]-A[1],B[0]-A[0]);
 local(...A,a,()=>{
  const d=hypot(A[0]-B[0],A[1]-B[1]),n=max(3,Math.round(d/32));
  for(let i=0;i<n;i++)if(i/n<out(t))oval((i+.5)*d/n,0,d/n*.74,i%2?6:13,col,5);
  star(d*out(t),0,19)
 })
}
function double(A,B,t,col,style=0){
 focus(...A,t,col,90);link(A,B,t,col,style*77,6);
 if(t>.22)focus(...B,norm(t,.22,1),col,115)
}
function flight(e,t,swap=false){
 const {A,B,p}=e;
 for(const rev of swap?[0,1]:[0]){
  let a=rev?B:A,b=rev?A:B,col=rev?coral:cyan;
  const f=smooth(norm(t,0,.71)),x=mix(a[0],b[0],f),y=mix(a[1],b[1],f)+(rev?1:-1)*112*sin(pi*f);
  link(a,b,t,col,-94);
  halo(x,y,90,col,.84);chip(x,y,35,e.old?.b[e.keys[rev]]||p,e.old?.shield?.[e.keys[rev]]);pulse(...b,norm(t,.42,1),109,col)
 }
}
function ban(x,y,t,col){
 // 三道封条依次落印。
 const w=out(norm(t,0,.35));
 for(let j=-1;j<=1;j++)local(x,y+j*36,.16+j*.26,()=>{
  box(-143*w,-17,286*w,34,'#891e1af2');box(-143*w,-12,286*w,3,col);box(-143*w,10,286*w,2,col);
  for(const k of [-1,1])star(k*111*w,0,14,gold)
 });
 if(t>.19)ward(x,y,norm(t,.19,1),col,'封',84)
}
function mirror(A,B,t,col){
 const x=(A[0]+B[0])/2,y=(A[1]+B[1])/2;
 for(const a of [A,B]){link([x,y],a,t,col);pulse(...a,norm(t,.34,1),138,col)}
 local(x,y,atan2(B[1]-A[1],B[0]-A[0]),()=>{
  oval(0,0,35,144,grad(-36,0,36,0,'#82ffedcc','#f0ffffcc','#183663aa'));oval(0,0,36,146,cream,5);
  line(0,-213,0,213,col,5)
 })
}
function fiveEffect(e,t){
 const {A,B,i,keys,center:xy}=e,[x,y]=A,[X,Y]=B;
 if(i!==6&&i!==26&&i!==8&&i!==12)mask(1,.25);
 switch(i){
  case 0:shatter(e,keys[0],t);break;
  case 1:focus(x,y,t,coral);seal(x,y,76,t*4,gold,e.mark!=null?'令':'反');break;
  case 2:
   for(let j=0;j<2;j++){
    const a=j?A:B,u=out(t);
    const v=mix((x+X)/2,a[0],u),w=mix((y+Y)/2,a[1],u);
    halo(v,w,135,purple,.99);chip(v,w,34,e.p)
   }
   double(A,B,t,purple,-1);link(B,A,t,jade,-68);break;
  case 3:flight(e,t,!!e.old?.b[e.points[1]]);break;
  case 4:focus(x,y,t,gold);chain(A,B,t,coral);frame(X,Y,110,110,coral);ward(X,Y,norm(t,.2,1),coral,'止',76);break;
  case 5:flight(e,t,true);break;
  case 6:meteor(e,t);break;
  case 7:ban(x,y,t,coral);break;
  case 8:rotate(e,t);break;
  case 9:goldCoins(x,y,t,12);ward(x,y,t,gold,'借',96);break;
  case 10:ward(x,y,t,gold,'免',117);wings(x,y,t,gold);break;
  case 11:
   die(x,y,t);if(keys.length>1){link(A,B,t,coral,98);pulse(X,Y,norm(t,.28,1),139,gold)}break;
  case 12:sweep(e,t);break;
  case 13:goldCoins(x,y,t);scroll(x,y,t,'财',gold);break;
  case 14:scroll(x-41,y,t,'学',jade);scroll(x+67,y,norm(t,.15,1),'仿',cyan);break;
  case 15:whirlwind(x,y,155,t,purple,-1);scroll(x,y,t,'再',purple);break;
  case 16:shatter(e,keys[0],t);if(t>.15)double(A,B,norm(t,.15,1),cyan,1);break;
  case 17:focus(x,y,t,gold);chain(A,B,t,coral);frame(X,Y,96,96,gold);break;
  case 18:{
   const r=169*out(norm(t,0,.51));
   dot(x,y,r,grad(x-r,y-r,x+r,y+r,'#ffe798b8','#2cafa538','#16364078','#ffbe53cf'));
   arc(x,y,r,cream,5);arc(x,y,r*.95,gold,4,-2.7,-1.8);
   oval(x,y+5,r,r*.34,gold,4,t*2.4);
   for(let k=0;k<225;k++)if(e.shield[k]&&e.pieces[k]===e.p){
    const [a,b]=xy(k);if(abs(a-x)<100&&abs(b-y)<100)star(a,b-33,18+sin(15*t)*8)
   }
   break
  }
  case 19:goldCoins(x,y,t,5);if(keys.length>1){link(B,A,t,gold,-145);whirlwind(X,Y,95,t,coral,-1)}break;
  case 20:mirror(A,B,t,cyan);break;
  case 21:slash(x,y,t,-.64);ward(x,y,t,coral,'反',83);break;
  case 22:bloom(x,y,t,rose,159);wings(x,y,t,rose);break;
  case 23:flight(e,t);chain(A,B,t,gold);frame(x,y,110,110,coral);break;
  case 24:double(A,B,t,gold,1);wings(x,y,t,gold);wings(X,Y,t,gold);break;
  case 26:
   if(t<.2){halo(x,y,145,jade,.75);oval(x,y,40+t*310,40+t*310,cyan,5)}
   else water((t-.2)/.8);
   break;
  case 27:mountain(t,e.winner===e.p);break;
  case 29:reverse(e,t);break;
 }
}
function goEffect(e,t){
 const {A,B,i,keys,center:xy,space:s}=e,[x,y]=A,[X,Y]=B;
 mask(1,.29);
 switch(i){
  case 0:goldCoins(x,y,t,11);focus(x,y,t,gold,157);break;
  case 1:
   double(A,B,t,gold);
   for(const [a,b] of [A,B]){
    const corner=[a>600?1128:72,b>600?1128:72];
    link(corner,[a,b],t,gold,44);star(...corner,48)
   }break;
  case 2:{
   const a=atan2(Y-y,X-x);
   local(x,y,a,()=>{
    for(let j=0;j<25;j++){
     const q=out(t)-.023*j;if(q<0)continue;
     const u=(q*2-1)*s,v=sin(7*q+t*6)*42,r=18-j*.49;
     dot(u,v,r+2,'#105048');dot(u,v,r,j%3?jade:'#faf3c6');
     if(j===0){dot(u+7,v-5,4,dark);dot(u+7,v+5,4,dark)}
    }
   });pulse(X,Y,norm(t,.48,1),131,jade);break
  }
  case 3:flight(e,t);break;
  case 4:case 23:{
   const col=i===23?coral:gold;
   for(const k of e.blocked){let P=xy(k);link(A,P,t,col);frame(...P,.82*s,.82*s,col)}
   if(i===23)ban(x,y,t,col);else seal(x,y,s*.66,t,col);break
  }
  case 5:{
   const enemy=e.pieces.findIndex((p,k)=>p===3-e.p&&hypot(xy(k)[0]-x,xy(k)[1]-y)<=s+1);
   const a=enemy<0?[600,600]:xy(enemy);
   for(let j=-1;j<2;j++)link(a,A,t,purple,j*92);
   whirlwind(x,y,97,t,purple,-1);break
  }
  case 6:bloom(x,y,t,jade);link(A,B,t,jade,-70);focus(X,Y,t,jade);break;
  case 7:ban(x,y,t,rose);break;
  case 8:
   for(let j=0;j<5;j++){const a=t*1.4+j*tau/5;link([x+260*cos(a),y+260*sin(a)],A,t,cyan,74)}
   star(x,y,82*sin(pi*t),cream,t);break;
  case 9:goldCoins(x,y,t,10);frame(x,y,1.7*s,.94*s,gold);break;
  case 10:chain(A,B,t,jade);for(const P of [A,B])seal(...P,62,t,jade);break;
  case 11:{double(A,B,t,cyan);const u=out(t);ray(X,0,X,Y*u,cyan,12);star(X,Y*u,44);break}
  case 12:scroll(x,y,t,'借',purple);whirlwind(x,y,141,t,purple);break;
  case 13:goldCoins(x,y,t,5);seal(x,y,123,t,gold,'金');break;
  case 14:whirlwind(x,y,177,t,coral,-1);ward(x,y,t,coral,'伏',83);break;
  case 15:slash(x,y,t,-.72,coral);if(t>.12)slash(X,Y,norm(t,.12,1),.72,cyan);break;
  case 16:for(let j=0;j<3;j++)slash(x,y,t,tau*j/3,coral,139);link(A,B,t,gold);break;
  case 17:double(A,B,t,coral,1);for(const P of [A,B]){sparks(...P,t,272,gold,36,-71);halo(...P,144,'#ff5913',.9);star(...P,68,cream,t*2)}break;
  case 18:double(A,B,t,cyan,-1);wings(X,Y,t,cyan);break;
  case 19:
   for(let j=0;j<4;j++){
    const a=j*pi/2;link([x+s*cos(a),y+s*sin(a)],A,t,jade,41)
   }
   if(keys.length>1)focus(X,Y,t,jade);break;
  case 20:mirror(A,B,t,jade);break;
  case 21:link(A,B,t,gold,-40);slash(X,Y,norm(t,.25,1),atan2(Y-y,X-x),coral);break;
  case 22:
   keys.forEach((k,j)=>{
    let u=norm(t,j*.17,1);if(!u)return;
    bloom(...xy(k),u,j===0?rose:jade,j===0?135:89);if(j)link(xy(keys[j-1]),xy(k),u,jade,-74)
   });break;
  case 24:keys.forEach((k,j)=>{
   const P=xy(k),u=norm(t,j*.15,1);
   if(j)link(xy(keys[j-1]),P,u,gold);
   if(u)frame(...P,s*.89,s*.89,gold,out(u));pulse(...P,u,110,gold)
  });break;
 }
}
function captures(e,t){
 const a=e.removed,n=a.length;if(!n)return;
 const [X,Y]=e.last.length?e.center(e.last[e.last.length-1]):e.A;
 const tx=max(156,min(X,1044)),ty=Y>690?Y-156:Y+152;
 if(e.i<0)mask(1,.23);
 for(let j=0;j<n;j++){
  const [x,y]=e.center(a[j]),u=norm(t,.2*rnd(j),.8+.17*rnd(j)),v=smooth(u);
  if(t>.95||u>=1)continue;
  const px=mix(x,tx,v)+sin(u*pi)*55*cos(j*5),py=mix(y,ty,v)-111*sin(u*pi);
  if(j<16){
   alpha(1-u,()=>line(x,y,px,py,j%2?cyan:cream,6));
   star(px-14,py+14,24*(1-u),cream,u);
   pulse(x,y,u,81,jade)
  }
  chip(px,py,e.space*.416*(1-v*.97),3-e.p)
 }
 const q=norm(t,.24,.59);
 if(q>0)alpha(q,()=>local(tx,ty,0,()=>{
  halo(0,0,175,jade,.72);oval(0,0,102,52,'#04222ee6');oval(0,0,104,54,cream,3);
  glyph('提 '+n+' 子',0,2,51,cream,'#1e382a',5)
 },.63+.37*out(q)+sin(q*pi)*.16));
}
// 终局先描出棋路，再落印。胜负从当前设备视角判断，同屏只标明获胜方。
function firework(x,y,u,r,col,seed){
 if(u<=0||u>=1)return;
 const v=1-(1-u)**2.8;
 halo(x,y,r*.87,col,(1-u)*.56);
 alpha(1-u**2,()=>{
  for(let j=0;j<33;j++){
   const a=tau*j/33+.19*seed,l=r*(j%2?.78:1)*(.85+.22*rnd(j+seed));
   const X=x+cos(a)*l*v,Y=y+sin(a)*l*v+u*u*r*.39;
   const d=l*max(0,v-.2*(1-u));
   line(x+cos(a)*d,y+sin(a)*d+u*u*r*.33,X,Y,j%3?col:cream,3);
   if(j%4===0)star(X,Y,9+3*sin(j+u*12),cream,a);else dot(X,Y,4,col)
  }
 })
}
function crest(x,y,r,t,col,good){
 local(x,y,0,()=>{
  const bright=good?'#ffe18b':col;
  for(let j=0;j<24;j++)local(0,0,j*pi/12,()=>{
   shape(0,-r-2,[[-16,-r-17],[0,-r-(j%3===0?57:33)],[16,-r-17]],'#092335',bright,3);
   if(j%3===0)star(0,-r-26,14)
  });
  dot(0,0,r+11,'#341e1b');
  dot(0,0,r+8,grad(0,-r,0,r,'#fff6c1',bright,'#b67735',bright));
  dot(0,0,r-5,grad(0,-r,0,r,good?'#412526':'#132c3d','#081928',good?'#59210b':'#264755'));
  arc(0,0,r-13,bright,3);
  local(0,0,t*.4,()=>{
   for(let j=0;j<72;j++){
    c.rotate(pi/36);line(0,-r+19,0,-r+(j%3?26:35),bright,j%3?2:4)
   }
  });
  for(let j=0;j<10;j++){
   const q=j*.617,a=.15*t*2+j;
   arc(0,0,r-37+(j%4)*4,good?'#b4572b57':'#53cce930',5+j%3,q+a,.95+q+a)
  }
 })
}
function endScene(e,t){
 const won=e.verdict==='win',draw=e.verdict==='draw',col=won?gold:draw?jade:'#9dceff';
 const u=smooth(norm(t,.16,.45)),q=norm(t,.235,.56),light=sin(pi*t);
 const [x,y]=[600,557];
 mask(smooth(norm(t,0,.17)),.37+u*.45);
 if(e.line.length){
  const f=out(norm(t,0,.42)),pts=e.line.map(e.center);
  alpha(1-.7*u,()=>{
   for(let j=0;j<5;j++){
    if(f*5<j)break;
    let [a,b]=pts[j];
    if(j<4)ray(a,b,mix(a,pts[j+1][0],sat(f*5-j)),mix(b,pts[j+1][1],sat(f*5-j)),col,11);
    halo(a,b,94,col,.8);chip(a,b,33,e.winner);arc(a,b,39,col,6);
    pulse(a,b,norm(t,.042*j,.36+.04*j),127,col,9);
    star(a+27,b-27,25,cream,t*3)
   }
  })
 }else if(e.go&&e.removed.length){
  for(const k of e.removed.slice(0,14))link(e.center(k),[600,600],norm(t,0,.47),col,58);
  pulse(...e.A,norm(t,0,.46),318,col,11)
 }else pulse(x,y,norm(t,0,.5),386,col,11);
 if(!q)return;
 alpha(u,()=>{
  halo(x,y,629,won?'#ff982b':'#3b7ab1',.58);
  local(x,y,.26*t,()=>{
   for(let j=0;j<56;j++){
    c.rotate(tau/56);
    const r=out(q)*(290+592*rnd(j));
    shape(0,0,[[-4-rnd(j)*14,r],[22,r]],grad(0,0,0,r,col+'6e',col+'32',col+'00'))
   }
  });
  if(won){
   firework(205,259,norm(t,.24,.82),216,'#ffaf4d',3);
   firework(1010,211,norm(t,.39,.96),242,'#61ffe1',7);
   firework(937,857,norm(t,.56,1.09),215,'#ffa24b',17);
   firework(225,826,norm(t,.64,1.08),210,'#ff9f8c',36)
  }
  for(const side of [-1,1]){
   local(x,y,0,()=>{
    c.scale(side,1);
    for(let i=0;i<12;i++){
     const v=out(norm(t,.23+.01*i,.63+.012*i));
     const a=-1.05+.142*i+.42*(1-v);
     feather(135,25+i*3,a,v*(2.88-i*.104),i%2?col:won?'#ffa439':'#6bc7e7')
    }
    for(let j=0;j<4;j++){
     const h=2.4+j*.68,dx=185+295*out(q),dy=183+21*j;
     shape(56,133,[[230,163,260,dy+80,dx,dy],[dx-81,dy+63,dx-88,dy+65,dx+14,dy+75]],null,j%2?col:cream,h)
    }
   })
  }
 });
 const z=.46+.54*out(q)+.1*sin(q*pi);
 local(x,y,0,()=>{
  crest(0,0,209,t,col,won);
  const word=draw?'和':won?'胜':'负';
  const label=won?grad(0,-145,0,135,'#fffeda','#ffea90','#ffc04a','#ef8d28','#ffe7a5'):grad(0,-140,0,150,'#ffffff',col,'#b7e7fc');
  local(0,0,-.12,()=>{
   glyph(word,0,16,286,'#662f1a','#100e16',13);glyph(word,0,4,286,label,won?'#9e4921':'#2d6274',4)
  });
  local(152,-137,.14,()=>{
   box(-21,-41,42,82,'#bb3226');frame(0,0,40,80,'#ffd797');const chars=e.climb?'登塔':e.go?'提子':'连珠';
   glyph(chars[0],0,-18,30,cream,null);glyph(chars[1],0,17,30,cream,null)
  });
  for(const a of [t*2.9,pi+t*2.9])star(cos(a)*215,sin(a)*215,33+8*sin(26*t),cream,a)
 },z);
 if(t<.76)sparks(x,y,norm(t,.235,.76),545,col,57,130);
 const b=norm(t,.39,.6);
 if(b){
  const who=e.winner===1?'黑方':'白方';
  const msg=draw?'平 分 秋 色':e.finale?(e.climb?'登 顶 成 功':'五 关 尽 破'):e.conceded?'本 局 告 终':
   e.go?who+' · '+(e.counted?'数子胜出':'提 '+e.caps[e.winner]+' 子'):who+' · '+(e.i===27&&e.winner===e.p?'力拔山兮':'五子连珠');
  alpha(b,()=>local(600,873+43*(1-out(b)),0,()=>{
   const w=307*out(b);
   shape(-w-30,0,[[-w,-51],[w,-51],[w+30,0],[w,51],[-w,51]],grad(0,-50,0,50,'#2c3e40','#081929','#0b202c'),col,4);
   for(const s of [-1,1]){star(s*(w+16),0,22,col);line(s*w,-39,s*(w-95),-39,col);line(s*w,39,s*(w-95),39,col)}
   glyph(msg,0,2,58,cream,ink,5);
   if(e.go&&!e.conceded){
    const score='黑 '+e.caps[1]+'    ∶    '+e.caps[2]+' 白'+(e.excess?'    超提 +'+e.excess:'');
    glyph(score,0,106,39,col,ink,5)
   }
  }))
 }
 for(let j=0;j<(won?67:27);j++){
  const a=rnd(j+17),px=a*1196+35*sin(5*t+j),py=(rnd(j+151)*1320+t*(450+360*rnd(j)))%1320-60;
  if(abs(px-x)<255&&py>285&&py<1005)continue;
  alpha(.4+light*.6,()=>local(px,py,j+7*t,()=>{
   if(j%6===0)star(0,0,8+9*rnd(j),cream);
   else box(-5,-10,5+7*abs(sin(j+t*13)),10+15*a,j%3?col:won?'#ff7c37':cream)
  }))
 }
}
function paint(e,ms){
 c.setTransform(layer.width/1200,0,0,layer.width/1200,0,0);
 c.clearRect(0,0,1200,1200);c.lineCap='round';c.lineJoin='round';
 if(e.skillMS&&ms<e.skillMS){
  const t=sat(ms/e.skillMS);
  const replacePieces=!e.go&&[6,12].includes(e.i);
  alpha((replacePieces?1:norm(t,0,.065))*(1-smooth(norm(t,.76,1))),()=>{
   if(e.i>=0){if(e.go)goEffect(e,t);else fiveEffect(e,t)}
   if(e.go)captures(e,t);
   if(Number.isInteger(e.changed))ward(...e.center(e.changed),t,coral,'反',96)
  })
 }
 if(e.verdict&&ms>=e.delay){
  const u=sat((ms-e.delay)/e.finalMS);
  if(u>.19&&!e.stamped){e.stamped=true;wood.classList.add('finishing')}
  alpha(1-smooth(norm(u,.924,1)),()=>endScene(e,u))
 }
}
function stop(release=false){
 if(job)cancelAnimationFrame(job);job=0;
 if(animation?.verdict&&animation.stamped)notice.hidden=true;
 animation=null;layer.hidden=true;wood.classList.remove('finishing');
 if(release){layer.width=layer.height=1;c=null;notice.classList.remove('low');flash.classList.remove('low')}
}
function draw(time){
 job=0;const e=animation;
 if(!e||document.hidden||window.songyueBoss?.hidden||!window.inkEnabled()){stop();return}
 if(e.start==null)e.start=time;
 const ms=time-e.start;
 if(ms>=e.total){stop();return}
 try{
  if(ms-e.prev>=e.interval){
   e.prev=ms;paint(e,ms);
  }
  job=requestAnimationFrame(draw)
 }catch(err){stop(true);console.warn('特效已暂停',err)}
}
function play(e){
 stop();
 if(!window.inkEnabled()||document.hidden)return 0;
 try{
  // 按真实画布位置对齐，设备旋转时由游戏层取消动画。
  const w=board.clientWidth||board.getBoundingClientRect().width;
  if(!w)return 0;
  const mobile=w<=540;
  const size=min(mobile?836:1140,Math.ceil(w*min(2,window.devicePixelRatio||1)));
  if(size!==layer.width||!c){layer.width=layer.height=size;c=layer.getContext('2d')}
  if(!c)return 0;
  Object.assign(layer.style,{left:(board.offsetLeft||0)+'px',top:(board.offsetTop||0)+'px',width:w+'px',height:(board.clientHeight||w)+'px'});
  e.keys=[...new Set([...e.points,...e.last])];
  if(!e.go&&[8,9,26,27,29].includes(e.i))e.keys=[];
  e.A=e.keys.length?e.center(e.keys[0]):[600,600];
  e.B=e.keys.length>1?e.center(e.keys[1]):e.A;
  if(e.i>=0)notice.classList.toggle('low',e.A[1]<(!e.go&&[6,26].includes(e.i)?651:466));
  flash.classList.toggle('low',e.A[1]<466);
  e.skillMS=e.i<0?(e.removed.length||Number.isInteger(e.changed)?870:0):
    !e.go&&e.i===6?1160:!e.go&&e.i===26?1310:!e.go&&[8,12,27,29].includes(e.i)?1100:970;
  e.delay=e.skillMS*(e.verdict ? .78 : 1);
  e.finalMS=e.verdict?(e.verdict==='win'?1990:e.verdict==='draw'?1310:1460):0;
  e.total=e.delay+e.finalMS;
  e.interval=mobile?29:15;e.prev=-100;e.start=null;animation=e;
  c.clearRect(0,0,1200,1200);
  layer.hidden=false;
  job=requestAnimationFrame(draw);
  return e.total
 }catch(err){stop(true);console.warn('特效已暂停',err);return 0}
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop(true)});
window.addEventListener('pagehide',()=>stop(true));
window.inkFX={play,stop};
})();
