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
uniform vec4 joints,hold,trunk,balance;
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
  bool pendant=mode==8;
  vec2 p=pendant?swing.zw:a.xy;
  float signArm=sign(hold.x-.5);
  float lower=smoothstep(trunk.y-.14,trunk.w,p.y);
  float upper=1.-smoothstep(trunk.y-.19,trunk.y+.11,p.y);
  float head=1.-smoothstep(joints.y-.036,joints.y+.068,p.y);
  float farSide=signArm*(p.x-joints.x);
  // Attach the fan to the holding arm, keeping the jaw and collar outside its weights.
  vec2 offset=(p-hold.xy)*vec2(1.,.83);
  float armGap=abs(hold.x-joints.x);
  float gripZone=1.-smoothstep(.085,.171,length(offset));
  float elbow=smoothstep(armGap*.39,armGap*.92,farSide)*(1.-smoothstep(joints.w-.102,joints.w+.052,p.y));
  float gate=smoothstep(.057,.115,signArm*(p.x-paper.x));
  elbow=max(elbow,gripZone)*gate;
  if(paper.w<.5){
   elbow=max(elbow,1.-smoothstep(.06,.27,length(offset)))*smoothstep(.18,.337,p.y);
  }
  float extension=angles.w*elbow*(paper.w<.5?.38:.65);
  float wrist=elbow*(1.-smoothstep(hold.w-.029,hold.w+.096,p.y));
  head*=1.-elbow;
  float tail=(1.-elbow)*smoothstep(joints.y-.08,trunk.y+.08,p.y)*smoothstep(.074,.214,abs(p.x-joints.x));
  vec3 q=vec3(p,pendant?.131:a.z);
  // Wrist, elbow, then the shoulder chain. Pivot points are in bind space.
  vec3 grip=vec3(hold.zw,.154);
  q-=grip;
  q.xy=turn(signArm*body.z*wrist*.52)*q.xy;
  q.yz=turn(body.z*wrist*.60)*q.yz;
  q+=grip;
  vec3 pivot=vec3(joints.zw,.072);
  q-=pivot;
  q.yz=turn(-extension*.47)*q.yz;
  q.xz=turn(signArm*extension*.27)*q.xz;
  q.xy=turn(signArm*extension*.17)*q.xy;
  q+=pivot;
  q.y+=.073*extension;
  vec3 neck=vec3(joints.xy,.034);
  q-=neck;
  q.xz=turn(angles.x*.78*head)*q.xz;
  q.yz=turn(angles.y*.72*head)*q.yz;
  q.xy=turn(angles.z*head)*q.xy;q+=neck;
  q.x+=tail*body.w*.163;
  q.z+=tail*body.w*.088;
  // Counter-rotation of pelvis and ribcage. The seated pivot stays below the belt.
  vec3 hinge=vec3(trunk.zw,0.);
  q-=hinge;
  q.xy=turn(balance.x*(.35+.65*lower))*q.xy;
  q.xz=turn(-balance.y*.57*lower)*q.xz;
  q+=hinge;
  vec3 waist=vec3(trunk.xy,.008);
  q-=waist;
  q.yz=turn(-body.x*upper*.78)*q.yz;
  q.xz=turn((body.y+balance.y)*upper*.78)*q.xz;
  q.xy=turn((body.y*.29-balance.x*1.35)*upper)*q.xy;
  q+=waist;
  if(pendant){
   vec3 bob=.59*a;
   bob.xy=turn(swing.x)*bob.xy;
   bob.yz=turn(swing.y)*bob.yz;
   q+=bob;
  }
  q.xy-=.5;
  // Weak perspective for a telephoto portrait. Use the true deformed surface for lighting.
  float d=1.-.058*q.z;
  vec2 pixel=pose.xy+q.xy*pose.zw/d;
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
uniform vec4 balance;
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
  vec3 n=normalize(cross(dFdx(pos),dFdy(pos)));
  if(art.a<.052||any(lessThan(uv,vec2(.001)))||any(greaterThan(uv,vec2(.999))))discard;
  if(n.z<0.)n=-n;
  // Expression atlas. Feather inside the cheek, leaving the hair, jaw and collar intact.
  vec2 d=(uv-previousTile.xy)*previousTile.z;
  vec2 dx=dFdx(d)/vec2(7.,2.),dy=dFdy(d)/vec2(7.,2.);
  if(paper.z>.001&&dot(d,d)<.17){
   vec2 st=vec2((paper.w+.5+d.x)/7.,(previousTile.w+.5+d.y)*.5);
   vec3 smile=textureGrad(previousPose,st,dx,dy).rgb;
   float mask=1.-smoothstep(.65,1.,length(d*vec2(3.66,3.30)));
   art.rgb=mix(art.rgb,smile,paper.z*mask);
  }
  vec3 key=normalize(vec3(-.61+lamp.x*.76,-.47+lamp.y*.25,.76));
  vec3 halfDir=normalize(key+vec3(0.,0.,1.));
  float edge=pow(clamp(1.-n.z,0.,1.),2.);
  float warm=max(dot(n,key),0.);
  float cloth=float(side==2.||side==3.||side==6.||side==7.);
  float sheen=cloth*smoothstep(.26,.41,uv.y);
  vec3 b=art.rgb*(vec3(.96,.974,.99)+vec3(.096,.069,.054)*warm);
  // Brushed silk gives an elongated highlight in the direction of the weave.
  vec3 delta=n-halfDir;
  float ribbon=exp(-dot(delta*delta,vec3(34.,7.,13.)));
  float bright=smoothstep(.28,.78,max(art.r,max(art.g,art.b)));
  vec3 silk=mix(art.rgb,vec3(1.,.918,.806),.33);
  b+=sheen*silk*(.05+.091*bright)*ribbon;
  b+=edge*vec3(.082,.054,.031)*warm;
  b*=1.-balance.w*smoothstep(.57,.93,uv.y);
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
 castRig.forEach((r,i)=>batch('figure'+i,()=>skinAvatar(r,i,grid)));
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
 if(data.length/4>65535)throw Error('Model index overflow');
 return {ranges,cards,v:new Float32Array(data),i:new Uint16Array(ix)}
}
// 每个座位保存独立的角度、角速度和剩余时间。动画结束时关节仍会继续减速。
const rigs=new WeakMap();
const limit=(x,a,b)=>min(b,max(a,x));
function ramp(x,a,b){
 const q=limit((x-a)/(b-a),0,1);return q*q*q*(q*(6*q-15)+10)
}
const pulse=(p,on,peak,hold,end)=>ramp(p,on,peak)*(1-ramp(p,hold,end));
// 模型坐标以造型稿的高度为单位。每人独立设定发际、颈、左右肩、腰、髋和指节。
// 手臂的关节顺序为肩、肘、腕、掌心、指尖。持牌臂排在前面。
const castRig=[
 {scale:916,cx:282,dy:15,face:[248,110,95,107],nose:[303,141],neck:[259,210],bust:[294,357,146],waist:[320,553,109],hip:[301,745,163],
  arm:[[386,311],[481,521],[444,393],[451,319],[430,269]],off:[[134,310],[175,512],[335,380],[397,303],[431,273]],cards:[430,242,72],ear:[209,149]},
 {scale:728,cx:280,dy:15,face:[285,110,76,89],nose:[314,149],neck:[291,203],bust:[348,305,85],waist:[353,412,58],hip:[302,569,117],
  arm:[[371,259],[454,393],[464,277],[458,202],[439,180]],off:[[237,243],[209,383],[131,544],[99,608],[76,671]],cards:[442,154,52],ear:[251,158]},
 {scale:728,cx:280,dy:15,face:[306,104,82,92],nose:[272,139],neck:[322,201],bust:[342,316,92],waist:[325,415,61],hip:[264,573,124],
  arm:[[242,239],[161,378],[119,295],[117,204],[130,174]],off:[[402,274],[409,411],[445,550],[481,618],[507,681]],cards:[122,161,55],ear:[352,136]},
 {scale:728,cx:280,dy:15,face:[276,98,83,88],nose:[308,139],neck:[248,193],bust:[221,319,97],waist:[240,421,61],hip:[296,570,132],
  arm:[[334,255],[375,394],[442,279],[453,192],[438,158]],off:[[152,281],[147,411],[98,571],[60,634],[49,691]],cards:[447,139,54],ear:[227,129]},
 {scale:916,cx:300,dy:15,face:[282,109,99,109],nose:[310,151],neck:[277,206],bust:[296,354,143],waist:[323,526,120],hip:[315,702,167],
  arm:[[393,335],[480,520],[483,357],[477,274],[459,228]],off:[[122,299],[69,552],[179,655],[237,689],[289,675]],cards:[470,204,70],ear:[232,129]},
 {scale:728,cx:280,dy:15,face:[280,103,82,91],nose:[242,140],neck:[303,200],bust:[343,321,93],waist:[326,419,64],hip:[268,572,130],
  arm:[[215,251],[170,394],[106,285],[96,209],[119,174]],off:[[401,279],[412,413],[448,549],[487,615],[510,681]],cards:[103,163,55],ear:[327,126]},
 {scale:916,cx:300,dy:15,face:[279,108,98,107],nose:[249,140],neck:[303,212],bust:[322,360,152],waist:[349,552,115],hip:[315,724,173],
  arm:[[187,328],[100,531],[104,387],[106,324],[133,270]],off:[[464,339],[498,532],[509,678],[486,737],[465,767]],cards:[113,240,70],ear:[351,131]}
];
const at=(r,p)=>[.5+(p[0]-r.cx)/r.scale,(p[1]+r.dy)/r.scale];
const isSilk=m=>m===1||m===2||m===3||m===5;
function avatarMesh(r,model,grid){
 const S=r.scale,F=isSilk(model),sgn=r.cards[0]>r.cx?1:-1;
 const [hx,hy,rx,ry]=r.face,[nx,ny]=r.neck,[cx,cy,cw]=r.bust,[wx,wy,ww]=r.waist,[px,py,pw]=r.hip;
 const point=(x,y,z,part)=>[.5+(x-r.cx)/S,(y+r.dy)/S,z/S,part];
 // Closed elliptical sections, with per-ring roll and variable radii. Taper to poles at both ends.
 function loft(part,rows,slices=24,steps=3){
  grid(slices,(rows.length-1)*steps,(u,v,i,j)=>{
   const k=min(rows.length-2,Math.floor(j/steps)),t=j/steps-k;
   function curve(c){
    const a=rows[max(0,k-1)][c]||0,b=rows[k][c]||0,d=rows[k+1][c]||0,e=rows[min(rows.length-1,k+2)][c]||0;
    return b+.5*t*((d-a)+t*(2*a-5*b+4*d-e+t*(3*b-3*d+e-a)))
   }
   const tilt=curve(5),dx=max(0,curve(3))*cos(u*2*PI);
   const x=curve(0)+dx*cos(tilt),y=curve(1)+dx*sin(tilt);
   let z=curve(2)+max(0,curve(4))*sin(u*2*PI);
   if(part===5&&z>0){  // Nose bridge, cheeks and shallow eye sockets.
    const a=(x-r.nose[0])/rx,b=(y-r.nose[1])/ry;
    z+=rx*(.176*Math.exp(-a*a*56-b*b*19)+.058*Math.exp(-b*b*11-a*a*2));
   }
   return point(x,y,z,part)
  })
 }
 const roll=Math.atan2(r.off[0][1]-r.arm[0][1],r.off[0][0]-r.arm[0][0]);
 const tilt=Math.atan(Math.tan(roll));
 loft(2,[[wx,wy-ww*.34,-6,0,0],[wx,wy,-4,ww,ww*.84,-tilt],[px*.39+wx*.61,wy+(py-wy)*.36,1,pw*.77,pw*.63,-tilt],[px,py,0,pw,pw*.74,-tilt],[px,S*.93,0,pw*.92,pw*.65],[px,S*1.08,0,pw*.82,pw*.55],[px,S*1.19,0,0,0]]);
 const sy=(r.arm[0][1]+r.off[0][1])/2,sx=(r.arm[0][0]+r.off[0][0])/2,sw=abs(r.arm[0][0]-r.off[0][0])*.57;
 loft(3,[[nx,ny-10,0,0,0],[sx,sy-17,0,sw,sw*.55,tilt],[cx,cy,5,cw,cw*.92,tilt*.5],[cx*.54+wx*.46,cy*.54+wy*.46,1,ww*1.13,ww*1.05],[wx,wy,0,ww,ww*.82,-tilt],[wx,wy+ww*.49,-8,0,0]],32,5);
 loft(4,[[hx,hy+ry*.38,0,0,0],[nx,ny-17,5,rx*.45,rx*.47],[nx,ny+17,2,rx*.47,rx*.46],[sx,sy+24,-4,rx*.72,rx*.4],[sx,sy+59,0,0,0]],18,2);
 loft(5,[[0,-1.09,0,0],[0,-.87,.63,.76],[0,-.52,.95,.98],[0,0,.99,1],[.023,.41,.9,.96],[.082,.72,.68,.74],[.20,.93,.36,.43],[.23,1.01,0,0]].map(([x,y,w,d])=>[hx+x*sgn*rx,hy+y*ry,rx*.22,rx*w,rx*d]),32,4);
 function limb(part,a,b,z1,z2,r1,r2){
  const dx=b[0]-a[0],dy=b[1]-a[1],ang=Math.atan2(-dx,dy);
  const section=(t,d)=>[a[0]+dx*t,a[1]+dy*t,z1+t*(z2-z1),d,d*.94,ang];
  loft(part,[section(-.12,0),section(0,r1*.92),section(.29,r1),section(.94,r2),section(1.09,r2*.7),section(1.17,0)],16,2)
 }
 for(const action of [false,true]){
  const [a,b,d,e,f]=action?r.arm:r.off,rad=F?33:58;
  const raised=action||model===0,z=raised?S*.165:S*.078;
  limb(6,a,b,0,z*.43,rad*1.15,rad*.87);
  limb(7,b,d,z*.43,z,rad,rad*.62);
  limb(8,d,e,z,z*1.16,rad*.57,rad*.87);
  limb(8,e,f,z*1.16,z*1.24,rad*.83,rad*.41)
 }
 const [x,y,w]=r.cards;
 // Shallow arc at the grip keeps the printed fan rigid as the wrist turns.
 grid(12,5,(u,v)=>point(x+(u*2-1)*w*1.13,y+(v-.5)*w*1.67,S*.18-10*(u*2-1)**2+(1-v)*4,9));
}
const faceCenters=[[292,136],[309,145],[280,136],[301,133],[307,142],[251,136],[252,134]];
function bindings(model){
 const r=castRig[model],v=p=>at(r,p);
 return {trunk:[...v(r.waist),...v(r.hip)],joints:[...v(r.neck),...v(r.arm[1])],
   hold:[...v(r.cards),...v(r.arm[2])],faceUV:[...v(faceCenters[model]),r.scale/192]}
}
const bones=castRig.map((_,i)=>bindings(i));
function poseFrame(model,pose){
 const female=isSilk(model),i=(female?[1,2,3,5]:[0,4,6]).indexOf(model);
 const step=female?.5:1/3;
 const tile=female?[(i%2)*step,Math.floor(i/2)*step,step,step]:[i*step,0,step,1];
 const r=castRig[model];
 return {index:female?7:8,tile,pose,grip:bones[model].hold[0],pin:at(r,r.ear)}
}
// Merge the front surfaces of the closed anatomical parts once in bind space. A shared
// boundary avoids projecting the same fingers onto the sleeve beneath the moving hand.
function skinAvatar(r,model,grid){
 const nx=74,ny=89,stride=nx+1,N=stride*(ny+1);
 const z=new Float32Array(N),part=new Uint8Array(N);
 const grip=at(r,r.cards),face=at(r,r.face);
 const neck=at(r,r.neck),elbow=at(r,r.arm[1]),sgn=Math.sign(grip[0]-.5);
 function ramp(t){t=min(1,max(0,t));return t*t*(3-2*t)}
 for(let j=0;j<N;j++){
  const x=j%stride/nx,y=Math.floor(j/stride)/ny;
  const d=max(abs(x-grip[0]),abs(y-grip[1])*.85);
  const collar=ramp((.18-Math.hypot(x-face[0],y-face[1]))/.094);
  const glove=ramp((.153-d)/.056);
  const fabric=ramp((sgn*(x-neck[0])-.087)/.096)*ramp((elbow[1]+.05-y)/.25);
  z[j]=-.046+.012*sin(x*28+y*7)+.056*collar;
  z[j]+=fabric*(.13-z[j]);z[j]+=glove*(.185-z[j]);part[j]=1
 }
 function cover(a,b,c){
  const x=a[0],y=a[1],dx=b[0]-x,dy=b[1]-y,ex=c[0]-x,ey=c[1]-y;
  const det=dx*ey-ex*dy;
  if(abs(det)<1e-7)return;
  const right=min(nx,Math.floor(max(x,b[0],c[0]))),bot=min(ny,Math.floor(max(y,b[1],c[1])));
  for(let j=max(0,Math.ceil(min(y,b[1],c[1])));j<=bot;j++){
   for(let i=max(0,Math.ceil(min(x,b[0],c[0])));i<=right;i++){
    const u=((i-x)*ey-(j-y)*ex)/det,v=((j-y)*dx-(i-x)*dy)/det;
    if(u<0||v<0||u+v>1)continue;
    let depth=a[2]*(1-u-v)+b[2]*u+c[2]*v;
    const k=j*stride+i;
    if(depth>z[k]){z[k]=depth;part[k]=a[3]}
   }
  }
 }
 avatarMesh(r,model,(w,h,sample)=>{
  const row=Array(w+1);
  for(let j=0;j<=h;j++){
   let prev;
   for(let i=0;i<=w;i++){
    const p=sample(i/w,j/h,i,j);
    p[0]*=nx;p[1]*=ny;
    if(i&&j){cover(prev,row[i],p);cover(prev,p,row[i-1])}
    prev=row[i];row[i]=p
   }
  }
 });
 // Relax seam normals, retaining creases, face profile and raised fingers.
 const smooth=new Float32Array(z);
 for(let n=0;n<5;n++){
  for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){
   const k=j*stride+i;
   smooth[k]=(z[k]*2+z[k-1]+z[k+1]+z[k-stride]+z[k+stride])/6
  }
  z.set(smooth)
 }
 grid(nx,ny,(u,v,i,j)=>{
  const k=j*stride+i;return [u,v,z[k],part[k]]
 })
}
function motion(s,t,slot,model,f,beat,pose,role,surprise,happy,cue=s.fx){
 let group=rigs.get(s);
 if(!group)rigs.set(s,group=[]);
 const rest=poseFrame(model,0),key=s.view+'_'+model+'_'+(s.g?.players.length||0);
 const still={balance:[0,0,0,.14],angles:[0,0,0,0],body:[0,0,0,0],swing:[0,0,0,0],from:rest,to:rest,mix:1};
 if(!s.fxOn){group[slot]=null;return still}
 let r=group[slot];
 if(!r||r.key!==key||t<r.t||t-r.t>350){
  group[slot]=r={key,t,remain:0,x:new Float64Array(12),v:new Float64Array(12),from:rest,to:rest,changed:t-160}
 }
 if(r.to.pose!==pose){r.from=r.to;r.to=poseFrame(model,pose);r.changed=t}
 const dt=1/120,{x,v}=r;
 r.remain+=min(.1,(t-r.t)/1000);r.t=t;
 const p=cue?.progress||0,event=cue?.ev,active=event?.kind==='play';
 const speed=1/(cue?.duration||(event?.got?.length?820:650));
 const freq=[15.5,17,16,18,23,26,29,12.5,17,13.5,10,14];
 const damp=[.83,.82,.7,.73,.76,.72,.67,.48,.31,.42,.87,.82];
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
  joint(10,direction*(.019*release-.014*recoil+.009*laugh)+.004*breath);
  joint(11,direction*(.06*release-.032*recoil)+.013*breath-.012*v[10]);
  joint(9,limit(-.184*v[2]-.103*v[0],-.39,.39));
 }
 return {balance:[x[10],x[11],0,.14],angles:[x[3],x[2],x[4],x[5]],body:[x[0],x[1],x[6],x[7]],swing:[x[8],x[9],0,0],
  from:r.from,to:r.to,mix:ramp(t-r.changed,0,108)}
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

  if(role&&progress<.085)pose=0;
  const rig=motion(s,t,slot,model,f,beat,pose,role,surprise,happy);
  const {angles,body,from,to,mix,swing,balance}=rig;
  const {index,tile}=to;
  const interpolate=(a,b)=>a+(b-a)*mix;
  for(let i=0;i<2;i++)swing[i+2]=interpolate(from.pin[i],to.pin[i]);
  const x=w*.5+f*w*(n===2?.237:n===3?.316:n===4?.351:n<=5?.382:.416);
  const nx=abs(x-w*.5)/width;
  // Solve the far intersection of the projected tabletop at this seat.
  const z=(.302*nx*nx-Math.sqrt(max(0,1-nx*nx*(1-.302*.302))))/(1+.302*.302*nx*nx);
  const edge=cy+z*ry/(1-.302*z);
  const span=n<=2?.621:n===3?.44:n===4?.344:(compact?1.37:1.28)/n;
  const headroom=portrait?(compact?53:66):min(h*.094,73);
  const show=portrait&&n>=4?.84:.718;
  const size=min((edge-headroom)/show,w*span,h*(portrait?.362:.48));
  const y=edge-size*(show-.5);
  const hx=at(castRig[model],castRig[model].face)[0];
  const px=interpolate(from.grip,to.grip);
  const paper=[hx,px,mix,model];
  const base=namesafe(g.players[slot]);
  seats.push({x,y,w:size,slot,edge,tile,index,pose:to.pose,model,angles,paper,body,swing,balance,from,cardY:bones[model].hold[1],name:base})
 }
 let wave=t*.000092*(g?g.dir:1);
 if(ev?.kind==='play'&&L.rank(ev.id)===11)wave+=g.dir*.75*sin(PI*s.fx.progress);
 return {cy,ry,rx:width,far,seats,phase:wave,dir:g?.dir||1,spread:spread*2}
}
function namesafe(p){return p.name}
L.theater=layout;
// 画册只从大厅打开，复用牌桌的骨架、贴图和动作，演示不会消耗手牌。
L.cast=[1,2,0,3,4,5,6].map((model,i)=>{
 const r=castRig[model],frame=poseFrame(model,0);
 return {model,...frame,face:at(r,r.face),name:['云绮','绯雪','墨临','青焰','霁川','紫宸','珀言'][i],
  detail:['孔雀青  ·  珍珠白缎','朱砂红  ·  雪狐绒边','曜石黑  ·  鎏金肩甲','翡翠绿  ·  金叶绣纹','深海蓝  ·  银丝披肩','鸢尾紫  ·  蝉翼纱袖','象牙白  ·  赤金织锦'][i]}
});
function portrait(w,h,s,t){
 const wide=w/h>=1.09,model=L.cast[s.actor||0].model;
 const size=wide?min(w*.83,h*1.045):min(w*1.33,(h-96)*1.075);
 const x=wide?w*.308:w*.5,y=(wide?0:h>w*1.76?max(h*.17,h-(s.fxOn?136:92)-size*.977):max(42,(h-171-size*.91)*.65))+size*.5;
 const act=s.fxOn?s.demo:null,p=act?(t-act.start)/1460:2;
 const test=p>=0&&p<1?act.kind:null,role=test==='play',happy=test==='smile',shock=test==='shock';
 const pose=role&&p<.74?3:happy&&p>.26&&p<.86?1:shock&&p>.23&&p<.81?2:0;
 const cue=test?{progress:p,duration:1460,ev:{kind:'play'}}:null;
 const rig=motion(s,t,0,model,0,0,pose,role,shock,happy,cue);
 const {angles,body,from,to,mix,swing,balance}=rig;
 const {index,tile}=to;
 if(s.fxOn){
  body[1]+=.042*(s.lookX||0);
  angles[0]+=.05*(s.lookX||0);angles[1]+=.036*(s.lookY||0);
 }
 swing[2]=to.pin[0];swing[3]=to.pin[1];balance[3]=.035;
 const paper=[L.cast[s.actor||0].face[0],to.grip,mix,model];
 return {x,y,w:size,slot:0,tile,index,pose:to.pose,model,angles,paper,body,swing,from,balance}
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
  const u={};for(const id of ['pose','angles','paper','tile','lamp','mode','camera','paint','reversePrint','sky','swing','body','previousPose','previousTile','joints','hold','trunk','balance'])u[id]=gl.getUniformLocation(p,id);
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
   for(const v of focus?[focus]:a.seats){
    gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tex[9]);
    gl.activeTexture(gl.TEXTURE0);
    const b=bones[v.model],face=p=>p===1||p===2?p:0;
    const cur=face(v.pose),last=face(v.from.pose);
    const opacity=cur?(cur===last?1:v.paper[2]):last?1-v.paper[2]:0;
    uniform('joints',...b.joints);uniform('trunk',...b.trunk);uniform('hold',...b.hold);
    uniform('balance',...v.balance);
    uniform('previousTile',...b.faceUV,(cur||last||1)-1);
    uniform('swing',...v.swing);uniform('body',...v.body);
    gl.bindTexture(gl.TEXTURE_2D,tex[v.index]);
    uniform('tile',...v.tile);
    uniform('pose',v.x,v.y,v.w,v.w);
    uniform('paper',v.paper[0],v.paper[1],opacity,v.model);uniform('angles',...v.angles);draw(3,'figure'+v.model);
    if(isSilk(v.model))draw(8,'pendant')
   }
   if(focus){
    // Let a real double-sided sample card leave the grip, then fall past the lens.
    if(s.demo?.kind==='play'){
     const p=(t-s.demo.start-345)/878;
     if(p>=0&&p<1){
      const [x,y]=bones[focus.model].hold,dir=Math.sign(x-.5);
      const span=focus.w,turn=ramp(p,.06,.84);
      const sx=focus.x+span*(x-.5+dir*.073*sin(p*PI*1.38));
      const sy=focus.y+span*(y-.45-.17*p+1.54*p*p);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      card([31,77,6,52,81,42,19][focus.model],sx,sy,span*(.061+.186*turn),dir*(.3-.97*p),
       {kind:'air',bend:.055,lift:.39+.68*turn,pitch:.11+.51*p,yaw:PI*(1-turn)})
     }
    }
    return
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
