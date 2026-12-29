// 固定机位人物。每圈有独立前后截面，胸廓、手臂、掌指和披帛保留各自的深度。
// 与编辑器版 GLB 共用建模参数和骨架。绑定姿态下的点用画稿坐标记录，渲染时换算。
(function(L){
'use strict';
const {sin,cos,exp,sqrt,min,max,abs,hypot,PI}=Math;
const sat=x=>min(1,max(0,x)),blend=(x,a,b)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
const bell=(x,y)=>exp(-x*x-y*y);
function section(rows,y){
 let i=1;while(i<rows.length-1&&rows[i][0]<y)i++;
 const a=rows[i-1],b=rows[i],t=sat((y-a[0])/(b[0]-a[0]));
 return [1,2,3].map(k=>(a[k]||0)*(1-t)+(b[k]||0)*t)
}
// The largest four influences are renormalised. Accessory chains are children of the
// support at their attachment, so adding a secondary weight never detaches the root.
function skin(r,x,y,part,s){
 const w={},a=r.arm,b=r.other,F=!!r.chest,flank=s<0?15:20;
 function to(j,q){
  q=sat(q);if(q<=.0001)return;
  for(const key in w)w[key]*=1-q;
  w[j]=(w[j]||0)+q
 }
 w[0]=1;
 to(1,1-blend(y,r.waist[1]-10,r.hip[1]-16));
 to(2,1-blend(y,r.waist[1]-150,r.waist[1]+30));
 const neck=r.neck[1],chin=r.face[1]+116;
 to(3,1-blend(y,neck-14,neck+78));
 to(4,1-blend(y,chin-42,neck+17));
 if(part==='fore'||part==='arm'||part==='free'){
  const play=part!=='free',o=play?a:b,j=play?5:8;
  const fore=part==='fore';
  to(j,fore?1:blend(y,o[0][1]-75,o[0][1]+90));
  if(fore){
   to(6,1);to(7,1-blend(y,o[2][1]-49,o[2][1]+37));
   to(11,1-blend(y,o[3][1]+16,o[2][1]-3))
  }else{
   to(j+1,play?blend(y,o[1][1]-123,o[1][1]+22):blend(y,o[1][1]-75,o[1][1]+68));
   if(!play)to(10,blend(y,o[2][1]-55,o[2][1]+56))
  }
  if(!fore)to(flank+3,(F?.09:.19)*bell((x-o[0][0])/147,(y-o[0][1]-110)/124))
 }else if(part==='cloth'){
  const h=blend(y,neck-161,neck+69);
  const m=F?blend(y,404,850):blend(y,346,573);
  to(12,h);to(13,blend(y,475,813));
  to(flank+3,m);to(flank+4,m*blend(y,679,1030));
  if(y>935){
   to(flank,blend(y,935,1124));
   to(flank+1,blend(y,1096,1272));to(flank+2,blend(y,1240,1495))
  }
 }else{
  if(y<neck+15){
   const [lx,ly]=r.lip;
   for(let i=0;i<2;i++){
    const [ex,ey]=r.eyes[i],d=i?1:-1;
    to(26+i,bell((x-lx-d*29)/21,(y-ly+2)/17)*.94);
    to(28+i,bell((x-ex)/32,(y-ey+16)/16))
   }
  }
  if(F&&y>433&&y<r.band+25){
   const [a,b]=r.chest,mid=(a[0]+b[0])/2;
   const u=sat((x-a[0])/(b[0]-a[0]));
   const cy=a[1]*(1-u)+b[1]*u,fit=r.support;
   const f=blend(x,mid-42,mid+42);
   // 锁骨和下围是固定边。软缎的重叠褶子比有衬的胸衣更贴近下摆。
   const sel=fit?blend(y,cy-186,cy-43)*(1-blend(y,cy+42,r.band+19)):
     blend(y,456,579)*(1-blend(y,r.band-55,r.band+17));
   const q=sel*(1-blend(a[0]-x,a[2]*.57,a[2]*1.21))*(1-blend(x-b[0],b[2]*.58,b[2]*1.2));
   const cloth=fit?blend(y,cy-58,cy+72)*(.48+.49*fit.drape):blend(y,cy-39,r.band-30)*.78;
   for(const k in w)w[k]*=1-q;
   w[30]=q*(1-f)*(1-cloth);w[31]=q*(1-f)*cloth;
   w[32]=q*f*(1-cloth);w[33]=q*f*cloth
  }
  const lateral=abs(x-r.hip[0]);
  let drape=blend(y,r.hip[1]-108,1480)*(.23+.77*blend(lateral,95,265));
  // 短裙及短裤以下为贴身袜面，避免纹样跟随裙摆飘动。
  if(r.support)drape*=.32*(1-blend(y,1230,1350));
  const skirt=(x<r.hip[0]?15:20);
  to(skirt,drape);to(skirt+1,drape*blend(y,r.hip[1],1340));to(skirt+2,drape*blend(y,1250,1540));
  to(25,bell((x-r.pin[0])/43,(y-r.pin[1]-52)/(F?37:108))*.77)
 }
 if(y<r.ear[1]+145&&y>r.ear[1]-10)to(14,blend(y,r.ear[1]-8,r.ear[1]+53)*bell((x-r.ear[0])/17,(y-r.ear[1]-48)/50));
 const pairs=Object.entries(w).sort((a,b)=>b[1]-a[1]).slice(0,4);
 const sum=pairs.reduce((s,q)=>s+q[1],0);
 while(pairs.length<4)pairs.push([0,0]);
 return [...pairs.map(q=>+q[0]),...pairs.map(q=>q[1]/sum)]
}
function bodyDepth(r,x,y,z){
 const [hx,hy]=r.face;
 if(y<r.neck[1]+30){
  const [nx,ny]=r.nose;
  z+=28*bell((x-nx)/16,(y-ny+6)/24)+14*bell((x-nx)/10,(y-ny+24)/36);
  z+=12*bell((x-r.lip[0])/33,(y-r.lip[1])/13);
  for(const [a,b] of r.eyes)z+=10*bell((x-a)/46,(y-b-30)/21)-8*bell((x-a)/33,(y-b)/12);
  z+=14*bell((x-hx)/42,(y-hy-93)/24)
 }
 if(r.chest){
  let crown=0;
  for(const [cx,cy,w,h] of r.chest){
   const radius=((x-cx)/w)**2+((y-cy)/h)**2;
   const lobe=r.support?124*max(0,1-radius*.66)**1.23+116:121*max(0,1-radius*.77)**.69+107;
   crown=max(crown,lobe)
  }
  const v=r.support?blend(y,r.neck[1],r.chest[0][1]-60)*(1-blend(y,r.chest[0][1]+44,r.band+14)):
   blend(y,433,567)*(1-blend(y,724,r.band+14));
  z+=v*max(0,crown-z)*blend(crown,107,130)
 }
 // The two leg volumes diverge beneath the wrap. Long vertical folds sit on the silk.
 const low=blend(y,r.hip[1]-40,r.hip[1]+201);
 z+=low*(21*bell((abs(x-r.hip[0])-111)/87,(y-1420)/244)+7*sin(.029*x+.009*y));
 return z
}
// 相邻截面共用相同的前缘和蒙皮权重，窄小的衣缝也随关节连续变形。
function front(r,x,y){
 const [l,h,d]=section(r.core,y),s=x<(l+h)*.5?-1:1;
 const w=new Float64Array(r.joints.length);
 const cloth=skin(r,x,y,'cloth',s);
 for(let i=0;i<4;i++)w[cloth[i]]+=cloth[i+4];
 const fold=sin(x*.028+sin(.009*y)+y*.005);
 let z=-79+22*fold+7*cos(.061*x-.01*y);
 function union(part,weight,depth){
  if(weight<.001)return;
  const a=skin(r,x,y,part,s);
  for(let i=0;i<w.length;i++)w[i]*=1-weight;
  for(let i=0;i<4;i++)w[a[i]]+=weight*a[i+4];
  z=z*(1-weight)+depth*weight
 }
 const coreWeight=blend(min(x-l,h-x),-72,17);
 const radius=(a,b)=>sqrt(max(0,1-((2*x-a-b)/max(1,b-a))**2*.945));
 union('body',coreWeight,bodyDepth(r,x,y,d*radius(l,h)));
 const play=s===(r.arm[4][0]>512?1:-1);
 function limb(rows,part,center,amount){
  let [left,right]=section(rows,y);
  const fore=part==='fore',free=part==='free';
  const first=rows[0][0],last=rows[rows.length-1][0];
  if(y<first-68||y>last+76)return;
  if(fore&&y<first+24)[left,right]=section(rows,first+24);
  if(fore&&r.support&&y>last-50)[left,right]=section(rows,last-50);
  if(free&&y>last-118)[left,right]=section(rows,last-118);
  const edge=min(x-left,right-x);
  const rise=blend(y,first-(fore?70:32),first+(fore?0:85));
  const fall=1-blend(y,last-(free?56:37),last+(free?32:44));
  // 持牌手和牌角以外是透明边距，也应随同一前臂运动。
  // 若在透明边界退回披帛权重，投牌时会从指尖或袖口拉出细长三角形。
  const armEdge=s===1?x-left:right-x;
  const area=fore&&r.support?blend(armEdge,-50,-19):blend(edge,fore?-54:free?-58:-37,fore?3:free?-2:16);
  const rad=min(max(0,right-left)*.49,r.chest?68:99);
  const reach=fore?1-.84*(1-blend(y,r.arm[3][1],r.arm[2][1])):1;
  if(fore&&r.support){
   // 保持腕骨至肘关节连续截面，卡片上沿和手背不经过透明区的折叠。
   const fade=1-blend(y,last-4,last+60);
   const depth=226-124*blend(y,r.arm[2][1]-12,r.arm[1][1]+18);
   const width=max(1,right-left),d=(2*x-left-right)/width;
   const bulge=blend(y,r.arm[3][1]-30,r.arm[2][1]+42)*28*exp(-1.15*d*d);
   union(part,amount*area*rise*fade,depth+bulge)
  }else union(part,amount*area*rise*fall,center+rad*reach*radius(left,right))
 }
 if(play){
  limb(r.high,'arm',14+blend(y,r.arm[0][1],r.arm[1][1])*79,1-.80*coreWeight);
  limb(r.low,'fore',222-125*blend(y,r.arm[2][1]-20,r.arm[1][1]),1-.72*coreWeight)
 }else limb(r.free,'free',13+blend(y,r.other[0][1],r.other[2][1])*91,1-.88*coreWeight);
 const order=Array.from(w.keys()).sort((a,b)=>w[b]-w[a]).slice(0,4),sum=order.reduce((v,j)=>v+w[j],0);
 return [z,...order,...order.map(j=>w[j]/sum)]
}
function build(id){
 const r=L.actors[id],right=r.arm[4][0]>512;
 const data=[],indices=[],groups=[];
 const N=202,F=!!r.chest,segments=[];
 // Partition the silhouette by component, retaining the fabric visible between arm and trunk.
 for(let j=0;j<=N;j++){
  const y=j*1536/N,[l,h,rad]=section(r.core,y),bands=[{part:'body',s:0,l,h,rad,zc:0}];
  for(const s of [-1,1]){
   const raising=right===(s===1),outer=s===1?1024:0;
   let a=s===1?h:l;
   function add(p,b,rad,z){
    b=s===1?max(a,b):min(a,b);
    bands.push({l:min(a,b),h:max(a,b),part:p,s,rad,zc:z});a=b
   }
   function arm(rows,kind,depth){
    const [left,right]=section(rows,y);
    const near=s>0?left:right,far=s>0?right:left;
    add('cloth',near,0,-80);
    add(kind,far,min((right-left)*.49,F?68:99),depth)
   }
   if(raising){
    arm(r.high,'arm',14+blend(y,r.arm[0][1],r.arm[1][1])*79);
    arm(r.low,'fore',222-125*blend(y,r.arm[2][1]-20,r.arm[1][1]))
   }else arm(r.free,'free',13+blend(y,r.other[0][1],r.other[2][1])*91);
   add('cloth',outer,0,-83)
  }
  segments.push(bands)
 }
 const order=segments[0].map((_,k)=>k);
 const rank={cloth:0,arm:1,free:2,body:3,fore:4};
 order.sort((i,j)=>rank[segments[0][i].part]-rank[segments[0][j].part]);
 for(const k of order){
  const rows=segments.map(b=>b[k]),{part,s}=rows[0];
  const first=max(0,rows.findIndex(v=>v.h-v.l>.5)-1);
  const last=min(N,rows.findLastIndex(v=>v.h-v.l>.5)+1);
  if(last<=first)continue;
  const base=data.length/13,begin=indices.length;
  const main=part==='body',fabric=part==='cloth';
  const steps=main?52:fabric?14:18,back=main?18:10,M=steps+back;
  for(let j=first;j<=last;j++){
   const y=j*1536/N,{l,h,rad,zc}=rows[j],w=h-l;
   for(let i=0;i<M;i++){
    const reverse=i>steps;
    const u=reverse?.5+.5*cos((i-steps)/back*PI):i/steps;
    const curve=sqrt(max(0,4*u*(1-u)));
    const x=l+w*u;
    const [surface,...binding]=front(r,x,y);
    const z=reverse?min(surface-4,zc-(fabric?29:rad)*curve):surface;
    data.push(x,y,z,x/1024,y/1536,...binding);
    if(j===last)continue;
    const a=base+(j-first)*M+i,b=base+(j-first)*M+(i+1)%M;
    indices.push(a,a+M,b,b,a+M,b+M)
   }
  }
  for(let i=1;i<M-1;i++){
   const end=base+(last-first)*M;
   indices.push(base,base+i,base+i+1,end,end+i+1,end+i)
  }
  groups.push({part,side:s,start:begin,length:indices.length-begin})
 }
 if(data.length/13>65535)throw Error('Character too large');
 return {data:new Float32Array(data),indices:new Uint16Array(indices),groups}
}
L.tailor=build;
})(globalThis.LG);
