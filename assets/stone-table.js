// 松月棋社 · 9/13/15 路共用。单位与棋盘逻辑一致，XY 为盘面，+Z 指向固定正交相机。
(function(root){
'use strict';
const {sin,cos,PI,min,max,abs,sqrt}=Math;
const D=1200, dome=.46;
function solids(segments=72,steps=36){
 const vertices=[],indices=[],ranges={};
 function vertex(x,y,z,nx,ny,nz){vertices.push(x,y,z,nx,ny,nz);return vertices.length/6-1}
 function quad(a,b,c,d){indices.push(a,b,c,a,c,d)}
 function group(name,build){
  const from=indices.length;build();ranges[name]=[indices.length-from,from*2]
 }
 group('wood',()=>{
  // Closed slab: faces joined by stepped, rounded bevels. Each ring has four sides.
  const rings=[[11,0,0,1],[8,0,0,1],[5.2,-.36,.23,.97],[2.8,-1.42,.55,.84],
   [.87,-3.85,.89,.45],[0,-6.7,1,0],[0,-91,1,0],[3,-95,.75,-.66],[8,-96,0,-1]];
  const sides=[[1,0,0,-1],[0,1,1,0],[-1,0,0,1],[0,-1,-1,0]];
  sides.forEach(([ax,ay,nx,ny])=>{
   let last;
   for(const [margin,z,s,c] of rings){
    const h=D/2-margin;
    const a=vertex(600+(nx-ax)*h,600+(ny-ay)*h,z,s*nx,s*ny,c);
    vertex(600+(nx+ax)*h,600+(ny+ay)*h,z,s*nx,s*ny,c);
    if(last!==undefined)quad(last,a,a+1,last+1);
    last=a
   }
  });
  for(const [m,z,d] of [[11,0,1],[8,-96,-1]]){
   const a=vertex(m,m,z,0,0,d);vertex(D-m,m,z,0,0,d);
   vertex(D-m,D-m,z,0,0,d);vertex(m,D-m,z,0,0,d);
   if(d>0)quad(a,a+1,a+2,a+3);else quad(a+3,a+2,a+1,a)
  }
 });
 group('shade',()=>{
  const i=vertex(-1,-1,0,0,0,1);vertex(1,-1,0,0,0,1);vertex(1,1,0,0,0,1);vertex(-1,1,0,0,0,1);
  quad(i,i+1,i+2,i+3)
 });
 group('stone',()=>{
  // Turn a continuous double-convex lens. Analytic meridian tangents give smooth normals.
  const top=vertex(0,0,dome,0,0,1);
  for(let j=1;j<steps;j++){
   const t=PI*j/steps,r=sin(t),v=cos(t);
   const f=dome+.027*r*r+.019*r**6,z=v*f;
   const slope=r*f-v*v*(.054*r+.114*r**5),len=Math.hypot(slope,v);
   for(let i=0;i<segments;i++){
    const a=2*PI*i/segments;
    vertex(r*cos(a),r*sin(a),z,slope*cos(a)/len,slope*sin(a)/len,v/len)
   }
  }
  const bottom=vertex(0,0,-dome,0,0,-1);
  for(let i=0;i<segments;i++){
   const a=top+1+i,b=top+1+(i+1)%segments;
   indices.push(top,a,b);
   for(let j=0;j<steps-2;j++){
    const p=a+j*segments,q=b+j*segments;
    quad(p,p+segments,q+segments,q)
   }
   indices.push(bottom,b+(steps-2)*segments,a+(steps-2)*segments)
  }
 });
 return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices),ranges}
}
const shared=`
precision highp float;
precision highp int;
uniform int pass;
uniform vec4 scene; // radius, grid step, cursor-light x/y
`;
const vs='#version 300 es\n'+shared+`
layout(location=0) in vec3 pt;
layout(location=1) in vec3 norm;
layout(location=2) in vec4 place; // board center, piece colour, height above board
layout(location=3) in vec4 pose;  // rotations about x/y, opacity, per stone phase
layout(location=4) in vec4 around; // nearest neighbours in -x,+x,-y,+y
out vec3 P;
out vec3 N;
out vec3 local;
flat out vec4 info;
flat out vec4 nearBy;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
 P=pt;N=norm;local=pt;
 info=vec4(place.z,place.w,pose.z,pose.w);nearBy=around;
 float r=scene.x;
 if(pass==2){
  vec2 d=pt.xy*(1.94+place.w*.72)+vec2(.56,.68)*place.w;
  P=vec3(place.xy+r*d,.07);
  local=vec3(d,0.);
 }else if(pass==3){
  vec3 q=pt;
  q.xy*=1.+min(place.w,1.6)*.09;
  mat2 a=rot(pose.x),b=rot(pose.y);
  q.yz=a*q.yz;q.xz=b*q.xz;N.yz=a*N.yz;N.xz=b*N.xz;
  float base=sqrt(.2116+.7884*(1.-pow(cos(pose.x)*cos(pose.y),2.)));
  P=vec3(place.xy,0.)+r*(q+vec3(0.,0.,base+place.w));
 }
 // Orthographic projection. Height has no influence on intersection coordinates.
 gl_Position=vec4(P.xy*vec2(1.,-1.)/600.+vec2(-1.,1.),-P.z/320.,1.);
}
`;
const fs='#version 300 es\n'+shared+`
in vec3 P;
in vec3 N;
in vec3 local;
flat in vec4 info;
flat in vec4 nearBy;
uniform sampler2D surface;
out vec4 outCol;
float sq(vec2 a){return dot(a,a);}
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1.,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y)-.5;
}
float spot(vec2 p,vec2 a){return exp(-sq(p/a));}
vec3 kaya(vec2 uv){
 // Cut along the grain: growth rings, short pores and broad variations below the finish.
 float x=uv.x,y=uv.y;
 float u=x+.014*noise(uv*vec2(4.,1.75))+.0032*noise(uv*vec2(13.,3.1))+.00086*noise(uv*vec2(55.,7.));
 float phase=93.*u+2.6*noise(vec2(u*9.,7.))+.44*noise(vec2(u*36.,.79*y));
 float h=.5+.5*cos(6.283185*phase);
 float hair=pow(h,12.)*(.69+.66*noise(vec2(74.*u,2.4*y)));
 float fiber=noise(vec2(u*630.,y*5.))+.57*noise(vec2(u*1410.,y*13.));
 float band=noise(vec2(u*39.,1.7*y))+.65*noise(vec2(u*16.,y*1.03));
 float late=noise(vec2(178.*u,2.81*y));
 float pore=noise(vec2(u*804.,y*86.));
 vec3 base=mix(vec3(.812,.504,.253),vec3(.887,.652,.414),.47+.72*band);
 base+=vec3(.78,.93,1.)*(.057*fiber+.051*late+.037*pore-.06*hair+.016*(hash(gl_FragCoord.xy)-.5));
 return base;
}
vec3 lacquer(vec2 uv){
 vec3 albedo=texture(surface,vec2(uv.x,1.-uv.y)).rgb;
 vec3 n=normalize(N);
 vec2 key=vec2(.24,.18)+scene.zw*.081;
 float w=spot(uv-key,vec2(.55,.602));
 float glow=spot(uv-key,vec2(.289,.434));
 float bounce=spot(uv-vec2(.84,1.01),vec2(.47,.53));
 float bevel=max(dot(n,normalize(vec3(-.61,-.95,.91))),0.);
 float glint=pow(max(0.,dot(n,normalize(vec3(-.23,-.36,1.)))),52.);
 vec3 c=albedo*(.865+.121*w+.093*bevel-.12*bounce);
 c+=glow*vec3(.107,.126,.138)*(.44+.56*albedo.r);
 c+=vec3(.08,.054,.023)*bounce;
 c+=vec3(1.,.838,.55)*glint*.33;
 float grazing=spot(uv-vec2(.022,.89),vec2(.415,.56));
 float side=uv.y+uv.x*.46;
 float pool=smoothstep(.24,.45,side)*(1.-smoothstep(.47,.68,side));
 c+=vec3(.032,.033,.041)*pool;
 c*=.956+.047*spot(uv-vec2(.69,.32),vec2(.49,.64));
 c*=1.-.106*pow(max(abs(uv.x-.5),abs(uv.y-.5))*2.,5.);
 
 c=mix(c,c*vec3(.91,.943,1.029)+vec3(.02,.03,.042),.82*grazing);
 c*=.65+.35*n.z;
 return c;
}
vec2 sun(vec2 uv){return vec2(-.454,-.569)+(scene.zw*.229-(uv-.5)*.264);}
vec3 glaze(){
 vec3 n=normalize(N),eye=vec3(0.,0.,1.),r=reflect(-eye,n);
 vec2 uv=P.xy/1200.;
 vec2 source=sun(uv);
 vec3 light=normalize(vec3(source,.83));
 float nl=max(0.,dot(n,light));
 vec3 h=normalize(light+eye);
 float graz=pow(1.-max(0.,n.z),3.);
 float seed=info.w;
 float white=step(1.5,info.x);
 float tilt=seed*4.4;
 vec2 grainSpace=mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*local.xy;
 float streak=grainSpace.x+.112*grainSpace.y*grainSpace.y+.017*noise(grainSpace*vec2(4.,2.));
 float shell=.56*noise(vec2(streak*37.,seed*9.))+.93*noise(vec2(streak*11.,seed))+.145*sin(streak*79.+seed);
 float band=pow(.5+.5*cos(streak*82.+2.1*noise(vec2(streak*7.,seed))+.203*grainSpace.y),7.);
 shell-=.61*band;
 float dust=(hash(floor(local.xy*158.)+seed)-.5)+noise(local.xy*39.+seed)*.51;

 // Soft key and two narrow side lights reflected by the curved surface.
 vec2 uvR=r.xy-light.xy;
 vec2 box=vec2(.845*uvR.x+.535*uvR.y,-.535*uvR.x+.845*uvR.y);
 float forward=smoothstep(.04,.59,r.z);
 float broad=spot(box,vec2(.415,.596))*forward;
 float sheen=spot(box,vec2(.171,.352))*forward;
 float strip=spot(box-vec2(-.03,.06),vec2(.045,.149))*forward;
 float hot=pow(max(0.,dot(n,h)),891.);
 vec2 softbox=abs(box-vec2(.004,.016));
 float area=(1.-smoothstep(.068,.147,softbox.x))*(1.-smoothstep(.134,.251,softbox.y))*forward;
 float split=1.-.74*exp(-pow(abs((box.y-.032)/.022),2.));
 float edge2=spot(r.xy-vec2(.58,-.68),vec2(.33,.16))*smoothstep(-.15,.44,r.z);
 float curve=spot(r.xy-vec2(.43,.86),vec2(.44,.155))*smoothstep(-.15,.36,-r.z);
 float rim=exp(-pow(abs(r.z+.418)*3.66,2.));
 float edge=spot(r.xy-vec2(.844,.105)+scene.zw*.072,vec2(.201,.44))*smoothstep(-.51,.39,r.z);
 float top=spot(r.xy-vec2(-.035,-.895),vec2(.44,.12))*smoothstep(-.54,.23,r.z);
 float warm=clamp(.5+.5*dot(n.xy,vec2(.64,.77)),0.,1.);
 float ground=smoothstep(.03,.85,-r.z);
 float attenuation=.44+.56*exp(-1.64*info.y);
 vec3 amber=vec3(1.,.628,.296);
 vec3 slate=vec3(.024,.025,.032)+vec3(.084,.085,.091)*nl+.013*dust;
 vec3 porcelain=vec3(.433,.419,.402)+vec3(.313,.322,.349)*nl+vec3(.254,.234,.222)*n.z;
 porcelain+=.026*shell+.009*dust+vec3(.0,.012,.038)*(1.-nl);
 vec3 c=mix(slate,porcelain,white);
 c*=1.-.142*ground;
 c*=1.-.14*smoothstep(.72,.956,length(local.xy))*(1.-white);
 c+=vec3(.119,.14,.185)*edge2*mix(1.,.45,white);
 c+=vec3(.112,.079,.05)*curve;
 c+=vec3(.50,.394,.265)*spot(r.xy-vec2(-.55,.76),vec2(.15,.107))*smoothstep(-.08,.27,-r.z)*mix(.81,.55,white);
 c+=vec3(.092,.079,.063)*white*rim;
 c+=amber*rim*(.079+.22*warm)*attenuation;
 c+=vec3(.164,.193,.227)*graz;
 vec3 reflection=(.243*broad+.128*sheen+.24*strip+.265*area*split)*vec3(.89,.932,1.);
 reflection+=vec3(1.,.931,.781)*(.49*hot+.147*top);
 reflection+=vec3(.58,.769,1.)*(.173*edge+.056*top);
 c+=reflection*mix(.913,.217,white);
 // Adjacent stones occlude the rim and tint a narrow reflection in it.
 vec4 dirs=max(vec4(-n.x,n.x,-n.y,n.y),0.);
 vec4 occupied=step(vec4(.5),nearBy);
 float a=dot(dirs*dirs*dirs*dirs,occupied)*attenuation;
 float mark=dot(pow(dirs,vec4(11.)),step(vec4(1.5),nearBy))*attenuation;
 c*=1.-a*(.25+.242*ground);
 c+=vec3(.231,.206,.175)*mark*(.34+rim)*(1.-white);
 c*=.934+.088*spot(uv-vec2(.25,.1),vec2(.67,.77));
 c+=vec3(.07,.064,.059)*white*spot(uv-vec2(.88,.7),vec2(.3,.67))*n.z;
 c*=1.-.115*smoothstep(.87,1.,length(local.xy))*(1.-rim);
 
 return c;
}
void main(){
 vec2 uv=P.xy/1200.;
 if(pass==0){
  vec4 ink=texture(surface,uv);
  outCol=vec4(mix(kaya(uv),ink.rgb,ink.a),1.);
 }else if(pass==1){
  outCol=vec4(lacquer(uv),1.);
 }else if(pass==2){
  float z=info.y;
  vec2 p=local.xy;
  vec2 shift=-sun((P.xy-scene.x*p)/1200.)*(.463+z*1.055);
  float d=length(p-shift);
  float blur=.218+.43*z;
  float penumbra=1.-smoothstep(.91-blur,1.14+blur,d);
  float occlusion=exp(-1.89*sq(p))*exp(-3.6*z);
  float alpha=min(.89,1.11*occlusion+.378*penumbra/(1.+z*.82)+.185*exp(-sq(p)*.81-3.*z));
  outCol=vec4(.119,.043,.021,alpha*info.z);
 }else outCol=vec4(glaze(),info.z);
}
`;
function renderer(canvas,side=canvas.width){
 const compact=side<900||(root.navigator?.deviceMemory||8)<=2;
 const gl=canvas.getContext('webgl2',{alpha:false,antialias:side<=1600&&!compact,depth:true,stencil:false,preserveDrawingBuffer:false});
 if(!gl)throw Error('WebGL 2');
 const program=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const shader=gl.createShader(type);
  gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(program,shader);gl.deleteShader(shader)
 }
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const u={};for(const name of ['pass','surface','scene'])u[name]=gl.getUniformLocation(program,name);
 gl.uniform1i(u.surface,0);
 const geom=compact?solids(48,22):solids(),vb=gl.createBuffer(),ib=gl.createBuffer(),instances=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,geom.vertices,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,geom.indices,gl.STATIC_DRAW);
 for(let i=0;i<2;i++){
  gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i)
 }
 gl.bindBuffer(gl.ARRAY_BUFFER,instances);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(12),gl.DYNAMIC_DRAW);
 for(let j=0;j<3;j++){
  gl.enableVertexAttribArray(j+2);gl.vertexAttribPointer(j+2,4,gl.FLOAT,false,48,j*16);gl.vertexAttribDivisor(j+2,1)
 }
 const texture=gl.createTexture();
 function bind(id){
  gl.bindTexture(gl.TEXTURE_2D,id);
  for(const dir of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,dir,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
 }
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.frontFace(gl.CW);
 gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 function render(pass,part,count=1){
  const [length,offset]=geom.ranges[part];
  gl.uniform1i(u.pass,pass);gl.drawElementsInstanced(gl.TRIANGLES,length,gl.UNSIGNED_SHORT,offset,count)
 }
 function reset(ink){
  const dim=ink.width;canvas.width=canvas.height=dim;
  if(gl.drawingBufferWidth!==dim||gl.drawingBufferHeight!==dim)throw Error('Insufficient framebuffer');
  gl.viewport(0,0,dim,dim);
  // Only the underlying grain and the ink are static. Cache them once per grid/resize.
  const labels=gl.createTexture();bind(labels);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,ink);
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);render(0,'wood');
  bind(texture);gl.copyTexImage2D(gl.TEXTURE_2D,0,gl.RGB,0,0,dim,dim,0);
  gl.deleteTexture(labels);
  if(gl.getError()!==gl.NO_ERROR)throw Error('Board material')
 }
 function draw(step,data,lx,ly){
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform4f(u.scene,step*.435,step,lx,ly);
  render(1,'wood');
  if(!data.length)return;
  const count=data.length/12;
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.DYNAMIC_DRAW);
  gl.enable(gl.BLEND);gl.depthMask(false);render(2,'shade',count);
  gl.depthMask(true);gl.enable(gl.CULL_FACE);render(3,'stone',count);
  gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND)
 }
 function suspend(){
  canvas.width=canvas.height=1;
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
 }
 return {reset,draw,suspend}
}
// 以棋子半径为单位。触盘后绕接触点左右摇摆，振幅和反弹高度分别衰减。
const contact=100,settled=535;
function landing(ms,seed){
 const t=max(0,ms-contact)*.001,fall=1-min(1,max(0,ms)/contact)**2;
 const axis=seed*2*PI+.32*t,fade=max(0,1-t/.435);
 const rock=(.24*cos(40*t)-.25*sin(40*t))*Math.exp(-5.8*t)*fade;
 const angle=.18*fall+rock;
 const rebound=t<.075 ? .083*4*(t/.075)*(1-t/.075) : 0;
 return [fall*1.38+rebound,angle*cos(axis),angle*sin(axis)]
}
function poseAt(k,x,y,m,start,now,anchored){
 const seed=((k*919+113)%197)/197;
 const [h,ax,ay]=start===undefined?[0,0,0]:landing(now-start,seed);
 // 围棋把光源与棋子姿态分开，落子和剧烈晃动仍走原来的物理轨迹。
 const dx=m.x-m.weight*(x/600-1),dy=m.y-m.weight*(y/600-1);
 const scale=anchored?0:(1+.09*(seed-.5))/max(1,Math.hypot(dx,dy));
 const u=dx*scale,v=dy*scale;
 const lift=m.lift*(.9+.18*seed),drift=.96+.08*seed;
 let rx=ax-.13*v+m.tip*cos(seed*2*PI),ry=ay-.13*u+m.tip*sin(seed*2*PI);
 const tilt=max(1,Math.hypot(rx,ry)/.69);
 rx/=tilt;ry/=tilt;
 const slideX=.155*u+drift*m.sx+.44*ay;
 const slideY=.155*v+drift*m.sy+.44*ax-.25*h-.19*lift;
 // 即使落子与大幅晃动重叠，棋心也不越过相邻交叉点的中线。
 const bound=max(1,Math.hypot(slideX,slideY)/.98);
 return {seed,z:h+lift,rx,ry,dx:slideX/bound,dy:slideY/bound}
}
function pack(items,board,n){
 const data=new Float32Array(items.length*12);
 let j=0;
 const reflect=k=>board[k]===1||board[k]===2?board[k]:0;
 for(const {k,x,y,p,a,pose} of items){
  const u=k%n,seed=pose?.seed??((k*919+113)%197)/197;
  data.set([x,y,p,pose?.z||0,pose?.rx||0,pose?.ry||0,a,seed,
   u?reflect(k-1):0,u<n-1?reflect(k+1):0,reflect(k-n),reflect(k+n)],j);
  j+=12
 }
 return data
}
// Canvas 降级时，投影缩短的方向与三维镜片的倾角一致。保留原棋子纹理。
function flat(ctx,x,y,r,pose){
 const {z,rx,ry}=pose;
 ctx.save();
 if(z>.025){
  ctx.fillStyle='rgba(64,28,4,'+(.31/(1+z))+')';
  ctx.beginPath();ctx.ellipse(x+r*(.19+.48*z),y+r*(.23+.58*z),r*.94,r*.89,0,0,PI*2);ctx.fill()
 }
 const angle=Math.atan2(rx,ry),scale=1+min(z,1.6)*.09;
 ctx.translate(x,y);ctx.rotate(angle);
 ctx.scale(scale*sqrt(1-.79*sin(Math.hypot(rx,ry))**2),scale);
 ctx.rotate(-angle);ctx.translate(-x,-y)
}
// 只观察已经提交的棋谱。预览、AI 试算、重绘、读档和悔棋均不触发碰撞。
function mount(board,layer,repaint,enabled,getAudio,notify,{anchored=false}={}){
 const reduce=root.matchMedia('(prefers-reduced-motion: reduce)');
 const falls=new Map(),sound=root.createStoneSound?.(getAudio);
 let driver=null,failed=!layer,live=false,dim=0,n=0,step=1,job=0,key='',items=[];
 let owner=null,last=null,count=0,state=[],now=0,frame,dirty=true;
 const visible=()=>!document.hidden&&!root.songyueBoss?.hidden;
 const motion=()=>visible()&&!reduce.matches&&enabled();
 const input=root.createStoneMotion?.(board,()=>{dirty=true;schedule()},notify,anchored)
  ||{enable(){},frame:()=>({x:0,y:0,weight:0,sx:0,sy:0,lift:0,tip:0})};
 function schedule(){
  if(!job&&owner&&visible())job=requestAnimationFrame(()=>{job=0;if(owner&&visible())repaint()})
 }
 function show(on){
  if(live===on)return;
  live=on;layer.hidden=!on;
  board.classList.toggle('hasModel',on)
 }
 function stop(){
  if(job)cancelAnimationFrame(job);
  job=0;falls.clear();key='';dirty=true;
  input.enable(false);sound?.stop()
 }
 function disable(error){
  const wasLive=live;show(false);failed=true;driver=null;dim=0;
  if(error)console.warn('3D 棋盘无法启用，使用高清平面绘制',error.message);
  if(wasLive)schedule()
 }
 layer?.addEventListener('webglcontextlost',event=>{event.preventDefault();disable()});
 layer?.addEventListener('webglcontextrestored',()=>{failed=false;schedule()});
 function align(){
  const pad=getComputedStyle(board.parentElement),style=layer.style;
  style.left=pad.paddingLeft;style.top=pad.paddingTop;
  style.width='calc(100% - '+pad.paddingLeft+' - '+pad.paddingRight+')';
  style.height='calc(100% - '+pad.paddingTop+' - '+pad.paddingBottom+')'
 }
 root.addEventListener('resize',()=>{if(live)align()},{passive:true});
 function settle(){stop();schedule()}
 document.addEventListener('visibilitychange',settle);
 root.addEventListener('pagehide',stop);
 root.addEventListener('pageshow',()=>{if(owner)schedule()});
 document.addEventListener('songyue-effects',settle);
 reduce.addEventListener?.('change',settle);
 root.songyueBoss?.subscribe(settle);
 function observe(game,animate){
  const log=game.log[0],next=game.b;
  if(owner!==game){
   stop();owner=game
  }else if(log===last&&count===game.log.length)return;
  else if(log&&game.log.length===count+1&&visible()){
   const placed=[...new Set(game.last)].filter(k=>
    (next[k]===1||next[k]===2)&&next[k]!==state[k]);
   placed.forEach((k,i)=>{
    const delay=i*55;
    if(animate)falls.set(k,now+delay);
    sound?.strike(next[k],(animate?contact:0)+delay,k,placed.length)
   });
  }else{falls.clear();sound?.stop()}
  state=next.slice();last=log;count=game.log.length;dirty=true
 }
 return {
  begin(ink,size,spacing,game){
   now=performance.now();
   const animate=motion();
   observe(game,animate);input.enable(animate);
   if(!animate)falls.clear();
   for(const [k,t] of falls)if(now-t>=settled||!state[k])falls.delete(k);
   frame=input.frame(now);
   // 每次触盘混音一次，不随帧率或棋子数重复播放。仅统计已落盘的实子。
   if(anchored&&frame.impact){
    let black=0,white=0;
    for(const p of state){if(p===1)black++;else if(p===2)white++}
    if(black+white)sound?.rattle?.(black,white,frame.impact)
   }
   if(falls.size||frame.moving)schedule();
   if(failed)return false;
   try{
    if(!driver)driver=renderer(layer,ink.width);
    if(dim!==ink.width||n!==size||!live){
     align();driver.reset(ink);n=size;dim=ink.width;step=spacing;show(true);dirty=true
    }
    items=[];return true
   }catch(error){disable(error);return false}
  },
  pose(k,x,y,p,a){
   if(a<.99||state[k]!==p)return null;
   const follow=!anchored&&(frame.x||frame.y||frame.weight);
   if(!(follow||frame.lift||frame.tip||frame.sx||frame.sy||falls.has(k)))return null;
   return poseAt(k,x,y,frame,falls.get(k),now,anchored)
  },
  flat,
  // 平面模式下保留原纹理，只在轮廓内部叠加移动的反光和背光。
  light(ctx,x,y,r,p){
   const u=frame.x,v=frame.y;
   if(!anchored||!(u||v))return;
   const strength=min(1,Math.hypot(u,v));
   ctx.save();
   ctx.translate(x,y);ctx.scale(r,r);
   ctx.globalAlpha*=strength;
   ctx.beginPath();ctx.arc(0,0,.982,0,PI*2);
   const shadow=ctx.createLinearGradient(-u,-v,u,v);
   shadow.addColorStop(0,p===1?'#070c1670':'#372e273f');
   shadow.addColorStop(.58,'#14203600');
   shadow.addColorStop(1,'#fff4da2e');
   ctx.fillStyle=shadow;ctx.fill();
   const a=-.26+.36*u,b=-.31+.33*v;
   const spot=ctx.createRadialGradient(a,b,0,a,b,.43);
   spot.addColorStop(0,p===1?'#fffdf1ae':'#fffffff2');
   spot.addColorStop(.32,'#ecf5ff4d');spot.addColorStop(1,'#e2efff00');
   ctx.fillStyle=spot;ctx.fill();ctx.restore()
  },
  add(k,x,y,p,a,pose){items.push({k,x,y,p,a,pose})},
  finish(){
   if(!live)return;
   const nextKey=falls.size||frame.moving?null:items.map(v=>v.k+'-'+v.p+'-'+v.a).join('|');
   if(!dirty&&nextKey===key&&!falls.size&&!frame.moving)return;
   key=nextKey;dirty=!!(falls.size||frame.moving);
   try{driver.draw(step,pack(items,state,n),frame.x,frame.y)}
   catch(error){disable(error)}
  },
  silence(){sound?.stop()},
  release(){
   stop();show(false);dim=n=0;owner=last=null;count=0;state=[];items=[];
   if(driver)driver.suspend()
  }
 }
}
root.SongStoneTable={mount,solids,renderer,pack,landing};
})(globalThis);
