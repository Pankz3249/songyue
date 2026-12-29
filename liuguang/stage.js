// 流光牌局 · 透视相机、弯曲纸板、层叠牌堆及灯光。所有尺寸以牌宽为单位。
(function(L){
'use strict';
const {PI,abs,sin,cos,min,max}=Math;
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 a;
layout(location=1) in float surface;
uniform vec4 camera; // 视口宽高、焦距、主点纵坐标
uniform vec4 pose;   // 屏幕中心、牌宽、相机方向偏移
uniform vec4 angles; // 翻转、俯仰、桌面转角、挠度
uniform vec4 paper;  // 厚度、衬纸层数、可用亮度、选中
uniform highp int mode;
out vec2 uv;
out vec3 pos;
out vec3 normal;
out float layer;
flat out float side;
mat2 turn(float t){float c=cos(t),s=sin(t);return mat2(c,s,-s,c);}
vec3 rotateCard(vec3 v){
 v.xz=turn(angles.x)*v.xz;
 v.xy=turn(angles.z)*v.xy;
 v.yz=turn(angles.y)*v.yz;
 return v;
}
void main(){
 uv=a.xy/vec2(1.,1.5)+.5;
 layer=a.z;
 side=surface;
 vec3 v=vec3(a.xy,a.z*paper.x);
 if(mode==7){
  vec2 pixel=pose.xy+vec2(a.x*pose.z,(.5-a.y/1.5)*pose.w);
  pos=vec3(pixel,0.);normal=vec3(0.,0.,1.);
  gl_Position=vec4(pixel/camera.xy*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  return;
 }
 if(mode>=4){
  // x and z of the tabletop are given in radii, y is vertical elevation.
  vec3 q=a.xyz;
  float d=1.-q.z*.302;
  vec2 pixel=pose.xy+vec2(q.x*pose.z,q.z*pose.w-q.y*pose.z)/d;
  pos=q;
  uv=q.xz*.5+.5;
  normal=vec3(0.,1.,0.);
  gl_Position=vec4((pixel/camera.xy*vec2(2.,-2.)+vec2(-1.,1.))*d,-.33*q.z-.5*q.y,d);
  return;
 }

 if(mode==0){
  gl_Position=vec4(a.x*2.,-a.y/0.75,0.,1.);
  pos=vec3(0.);normal=vec3(0.,0.,1.);
  return;
 }
 v.z+=angles.w*(.36-a.y*a.y-.42*a.x*a.x);
 vec2 grad=angles.w*vec2(.84*a.x,2.*a.y);
 normal=normalize(rotateCard(vec3(grad,1.)))*sign(surface);
 float focus=camera.z;
 vec2 center=vec2(.5*camera.x,camera.w);
 vec2 screen=pose.xy-center;
 pos=rotateCard(v)*pose.z+vec3(screen*(1.-pose.w/focus),pose.w);
 float d=1.-pos.z/focus;
 vec2 plane=pos.xy+center*d;
 gl_Position=vec4(2.*vec2(plane.x,-plane.y)/camera.xy+vec2(-d,d),-pos.z/(focus*1.45),d);
}`;
const fragment=`#version 300 es
precision highp float;
in vec2 uv;
in vec3 pos;
in vec3 normal;
in float layer;
flat in float side;
uniform sampler2D paint;
uniform sampler2D reversePrint;
uniform sampler2D sky;
uniform vec4 angles;
uniform vec4 tile;
uniform vec4 camera;
uniform vec4 paper;
uniform vec4 lamp; // 灯光偏移、时间、桌面照明强度
uniform highp int mode;
out vec4 colour;
float grain(vec2 p){
 vec3 r=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 r+=dot(r,r.yzx+33.33);
 return fract((r.x+r.y)*r.z)-.5;
}
float sq(vec2 p){return dot(p,p);}
float rounded(vec2 p,vec2 h,float r){
 vec2 a=abs(p)-h+r;
 return length(max(a,0.))+min(max(a.x,a.y),0.)-r;
}
float spec(vec3 N,vec3 V,vec3 L,float rough){
 float h=max(0.,dot(N,normalize(V+L)));
 float x=rough*rough;
 float d=1.+(x-1.)*h*h;
 return min(1.,x*x/(d*d));
}
void main(){
 if(mode==0){
  vec2 st=tile.xy+uv*tile.zw;
  if(paper.w>0.){
   vec2 xy=(uv*camera.xy-paper.xy)/paper.z;
   float rad=length(xy);
   vec3 skyBlur=textureLod(paint,st,4.7).rgb;
   float mist=1.-smoothstep(.04,.64,rad);
   vec3 fog=mix(vec3(.018,.042,.104),skyBlur*vec3(.72,.79,.91),.12+.82*mist);
   float arc=min(abs(rad-.353),abs(rad-.364));
   float ray=atan(xy.y,xy.x+.00001);
   float gleam=pow(max(0.,cos(4.*ray+lamp.z*.42)),7.);
   fog+=vec3(1.,.71,.36)*(exp(-1130.*arc)*(.4+.56*gleam)+.17*gleam*exp(-36.*arc));
   colour=vec4(fog,1.);return;
  }
  vec3 b=texture(paint,st).rgb;
  float glow=exp(-sq((st-vec2(.12,.08))*vec2(5.,5.)));
  b+=glow*vec3(.17,.103,.057);
  b*=1.-.32*sq(uv-.5);
  colour=vec4(b,1.);return;
 }
 if(mode==7){
  // Inverse projection keeps the reflection on stone, inside the gilded rim.
  vec2 st=(pos.xy-paper.xy)/paper.zw;
  st/=1.+.302*st.y;
  float rad=length(st);
  if(rad>.821||rad<.475)discard;
  float fade=(1.-smoothstep(.746,.822,rad))*smoothstep(.47,.61,rad);
  vec2 reflected=uv;
  reflected.x+=.003*sin(521.*st.y+lamp.z)+grain(pos.xy)*.006;
  vec4 art=textureLod(paint,tile.xy+clamp(reflected,.01,.99)*tile.zw,3.45);
  colour=vec4(art.rgb*vec3(.76,.83,.97),art.a*.29*fade*smoothstep(.055,.66,uv.y));return;
 }
 if(mode>=4){
  vec3 N=normalize(cross(dFdx(pos),dFdy(pos)));
  vec3 V=normalize(vec3(-pos.x,.83-pos.y,3.33-pos.z));
  if(dot(N,V)<0.)N=-N;
  vec3 sun=normalize(vec3(-.76,.82,-1.07));
  float nl=clamp(dot(sun,N),0.,1.);
  vec2 pt=gl_FragCoord.xy;
  float fleck=grain(pt);
  float radius=length(pos.xz);
  vec3 gold=vec3(1.,.64,.235);
  vec3 reflected=reflect(-V,N);
  vec2 coord=vec2(.5+reflected.x*.89,.55+reflected.y*.87);
  vec3 env=textureLod(sky,clamp(coord+lamp.xy*.025,0.,1.),3.5).rgb;
  vec3 result;
  if(mode==4){
   vec3 b=texture(paint,uv*.992+.004).rgb;
   float trim=smoothstep(.808,.854,radius);
   float gloss=spec(N,V,sun,.42);
   float radial=pow(max(0.,1.-radius),.89);
   vec2 st=pos.xz;
   // Reflected sky and caustics in polished blue moonstone.
   vec2 refl=vec2(.5+st.x*.51+lamp.x*.014,.43-st.y*.53-lamp.y*.017);
   vec3 lake=textureLod(sky,clamp(refl,0.,1.),2.7).rgb;
   float reflection=.30+.11*(1.-st.y);
   vec3 lapis=mix(b*vec3(.96,.96,1.),lake,reflection);
   float sunSpot=exp(-sq((st-vec2(-.44+lamp.x*.038,-.37))*vec2(2.4,1.5)));
   lapis+=vec3(1.,.67,.46)*(.35*sunSpot+.06*gloss);
   lapis*=.76+.24*radial;
   for(int j=0;j<7;j++){
    if(float(j)>=angles.w)break;
    float f=angles.w<=1.?0.:(float(j)/(angles.w-1.)-.5)*angles.z;
    vec2 shadow=st-vec2(f+.043,-sqrt(max(.0,1.-f*f))+.046);
    lapis*=1.-.44*exp(-sq(shadow*vec2(5.3,3.5)));
   }
   float az=atan(st.y,st.x);
   vec3 gild=b*(.88+nl*.22)+.22*env+vec3(.85,.62,.26)*spec(N,V,sun,.23);
   gild+=.44*vec3(1.,.86,.57)*pow(max(0.,cos(8.*az-lamp.x*.5)),48.)*smoothstep(.43,.84,b.r);
   result=mix(lapis,gild,trim);
   if(radius>.992||pos.y<-.006){float inlay=.5+.5*cos(171.*pos.y);result=mix(vec3(.037,.032,.072),gold,smoothstep(.72,.98,inlay))*(.52+.26*nl)+.15*env;}
   // Direction-of-play inlaid arrows. The reverse card turns the ring itself.
   float a=fract(angles.x*az*.63662-angles.y);
   float delta=abs(radius-.426);
   float tip=1.-smoothstep(.0,.107,.948-a);
   float line=1.-smoothstep(.008,.013,delta);
   float arrow=step(.81,a)*step(a,.945)*(1.-smoothstep(.0,.006,delta-(.945-a)*.30));
   float mask=max(arrow,line*smoothstep(.06,.4,a)*(1.-step(.846,a)));
   result+=vec3(1.,.42,.058)*exp(-delta*34.)*.64;
   result+=mask*vec3(1.15,.84,.34);
   result+=vec3(.20,.102,.038)*exp(-abs(radius-.803)*132.);
   result+=fleck*.016;
  }else{
   vec3 stone=vec3(.61,.52,.46);
   float metal=step(.5,side);
   result=mix(stone,vec3(.87,.53,.21),metal)*(.55+.66*nl)+env*(.14+metal*.17);
   result+=vec3(.98,.74,.34)*spec(N,V,sun,.25)*.84;
   if(mode==6){
    vec2 tiles=fract(pos.xz*vec2(2.,3.));
    result=vec3(.24,.215,.28)*(.91+.07*step(.03,min(tiles.x,tiles.y)))+.1*env;
   }
   float vein=sin(78.*pos.x+3.4*sin(pos.y*29.+2.9*pos.x)+3.7*sin(29.*pos.z));
   float gilded=mode==6?0.:metal;
   result+=.036*vein+.045*env*(1.-gilded);
   result+=vec3(.2,.12,.03)*gilded*pow(max(0.,cos(pos.x*15.+lamp.x)),16.);
   result*=.94+.1*cos(pos.x*10.-pos.z*4.);
   result+=fleck*.053;
  }
  colour=vec4(result,1.);return;
 }
 if(mode==1){
  // 离桌越高，光源投影越大且边缘越柔和。内层为接触阴影。
  float softness=tile.x;
  float d=rounded((uv-.5)*vec2(1.,1.5)*tile.z,vec2(.5,.75),.075);
  float a=1.-smoothstep(-softness,softness*1.85,d);
  colour=vec4(tile.w>0.?vec3(1.,.68,.16):vec3(.009,.006,.012),a*tile.y);
  return;
 }
 vec3 V=normalize(vec3(0.,0.,camera.z)-pos);
 vec3 light=normalize(vec3(-.43+lamp.x*.30,-.68+lamp.y*.25,.98));
 vec3 moon=normalize(vec3(.58+lamp.x*.19,-.60,.81));
 vec3 b;
 if(side==0.){
  // 真实挤出的短边，以当前厚度区分单张纸边和整摞牌的横截面。
  vec3 edge=normalize(cross(dFdx(pos),dFdy(pos)));
  float fibers=.55+.37*cos(6.28318*paper.y*layer)+.08*cos(4.01*paper.y*layer);
  float ambient=.84+.30*layer;
  vec3 ivory=mix(vec3(.47,.33,.20),vec3(1.,.94,.84),fibers);
  float goldEdge=step(-.024,layer);
  b=mix(ivory,vec3(.98,.72,.32),goldEdge)*(.73+.48*abs(dot(edge,light)))*ambient;
  b+=.24*spec(edge,V,light,.4)+grain(gl_FragCoord.xy)*.042;
 }else{
  vec3 N=normalize(normal);
  bool back=side<0.;
  // 正背面绕序相同。剔除背向的一面，低精度深度缓冲也不会透出牌背。
  if(back!=gl_FrontFacing)discard;
  vec2 st=clamp(uv,vec2(.0033),vec2(.9967));
  vec2 sampleUV=back?vec2((1.-st.x)*.5,st.y):tile.xy+st*tile.zw;
  vec3 base=back?texture(reversePrint,sampleUV).rgb:texture(paint,sampleUV).rgb;
  vec2 p=(uv-.5)*vec2(1.,1.5);
  float border=-rounded(p,vec2(.5,.75),.067);
  float bevel=1.-smoothstep(.0,.013,border);
  vec3 edgeN=normalize(vec3(-dFdx(border),dFdy(border),.0001));
  N=normalize(N+edgeN*.46*bevel);
  // 暖色烫金和哑光底墨分别计算反射。亮部保留印刷纹理。
  float foil=smoothstep(.52,.93,base.r)*smoothstep(.29,.76,base.g)*smoothstep(.016,.16,base.r-base.b);
  foil=max(foil,.91*bevel);
  float nl=max(0.,dot(N,light)),nm=max(0.,dot(N,moon));
  float rim=pow(1.-max(dot(N,V),0.),3.);
  float spec1=spec(N,V,light,.22)+.32*spec(N,V,light,.57);
  float spec2=spec(N,V,moon,.245);
  float fiber=grain(uv*vec2(375.,561.));
  vec3 warm=vec3(1.,.77,.44),cool=vec3(.63,.84,1.);
  vec3 irradiance=vec3(.49,.49,.51)+vec3(.41,.36,.30)*nl+vec3(.19,.23,.27)*nm;
  b=base*irradiance+fiber*.026;
  vec3 gloss=warm*spec1+cool*spec2+rim*.3;
  float path=dot(reflect(-V,N),normalize(vec3(.68,.15,.64)));
  float glint=exp(-138.*pow(abs(path-.53-.1*lamp.x),2.));
  vec3 pearl=.5+.5*cos(vec3(0.,2.094,4.188)+31.*path+dot(uv,vec2(5.,-3.)));
  float pearly=smoothstep(.7,.98,min(base.r,base.g));
  b+=gloss*(.092+.43*foil)+warm*foil*(.066+.24*glint);
  b+=pearl*(foil*.22+pearly*.105)*glint;
  b=mix(b,b*vec3(.96,.99,1.)+pearl*.086,pearly*.35);
  b+=.20*vec3(1.,.84,.5)*pow(max(0.,cos(dot(p,vec2(5.,2.))+lamp.x*1.7+lamp.y*.64+lamp.z*.83)),94.)*foil;
  b+=bevel*(.24+.32*nl)*warm;
  b*=paper.z;
  b+=paper.w*warm*(.52*bevel+.052*glint);
 }
 colour=vec4(b,1.);
}`;
function mesh(){
 // grid rows at both rounded corners, flat faces and a closed outer strip
 const data=[],ix=[],nx=12,ny=28;
 const point=(j,i,face)=>{
  const y=j<6?-.75+j*.011:j>ny-6?.75-(ny-j)*.011:-.684+(j-6)*1.368/(ny-12);
  const x=(i*2/nx-1)*(.434+Math.sqrt(max(0,.066**2-max(0,abs(y)-.684)**2)));
  data.push(x,y,face===1?0:-1,face)
 };
 const q=(a,b,c,d)=>ix.push(a,b,c,a,c,d);
 for(let side of [1,-1]){
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const a=data.length/4;point(j,i,side);
   if(i<nx&&j<ny)q(a,a+1,a+nx+2,a+nx+1)
  }
 }
 const ring=[];
 for(let i=0;i<nx;i++)ring.push(i);
 for(let j=0;j<ny;j++)ring.push(j*(nx+1)+nx);
 for(let i=nx;i>0;i--)ring.push(ny*(nx+1)+i);
 for(let j=ny;j>0;j--)ring.push(j*(nx+1));
 const base=data.length/4;
 ring.forEach((p,i)=>{
  const a=base+i*2,b=base+(i+1)%ring.length*2;
  for(let z of [0,-1])data.push(data[4*p],data[4*p+1],z,0);
  q(a,b,b+1,a+1)
 });
 const cards=ix.length,ranges={};
 function batch(name,build){
  const offset=ix.length;build();ranges[name]=[ix.length-offset,offset*2]
 }
 function grid(nx,ny,fn){
  const base=data.length/4;
  for(let v=0;v<=ny;v++)for(let u=0;u<=nx;u++){
   const a=base+v*(nx+1)+u;
   data.push(...fn(u/nx,v/ny,u,v));
   if(v<ny&&u<nx)q(a,a+1,a+nx+2,a+nx+1)
  }
 }
 batch('desk',()=>{
  const profile=[[0,0],[.25,0],[.79,0],[.813,.001],[.824,.007],[.84,.012],[.854,.01],[.87,.013],[.91,.01],[.971,.017],[.982,.022],[.99,.021],[1,.01],[1,-.027],[.994,-.041],[.986,-.055],[.936,-.066],[.922,-.133],[.942,-.15],[.942,-.18],[.91,-.197]];
  grid(180,profile.length-1,(u,v,i,j)=>{const [r,y]=profile[j];return [r*cos(u*2*PI),y,r*sin(u*2*PI),1]})
 });
 batch('floor',()=>grid(1,1,(u,v)=>[u*6-3,-.41,v*5-3.4,0]));
 batch('balcony',()=>{
  const tau=2*PI;
  // Broad curved balustrade with turned marble balusters, brass rails and finials
  function rail(rad,high,rim,mat){
   grid(102,10,(u,v)=>{
    const a=(u-.5)*3.02,k=rad+rim*cos(tau*v);
    return [k*sin(a),high+rim*sin(tau*v),-k*cos(a),mat]
   })
  }
  rail(1.5,.062,.027,0);rail(1.5,.092,.014,1);rail(1.5,.025,.011,1);rail(1.5,-.28,.026,0);
  function lathe(x,z,profile){
   grid(14,profile.length-1,(u,v,i,j)=>{const [r,h,metal]=profile[j];return [x+r*cos(tau*u),h,z+r*sin(tau*u),metal]})
  }
  for(let i=-14;i<=14;i++){
   const a=i*.096,x=1.50*sin(a),z=-1.50*cos(a);
   lathe(x,z,[[.05,-.31,0],[.049,-.265,1],[.03,-.24,0],[.042,-.204,0],[.021,-.111,0],[.028,-.092,1],[.023,-.082,0],[.019,-.032,0],[.048,.024,1],[.04,.053,1]]);
   if(i%4===0)lathe(x,z,[[.041,.062,1],[.039,.117,1],[.021,.124,0],[.037,.144,1],[.028,.169,1],[.001,.19,1]])
  }
  for(let dx of [-1,1])lathe(dx*1.466,-1.03,[[.124,-.42,0],[.12,.104,0],[.097,.128,1],[.114,.148,1],[.08,.16,0],[.073,1.82,0]])
 });
 const quad=data.length/4;
 for(let p of [[-.5,-.75],[.5,-.75],[.5,.75],[-.5,.75]])data.push(...p,0,1);
 q(quad,quad+1,quad+2,quad+3);
 if(data.length/4>65535)throw Error('Model index overflow');
 return {ranges,cards,v:new Float32Array(data),i:new Uint16Array(ix)}
}
const limit=(x,a,b)=>min(b,max(a,x));
function ramp(x,a,b){
 const q=limit((x-a)/(b-a),0,1);return q*q*q*(q*(6*q-15)+10)
}
function layout(w,h,s,t){
 const g=s.fx?.before||s.g,n=g?g.players.length-1:0;
 const portrait=w/h<1.09,compact=w<625;
 const width=portrait?max(w*.58,min(w*.88,h*.58)):w*.473;
 const cy=h*(portrait?.475:.508),ry=h*(portrait?.295:.232);
 const far=cy-ry/1.302;
 const spread=n<2?0:n===2?.442:n===3?.625:n===4?.686:n===5?.74:.776;
 const seats=[],ev=s.fx?.ev;
 const cast=[[],[3],[3,1],[1,3,2],[1,3,5,2],[1,0,3,5,2],[1,0,3,5,6,2],[1,0,4,3,5,6,2]][n];
 if(n){
  const m=L.cast[s.favorite??3].model,center=(n-1)>>1,was=cast.indexOf(m);
  if(was>=0)cast[was]=cast[center];
  cast[center]=m
 }
 for(let j=0;j<n;j++){
  const slot=(s.view+j+1)%(n+1),f=n===1?0:(2*j/(n-1)-1);
  const model=cast[j];
  const progress=s.fx?.progress||0;
  const role=ev?.by===slot&&ev.kind==='play',victim=ev?.target===slot&&(ev?.got?.length||L.rank(ev.id)===10)&&ev?.by!==slot;
  const beat=(j*3+g.plays+slot*2)%7;
  const surprise=ev?.kind==='play'&&(victim||L.rank(ev.id)===11&&slot===s.g.turn&&slot!==ev.by);
  const happy=ev?.by!==slot&&!surprise&&ev?.kind==='play'&&(ev.got.length||ev.last||L.rank(ev.id)>=10)&&
   (n<2||((j+g.steps)%n===0||n>4&&(j+g.steps)%n===3))&&progress>.29+beat*.034;
  const rig=L.rig.pose(s,t,slot,model,f,beat,role,surprise,happy);
  const x=w*.5+f*w*(n===2?.237:n===3?.316:n===4?.351:n<=5?.382:.416);
  const nx=abs(x-w*.5)/width;
  // Solve the far intersection of the projected tabletop at this seat.
  const z=(.302*nx*nx-Math.sqrt(max(0,1-nx*nx*(1-.302*.302))))/(1+.302*.302*nx*nx);
  const edge=cy+z*ry/(1-.302*z);
  const span=n<=2?.67:n===3?.48:n===4?.36:(compact?1.44:1.34)/n;
  const headroom=portrait?(compact?53:66):min(h*.094,73);
  const show=portrait&&n>=4?.79:.665;
  const size=min((edge-headroom)/show,w*span,h*(portrait?.362:.48));
  const y=edge-size*(show-.5);
  seats.push({x,y,w:size,slot,edge,model,...rig,name:g.players[slot].name})
 }
 let wave=t*.000092*(g?g.dir:1);
 if(ev?.kind==='play'&&L.rank(ev.id)===11)wave+=g.dir*.75*sin(PI*s.fx.progress);
 return {cy,ry,rx:width,far,seats,phase:wave,dir:g?.dir||1,spread:spread*2}
}
L.theater=layout;
// 画册只从大厅打开，复用牌桌的骨架、贴图和动作，演示不会消耗手牌。
L.cast=[1,2,0,3,4,5,6].map(model=>{
 const r=L.actors[model];
 return {model,index:7+model,tile:[0,0,1,1],face:[r.face[0]/1024,r.face[1]/1536],name:r.name,detail:r.detail}
});
function portrait(w,h,s,t){
 const wide=w/h>=1.09,model=L.cast[s.actor??3].model;
 const tall=h>w*1.76;
 const close=s.closeup&&s.fxOn;
 const fitted=!!L.actors[model].support;
 const windowTop=tall?87:52,windowEnd=h-(s.fxOn?192:125);
 const size=close?(wide?min(1.82*h,w*1.16):min(w*2.37,(h-150)*1.76)):
  fitted&&!wide?max(72,min(w*1.43,windowEnd-windowTop)):
  wide?min(w*.82,h*.99):min(w*1.46,h-(s.fxOn?(tall?292:214):(tall?215:126)));
 const top=close?(wide?-size*.065:46-size*.063):wide?h*.012:fitted?windowTop+max(0,windowEnd-windowTop-size)*.6:tall?max(h*.135,h-size-(s.fxOn?184:110)):max(42,(h-size-164)*.5);
 const x=(wide?w*(close?.265:.304):w*.5)-(close?(L.actors[model].face[0]-512)*size/1536:0),y=top+size*.5;
 const act=s.fxOn?s.demo:null,duration=L.durationFor(act?.kind),p=act?(t-act.start)/duration:2;
 const test=p>=0&&p<1?act.kind:null;
 const cue=test?{progress:p,duration,ev:{kind:test}}:null;
 return {x,y,w:size,slot:0,model,...L.rig.pose(s,t,0,model,0,0,test==='play',test==='shock',test==='smile',cue)}
}
L.portrait=portrait;


function studio(canvas,images,failed){
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'high-performance'});
 if(!gl)throw Error('WebGL 2 unavailable');
 const dispose=[];
 const watch=(o,method)=>{dispose.push(()=>gl[method](o));return o};
 const close=()=>{while(dispose.length)dispose.pop()()};
 function build(){
  function compile(type,src){
   const s=watch(gl.createShader(type),'deleteShader');
   gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   return s
  }
  const p=watch(gl.createProgram(),'deleteProgram');
  gl.attachShader(p,compile(gl.VERTEX_SHADER,vertex));gl.attachShader(p,compile(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
  gl.useProgram(p);
  const u={};for(const id of ['pose','angles','paper','tile','lamp','mode','camera','paint','reversePrint','sky'])u[id]=gl.getUniformLocation(p,id);
  const geometry=mesh();
  for(const [target,data] of [[gl.ARRAY_BUFFER,geometry.v],[gl.ELEMENT_ARRAY_BUFFER,geometry.i]]){
   gl.bindBuffer(target,watch(gl.createBuffer(),'deleteBuffer'));gl.bufferData(target,data,gl.STATIC_DRAW)
  }
  gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.vertexAttribPointer(1,1,gl.FLOAT,false,16,12);
  gl.uniform1i(u.paint,0);gl.uniform1i(u.reversePrint,1);gl.uniform1i(u.sky,2);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  const tex=images.map(img=>{
   const t=watch(gl.createTexture(),'deleteTexture');gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
   gl.generateMipmap(gl.TEXTURE_2D);return t
  });
  if(gl.getError()!==gl.NO_ERROR)throw Error('Texture initialization failed');
  const renderCast=L.createCastRenderer(gl,watch);
  gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,tex[5]);
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex[4]);gl.activeTexture(gl.TEXTURE0);
  const count=geometry.cards;
  const quad=()=>gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,(geometry.i.length-6)*2);
  const uniform=(key,...v)=>gl.uniform4f(u[key],...v);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.BLEND);gl.depthFunc(gl.LEQUAL);
  let X=0,Y=0,idx=0,clock=0;
  function begin(w,h,s,t){
   X=s.lookX||0;Y=s.lookY||0;idx=0;clock=t*.001;
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.clear(gl.DEPTH_BUFFER_BIT);
   gl.disable(gl.DEPTH_TEST);
   uniform('camera',w,h,max(h*1.36,w*.94),h*.43);
   uniform('lamp',X,Y,clock,.086+.012*sin(clock*5)+.006*sin(clock*8.1));
   const m=L.viewRoom(w,h);
   gl.bindTexture(gl.TEXTURE_2D,tex[m.index]);
   uniform('tile',m.x+X*.004,m.y+Y*.006,m.w,m.h);
   const focus=s.popup==='cast'?portrait(w,h,s,t):null;
   uniform('paper',...(focus?[focus.x,focus.y-focus.w*.103,focus.w,1]:[0,0,0,0]));
   gl.uniform1i(u.mode,0);quad();
   const a=layout(w,h,s,t);
   const draw=(kind,name)=>{
    const [len,start]=geometry.ranges[name];
    gl.uniform1i(u.mode,kind);
    gl.drawElements(gl.TRIANGLES,len,gl.UNSIGNED_SHORT,start)
   };
   const tablePose=()=>uniform('pose',w*.5,a.cy,a.rx,a.ry);
   tablePose();
   gl.enable(gl.DEPTH_TEST);gl.depthRange(.72,.98);
   if(!focus&&w/h>1.18)draw(6,'floor');
   if(w/h<1.18)uniform('pose',w*.5,a.cy,a.rx,a.ry*.84);
   if(!focus)draw(5,'balcony');
   gl.depthRange(.565,.704);
   renderCast(focus?[focus]:a.seats,tex,w,h,X,Y,canvas.height/h);
   gl.useProgram(p);
   if(focus){
    // Let a real double-sided sample card leave the grip, then fall past the lens.
    if(s.demo?.kind==='play'){
     const p=(t-s.demo.start-L.demoRelease)/765;
     if(p>=0&&p<1){
      const [x,y]=[focus.grip,focus.cardY],dir=Math.sign(x-.5);
      const span=focus.w,turn=ramp(p,.06,.84);
      const sx=focus.x+span*(x-.5+dir*(.065*sin(PI*p)-.23*p*p));
      const sy=focus.y+span*(y-.5+.09*p+1.39*p*p);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      card([31,77,6,52,81,42,19][focus.model],sx,sy,span*(.061+.186*turn),dir*(.3-.97*p),
       {kind:'air',bend:.055,lift:.39+.68*turn,pitch:.11+.51*p,yaw:PI*(1-turn)})
     }
    }
    return
   }
   tablePose();gl.enable(gl.DEPTH_TEST);gl.depthRange(.21,.55);
   gl.bindTexture(gl.TEXTURE_2D,tex[14]);uniform('angles',a.dir,a.phase,a.spread,a.seats.length);
   draw(4,'desk');
   gl.clear(gl.DEPTH_BUFFER_BIT);
   gl.disable(gl.DEPTH_TEST);
   gl.uniform1i(u.mode,7);
   uniform('paper',w*.5,a.cy,a.rx,a.ry);
   for(const v of a.seats){
    gl.bindTexture(gl.TEXTURE_2D,tex[v.index]);
    uniform('tile',...v.tile);
    uniform('pose',v.x,v.edge-.03*v.w,v.w*.68,v.w*.71);
    quad()
   }
   gl.bindTexture(gl.TEXTURE_2D,tex[4]);
  }
  function card(id,x,y,w,r,opt){
   const k=opt.kind||'hand',deck=k==='deck',table=deck||k==='pile',air=k==='air',spread=k==='fan';
   const pile=opt.pile||1,thick=deck?min(.32,pile*.00485):.008;
   const pick=opt.pick||0,hover=opt.hover||0;
   const yaw=opt.yaw??(table?0:-(r*.33)+X*.047+sin(clock*.79)*.012);
   const pitch=opt.pitch??(table?.785:spread?.29+Y*.035:.205+Y*.04-pick*.12);
   const arc=opt.bend??(table?.002:spread?.089:.067+pick*.049+hover*.031);
   const distance=opt.lift??(table?thick:.225+pick*.16+hover*.12);
   const d=table?0:air?distance*.22:.18;
   const height=w*d;
   function shadow(alpha,dx,dy,blur,glow){
    const scale=1+blur*4;
    uniform('pose',x+w*dx,y+w*dy,w*scale,0);
    uniform('angles',0,table?.785:air?.62:pitch,r,0);
    uniform('paper',0,0,0,0);
    uniform('tile',blur,alpha,scale,glow?1:0);
    quad()
   }
   gl.disable(gl.DEPTH_TEST);gl.uniform1i(u.mode,1);
   if(table){
    shadow(.67,.006,thick*.72+.013,.033);
    shadow(.49,.11*thick+.03,thick*.91+.039,.05+thick*.20);
    if(opt.hot)shadow(.46,0,0,.146,true)
   }else if(air){
    shadow(.52/(1+distance),distance*.18,.13+distance*.48,.06+distance*.15)
   }else{
    shadow(.55,.022,.056+distance*.098,.075+pick*.033);
    shadow(.51,.007,.017,.022);
    if(pick||opt.hot)shadow(.31+pick*.18,0,0,.086,true)
   }
   gl.enable(gl.DEPTH_TEST);gl.uniform1i(u.mode,2);
   const order=1-(++idx)/108;
   gl.depthRange(order,order+.009);
   const type=id<0?4:L.suit(id),j=id<0?0:type===4?1:L.rank(id)-1;
   gl.bindTexture(gl.TEXTURE_2D,tex[type]);
   uniform('tile',...(type===4?[j/2,0,.5,1]:[j%4/4,Math.floor(j/4)/3,.25,1/3]));
   uniform('pose',x,y,w,height);uniform('angles',yaw,pitch,r,arc);
   uniform('paper',thick,max(1,Math.floor(thick*w*.212)),opt.dim?.59:1.,pick);
   gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0)
  }
  const lost=e=>{e.preventDefault();failed()};
  canvas.addEventListener('webglcontextlost',lost);
  dispose.push(()=>canvas.removeEventListener('webglcontextlost',lost));
  return {begin,card,close}
 }
 try{return build()}catch(err){close();throw err}
}
L.viewRoom=function(W,H){
 const ratio=W/H,portrait=ratio<.9,index=portrait?6:5;
 const w=min(.986,ratio/(portrait?.71:1.23)),h=.976;
 return {index,w,h,x:(1-w)/2,y:(1-h)/2}
};
L.createStudio=studio;
})(globalThis.LG);
