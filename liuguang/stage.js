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
uniform vec4 body;
uniform vec4 swing;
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
 if(mode==3||mode==8){
  // A closed bust in local space, +z toward the lens. Joint weights use bind coordinates.
  bool pendant=mode==8;
  vec2 p=pendant?swing.zw:a.xy;
  vec2 h=(p-vec2(paper.x,.242))/vec2(.194,.233);
  float jaw=smoothstep(.30,.46,p.y);
  h.x*=1.+jaw*.35;
  float cranium=.171*sqrt(max(0.,1.-dot(h,h)));
  vec2 ridge=h-vec2(paper.x>.53?.224:.077,.302);
  float nose=.034*exp(-dot(ridge*vec2(9.,5.),ridge*vec2(9.,5.)));
  vec2 b=(p-vec2(.50,.87))/vec2(.448,.43);
  float jacket=.188*sqrt(max(0.,1.-dot(b,b)));
  vec2 sleeve=(p-vec2(paper.y,.756))/vec2(.184,.256);
  float arm=sqrt(max(0.,1.-dot(sleeve,sleeve)));
  float collar=1.-smoothstep(.385,.579,p.y);
  float elbow=(1.-smoothstep(.1,.435,length((p-vec2(paper.y,.767))*vec2(1.,.89))))*(1.-collar);
  float wrist=elbow*(1.-smoothstep(.024,.216,length(p-vec2(paper.y,.714))));
  float lengthHair=smoothstep(.39,.88,p.y)*(1.-smoothstep(.225,.421,abs(p.x-paper.x)));
  float tip=lengthHair*smoothstep(.103,.244,abs(p.x-paper.x))*(1.-elbow);
  float core=max(jacket,cranium);
  float z=a.z>0.?core+nose+.102*arm+.092*elbow:-.82*core-.043*arm-.035;
  vec3 q=vec3(p-.5,pendant?.181:z);
  vec3 neck=vec3(paper.x-.5,-.081,.016);
  q-=neck;
  q.xz=turn(angles.x*collar)*q.xz;
  q.yz=turn(angles.y*collar)*q.yz;
  q.xy=turn(angles.z*collar)*q.xy;q+=neck;
  q.x+=tip*body.w*.216;
  q.z+=tip*body.w*.087;
  vec3 grip=vec3(paper.y-.5,.255,.193);
  q-=grip;q.yz=turn(body.z*wrist)*q.yz;q+=grip;
  vec3 pivot=vec3(sign(paper.y-.5)*.181,.046,.029);
  q-=pivot;
  q.yz=turn(angles.w*elbow)*q.yz;
  q.xz=turn(sign(paper.y-.5)*angles.w*.33*elbow)*q.xz;
  q+=pivot;
  q.y-=.492;
  q.yz=turn(-body.x)*q.yz;
  q.xz=turn(body.y)*q.xz;
  q.xy=turn(body.y*.31)*q.xy;
  q.y+=.492;
  if(pendant){
   vec3 bob=a;
   bob.xy=turn(swing.x)*bob.xy;
   bob.yz=turn(swing.y)*bob.yz;
   q+=bob;
  }
  float d=1.-.142*q.z;
  vec2 pixel=pose.xy+vec2(q.x*pose.z,q.y*pose.w)/d;
  pos=vec3(pixel,q.z*pose.w);uv=p;
  normal=vec3(0.,0.,1.);
  gl_Position=vec4((pixel/camera.xy*vec2(2.,-2.)+vec2(-1.,1.))*d,-.65*q.z,d);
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
uniform sampler2D previousPose;
uniform vec4 previousTile;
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
 if(mode==8){
  vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
  if(n.z<0.)n=-n;
  vec3 v=vec3(0,0,1);
  vec3 l=normalize(vec3(-.72,-.61,.64));
  float fresnel=pow(1.-abs(n.z),2.);
  vec3 metal=side>4.?vec3(.15,.69,.72):vec3(1.,.708,.305);
  vec3 stone=metal*(.41+.68*max(0.,dot(l,n))+.36*fresnel);
  stone+=vec3(.98,.96,.82)*pow(max(0.,dot(n,normalize(l+v))),17.)*1.6;
  colour=vec4(stone,1.);return;
 }
 if(mode==3){
  vec4 art=texture(paint,tile.xy+uv*tile.zw);
  if(paper.z<.999){
   vec4 old=texture(previousPose,previousTile.xy+uv*previousTile.zw);
   vec4 blend=mix(vec4(old.rgb*old.a,old.a),vec4(art.rgb*art.a,art.a),paper.z);
   art=vec4(blend.rgb/max(.001,blend.a),blend.a);
  }
  vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
  if(art.a<.08)discard;
  if(n.z<0.)n=-n;
  float warm=max(dot(n,normalize(vec3(-.97,-.34,.35))),0.);
  float shine=pow(clamp(1.-n.z,0.,1.),2.);
  vec3 b=art.rgb*(vec3(.963,.984,1.014)+vec3(.116,.072,.028)*warm);
  b+=shine*vec3(.12,.076,.034)*warm;
  b*=1.-.28*smoothstep(.69,1.,uv.y);
  if(side<0.)b*=.42;
  colour=vec4(b,art.a);return;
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
 batch('figure',()=>{
  // Closed rings around the vertical torso axis with extra samples at the silhouette.
  grid(192,110,(u,v)=>[.5-.5*cos(u*2*PI),v,sin(u*2*PI)>=0?1:-1,u<=.5?1:-1]);
  for(const y of [0,1])grid(96,1,(u,v)=>[.5-.5*cos(u*PI),y,2*v-1,1])
 });
 batch('pendant',()=>{
  const metal=[[.001,-.008],[.010,0],[.006,.008],[.0023,.009],[.0023,.043],[.006,.051],[.0025,.056]];
  const jewel=[[.001,.051],[.011,.071],[.009,.079],[.001,.086]];
  for(const shape of [metal,jewel])grid(10,shape.length-1,(u,v,i,j)=>{
   const [r,y]=shape[j];return [r*cos(2*PI*u),y,r*sin(2*PI*u),shape===metal?4:5]
  })
 });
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
 return {ranges,cards,v:new Float32Array(data),i:new Uint16Array(ix)}
}
// 每个座位保存独立的角度、角速度和剩余时间。动画结束时关节仍会继续减速。
const rigs=new WeakMap();
const limit=(x,a,b)=>min(b,max(a,x));
function ramp(x,a,b){
 const q=limit((x-a)/(b-a),0,1);return q*q*q*(q*(6*q-15)+10)
}
const pulse=(p,on,peak,hold,end)=>ramp(p,on,peak)*(1-ramp(p,hold,end));
function poseFrame(model,pose){
 const extra=model>=3,index=extra?8:pose>=2?9:7,col=extra?model-3:model,row=pose%2;
 const cols=extra?4:3,top=extra?(row?.505:0):(row?.5:0),bh=extra?.491:.492;
 const grip=extra?(col===3?.792:.741):pose===3?[.418,.40,.281][model]:[.792,.712,.265][model];
 const pin=model===1?[[.381,.301],[.365,.344],[.361,.296],[.37,.319]][pose]:
  model===2?[[.687,.259],[.652,.271],[.679,.269],[.708,.285]][pose]:[0,0];
 return {index,tile:[(col+.005)/cols,top+.002,.99/cols,bh],pose,grip,pin}
}
function motion(s,t,slot,model,f,beat,pose,role,surprise,happy){
 let group=rigs.get(s);
 if(!group)rigs.set(s,group=[]);
 const rest=poseFrame(model,0),key=s.view+'_'+model+'_'+s.g.players.length;
 const still={angles:[0,0,0,0],body:[0,0,0,0],swing:[0,0,0,0],from:rest,to:rest,mix:1};
 if(!s.fxOn){group[slot]=null;return still}
 let r=group[slot];
 if(!r||r.key!==key||t<r.t||t-r.t>350){
  group[slot]=r={key,t,remain:0,x:new Float64Array(10),v:new Float64Array(10),from:rest,to:rest,changed:t-160}
 }
 if(r.to.pose!==pose){r.from=r.to;r.to=poseFrame(model,pose);r.changed=t}
 const dt=1/120,{x,v}=r;
 r.remain+=min(.1,(t-r.t)/1000);r.t=t;
 const p=s.fx?.progress||0,event=s.fx?.ev,active=event?.kind==='play';
 const speed=1/(s.fx?.duration||(event?.got?.length?820:650));
 const freq=[15.5,17,16,18,23,26,29,12.5,17,13.5];
 const damp=[.83,.82,.7,.73,.76,.72,.67,.48,.31,.42];
 // Backward Euler on the damped velocity, with a fixed tick for slow displays.
 function joint(j,goal){
  const w=freq[j]*(1+.021*(model%4));
  v[j]=(v[j]+w*w*dt*(goal-x[j]))/(1+2*dt*damp[j]*w+dt*dt*w*w);
  x[j]+=dt*v[j]
 }
 while(r.remain>=dt-1e-9){
  r.remain-=dt;
  const sec=(t-r.remain*1000)/1000;
  const u=max(0,p-r.remain*1000*speed);
  const breath=sin(sec*(1.76+.053*model)+2.21*slot);
  const release=role?pulse(u,.076,.294,.451,.77)-.22*pulse(u,0,.08,.105,.19):0;
  const recoil=surprise?pulse(u,.26+beat*.016,.48+beat*.016,.613,.93):0;
  const laugh=happy?pulse(u,.27,.477,.63,.94):0;
  const follow=active?pulse(u,.09,.32,.47,.89):0;
  const direction=f===0?(slot%2?1:-1):-Math.sign(f);
  joint(0,.121*release-.107*recoil-.039*laugh+.009*breath);
  joint(1,-f*.089*release+direction*.044*follow-.018*breath);
  joint(2,.134*release-.151*recoil-.103*laugh+.021*breath-.024*v[0]);
  joint(3,-f*.061+direction*.097*follow+.019*breath-.032*v[1]);
  joint(4,direction*(.072*release-.12*recoil+.086*laugh)+.013*breath);
  joint(5,.52*release+.104*recoil+.18*laugh+.021*breath-.029*v[0]);
  joint(6,-.24*release+.089*recoil+.013*breath-.031*v[5]);
  // The roots follow the head. Tips trail behind and swing through equilibrium.
  joint(7,limit(-.102*v[4]+.089*v[3]-.08*v[1],-.36,.36));
  joint(8,limit(-.22*v[4]-.145*v[1]+.131*v[3],-.54,.54));
  joint(9,limit(-.184*v[2]-.103*v[0],-.39,.39));
 }
 return {angles:[x[3],x[2],x[4],x[5]],body:[x[0],x[1],x[6],x[7]],swing:[x[8],x[9],0,0],
  from:r.from,to:r.to,mix:ramp(t-r.changed,0,91)}
}
function layout(w,h,s,t){
 const g=s.fx?.before||s.g,n=g?g.players.length-1:0;
 const portrait=w/h<1.09,compact=w<625;
 const width=portrait?max(w*.58,min(w*.88,h*.58)):w*.473;
 const cy=h*(portrait?.475:.508),ry=h*(portrait?.295:.232);
 const far=cy-ry/1.302;
 const spread=n<2?0:n===2?.442:n===3?.625:n===4?.686:n===5?.74:.776;
 const seats=[],ev=s.fx?.ev;
 const cast=[[],[1],[0,2],[0,1,2],[0,3,1,2],[0,3,1,6,2],[0,3,4,1,6,2],[0,3,4,1,5,6,2]][n];
 
 for(let j=0;j<n;j++){
  const slot=(s.view+j+1)%(n+1),f=n===1?0:(2*j/(n-1)-1);
  const model=cast[j],extra=model>=3;
  const progress=s.fx?.progress||0;
  const role=ev?.by===slot&&ev.kind==='play',victim=ev?.target===slot&&(ev?.got?.length||L.rank(ev.id)===10)&&ev?.by!==slot;
  const beat=(j*3+g.plays+slot*2)%7;
  const surprise=ev?.kind==='play'&&(victim||L.rank(ev.id)===11&&slot===s.g.turn&&slot!==ev.by);
  const happy=ev?.by!==slot&&!surprise&&ev?.kind==='play'&&(ev.got.length||ev.last||L.rank(ev.id)>=10)&&
   (n<2||((j+g.steps)%n===0||n>4&&(j+g.steps)%n===3))&&progress>.29+beat*.034;
  let pose=role&&progress<.73?3:surprise&&progress>.232+beat*.029?2:happy&&progress<.88+beat*.014?1:0;
  if(extra&&pose>1)pose=role?1:0;
  if(role&&progress<.085)pose=0;
  const rig=motion(s,t,slot,model,f,beat,pose,role,surprise,happy);
  const {angles,body,from,to,mix,swing}=rig;
  const {index,tile}=to;
  const interpolate=(a,b)=>a+(b-a)*mix;
  for(let i=0;i<2;i++)swing[i+2]=interpolate(from.pin[i],to.pin[i]);
  const x=w*.5+f*w*(n===2?.237:n===3?.316:n===4?.351:n<=5?.382:.416);
  const nx=abs(x-w*.5)/width;
  // Solve the far intersection of the projected tabletop at this seat.
  const z=(.302*nx*nx-Math.sqrt(max(0,1-nx*nx*(1-.302*.302))))/(1+.302*.302*nx*nx);
  const edge=cy+z*ry/(1-.302*z);
  const span=n<=2?.355:n===3?.287:n===4?.265:(compact?1.235:1.074)/n;
  const size=min(h*(portrait?.248:.299)*(1+.135*abs(f)),w*span);
  const pad=size*(n<4?.143:compact?.015:.081);
  const y=edge-size*.5+pad-(compact&&n>4?7:0);
  const hx=[.553,.467,.477,.526,.491,.489,.50][model];
  const px=interpolate(from.grip,to.grip);
  const paper=[hx,px,mix,model];
  const base=namesafe(g.players[slot]);
  seats.push({x,y,w:size,slot,edge,tile,index,pose,model,angles,paper,body,swing,from,name:base})
 }
 let wave=t*.000092*(g?g.dir:1);
 if(ev?.kind==='play'&&L.rank(ev.id)===11)wave+=g.dir*.75*sin(PI*s.fx.progress);
 return {cy,ry,rx:width,far,seats,phase:wave,dir:g?.dir||1,spread:spread*2}
}
function namesafe(p){return p.name}
L.theater=layout;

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
  const u={};for(const id of ['pose','angles','paper','tile','lamp','mode','camera','paint','reversePrint','sky','swing','body','previousPose','previousTile'])u[id]=gl.getUniformLocation(p,id);
  const geometry=mesh();
  for(const [target,data] of [[gl.ARRAY_BUFFER,geometry.v],[gl.ELEMENT_ARRAY_BUFFER,geometry.i]]){
   gl.bindBuffer(target,watch(gl.createBuffer(),'deleteBuffer'));gl.bufferData(target,data,gl.STATIC_DRAW)
  }
  gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.vertexAttribPointer(1,1,gl.FLOAT,false,16,12);
  gl.uniform1i(u.paint,0);gl.uniform1i(u.reversePrint,1);gl.uniform1i(u.sky,2);gl.uniform1i(u.previousPose,3);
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
  gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tex[7]);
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
   if(w/h>1.18)draw(6,'floor');
   if(w/h<1.18)uniform('pose',w*.5,a.cy,a.rx,a.ry*.84);
   draw(5,'balcony');
   gl.depthRange(.565,.704);
   for(const v of a.seats){
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tex[v.from.index]);
    gl.activeTexture(gl.TEXTURE0);
    uniform('previousTile',...v.from.tile);
    uniform('swing',...v.swing);uniform('body',...v.body);
    gl.bindTexture(gl.TEXTURE_2D,tex[v.index]);
    uniform('tile',...v.tile);
    uniform('pose',v.x,v.y,v.w,v.w);
    uniform('paper',...v.paper);uniform('angles',...v.angles);draw(3,'figure');
    if(v.model===1||v.model===2)draw(8,'pendant')
   }
   tablePose();gl.enable(gl.DEPTH_TEST);gl.depthRange(.21,.55);
   gl.bindTexture(gl.TEXTURE_2D,tex[10]);uniform('angles',a.dir,a.phase,a.spread,a.seats.length);
   draw(4,'desk');
   gl.clear(gl.DEPTH_BUFFER_BIT);
   gl.disable(gl.DEPTH_TEST);
   gl.uniform1i(u.mode,7);
   uniform('paper',w*.5,a.cy,a.rx,a.ry);
   for(const v of a.seats){
    gl.bindTexture(gl.TEXTURE_2D,tex[v.index]);
    uniform('tile',...v.tile);
    uniform('pose',v.x,v.edge-.03*v.w,v.w*1.035,v.w*.71);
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
