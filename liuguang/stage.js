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
  vec2 pt=uv-.5;
  float pool=exp(-4.8*sq((pt-vec2(.13,-.1)*lamp.xy)*vec2(1.35,1.8)));
  float cloth=smoothstep(.03,.15,b.g-b.r);
  float grainy=grain(gl_FragCoord.xy);
  float weave=sin(gl_FragCoord.x*2.44+gl_FragCoord.y*1.8)*.008;
  b=b*(.93+.15*pool)+(grainy*.043+weave)*cloth;
  b+=vec3(1.,.67,.27)*lamp.w*exp(-15.*sq((uv-vec2(.05,.30))*vec2(1.,1.2)));
  b+=vec3(.05,.115,.153)*exp(-22.*sq(uv-vec2(.72,.17)))*.33;
  b*=1.-.34*sq(pt*vec2(1.,1.41));
  colour=vec4(b,1.);return;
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
  b+=gloss*(.115+.46*foil)+warm*foil*(.09+.38*glint);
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
 const quad=data.length/4;
 for(let p of [[-.5,-.75],[.5,-.75],[.5,.75],[-.5,.75]])data.push(...p,0,1);
 q(quad,quad+1,quad+2,quad+3);
 return {v:new Float32Array(data),i:new Uint16Array(ix)}
}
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
  const u={};for(const id of ['pose','angles','paper','tile','lamp','mode','camera','paint','reversePrint'])u[id]=gl.getUniformLocation(p,id);
  const geometry=mesh();
  for(const [target,data] of [[gl.ARRAY_BUFFER,geometry.v],[gl.ELEMENT_ARRAY_BUFFER,geometry.i]]){
   gl.bindBuffer(target,watch(gl.createBuffer(),'deleteBuffer'));gl.bufferData(target,data,gl.STATIC_DRAW)
  }
  gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.vertexAttribPointer(1,1,gl.FLOAT,false,16,12);
  gl.uniform1i(u.paint,0);gl.uniform1i(u.reversePrint,1);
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
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,tex[4]);gl.activeTexture(gl.TEXTURE0);
  const count=geometry.i.length-6;
  const quad=()=>gl.drawElements(gl.TRIANGLES,6,gl.UNSIGNED_SHORT,count*2);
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
   gl.uniform1i(u.mode,0);quad()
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
   const order=1-(++idx)/100;
   gl.depthRange(order,order+.0095);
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
 const w=min(.986,ratio/(portrait?.51:1.4)),h=.976;
 return {index,w,h,x:(1-w)/2,y:(1-h)/2}
};
L.createStudio=studio;
})(globalThis.LG);
