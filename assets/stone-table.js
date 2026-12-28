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
  vec2 d=pt.xy*(1.94+place.w*.63)+vec2(.56,.68)*place.w;
  P=vec3(place.xy+r*d,.07);
  local=vec3(d,0.);
 }else if(pass==3){
  vec3 q=pt;
  mat2 a=rot(pose.x),b=rot(pose.y);
  q.yz=a*q.yz;q.xz=b*q.xz;N.yz=a*N.yz;N.xz=b*N.xz;
  float base=.46+.79*dot(pose.xy,pose.xy);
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
// Free fall, damped contacts and residual rotation. Distances in stone radii.
function landing(ms,seed){
 if(ms>=392)return [0,0,0];
 const t=max(0,ms*.001),flight=.192,gravity=2*1.98/(flight*flight);
 let height=0,angle=0;
 if(t<flight){
  const f=t/flight;
  height=.5*gravity*(flight*flight-t*t);
  angle=.352*(1-f*f)+.075
 }else{
  let d=t-flight,v=gravity*flight*.225;
  for(let i=0;i<3;i++){
   if(d<=2*v/gravity){height=v*d-.5*gravity*d*d;break}
   d-=2*v/gravity;v*=.225
  }
  angle=.075*cos(54*(t-flight))*Math.exp(-18*(t-flight))*max(0,1-(t-flight)/.2)
 }
 const spin=seed*6.283+.51*t;
 return [max(0,height),angle*cos(spin),angle*sin(spin)]
}
function pack(items,board,n,falls,now){
 const data=new Float32Array(items.length*12);
 let j=0;
 const reflect=k=>board[k]===1||board[k]===2?board[k]:0;
 for(const {k,x,y,p,a} of items){
  const u=k%n,seed=((k*919+113)%197)/197;
  const started=falls.get(k);
  const [z,rx,ry]=started==null||a<.99?[0,0,0]:landing(now-started,seed);
  data.set([x,y,p,z,rx,ry,a,seed,u?reflect(k-1):0,u<n-1?reflect(k+1):0,reflect(k-n),reflect(k+n)],j);
  j+=12
 }
 return data
}
// Both games send only visible stones to this layer. No animation writes to game state.
function mount(board,layer,repaint,enabled){
 if(!layer)return null;
 let driver,failed=false,live=false,dim=0,n=0,step=1,job=0,key='',items=[];
 let owner=null,last=null,previous=[],state=[],lx=0,ly=0,tx=0,ty=0,stamp=0;
 const falls=new Map(),reduce=root.matchMedia?.('(prefers-reduced-motion: reduce)');
 const motion=()=>!reduce?.matches&&!document.hidden&&!root.songyueBoss?.hidden&&enabled();
 function show(on){
  if(live===on)return;
  live=on;layer.hidden=!on;
  board.classList.toggle('hasModel',on);
 }
 function stop(){
  if(job)cancelAnimationFrame(job);
  job=0;falls.clear();key='';stamp=0;lx=ly=tx=ty=0
 }
 function disable(error){
  const visible=live;show(false);stop();failed=true;driver=null;dim=0;
  if(error)console.warn('3D 棋盘无法启用，使用高清平面绘制',error.message);
  if(visible)requestAnimationFrame(()=>{if(!live)repaint()})
 }
 layer.addEventListener('webglcontextlost',event=>{event.preventDefault();disable()});
 layer.addEventListener('webglcontextrestored',()=>{failed=false;repaint()});
 function schedule(){if(!job&&live)job=requestAnimationFrame(()=>{job=0;if(live)render(performance.now())})}
 function render(now){
  if(!motion()){falls.clear();lx=tx=ly=ty=0}
  const mix=1-Math.exp(-min(80,max(1,now-(stamp||now-16)))/77);
  stamp=now;
  lx+=(tx-lx)*mix;ly+=(ty-ly)*mix;
  if(abs(tx-lx)+abs(ty-ly)<.008){lx=tx;ly=ty}
  for(const [k,t] of falls)if(now-t>=392)falls.delete(k);
  try{driver.draw(step,pack(items,state,n,falls,now),lx,ly)}
  catch(error){disable(error);return}
  if(falls.size||tx!==lx||ty!==ly)schedule()
 }
 function aim(e){
  if(!live||!motion())return;
  if(e.type==='pointerleave'||e.type==='pointercancel'||e.type==='pointerup'&&e.pointerType!=='mouse')tx=ty=0;
  else{
   const rect=board.getBoundingClientRect();
   if(!rect.width||!rect.height)return;
   tx=min(1,max(-1,2*(e.clientX-rect.left)/rect.width-1));
   ty=min(1,max(-1,2*(e.clientY-rect.top)/rect.height-1))
  }
  schedule()
 }
 for(const event of ['pointermove','pointerdown','pointerup','pointerleave','pointercancel'])board.addEventListener(event,aim,{passive:true});
 function settle(){
  if(!live)return;
  stop();if(!document.hidden)render(performance.now())
 }
 document.addEventListener('visibilitychange',settle);
 root.songyueBoss?.subscribe(covered=>{if(!covered)settle();else stop()});
 function align(){
  const pad=getComputedStyle(board.parentElement);
  const style=layer.style;
  style.left=pad.paddingLeft;style.top=pad.paddingTop;
  style.width='calc(100% - '+pad.paddingLeft+' - '+pad.paddingRight+')';
  style.height='calc(100% - '+pad.paddingTop+' - '+pad.paddingBottom+')'
 }
 root.addEventListener('resize',()=>{if(live)align()},{passive:true});
 return {
  begin(ink,size,spacing){
   if(failed)return false;
   try{
    if(!driver)driver=renderer(layer,ink.width);
    if(dim!==ink.width||n!==size||!live){
     stop();align();driver.reset(ink);n=size;dim=ink.width;step=spacing;show(true)
    }
    items=[];return true
   }catch(error){disable(error);return false}
  },
  add(k,x,y,p,a){items.push({k,x,y,p,a})},
  finish(game){
   if(!live)return;
   const now=performance.now(),log=game.log[0],next=game.b;
   if(owner!==game){stop();previous=[]}
   else if(log!==last){
    falls.clear();
    if(log&&motion()){
     let wait=0;
     for(const k of game.last){
      if((next[k]===1||next[k]===2)&&next[k]!==previous[k]&&!falls.has(k)){
       falls.set(k,now+wait);wait=min(90,wait+36)
      }
     }
    }
   }
   const nextKey=items.map(v=>v.k+'-'+v.p+'-'+v.a).join('|');
   const changed=nextKey!==key||log!==last||owner!==game;
   previous=next.slice();owner=game;last=log;key=nextKey;state=previous;
   if(changed||falls.size||!stamp)render(now)
  },
  release(){
   stop();show(false);dim=n=0;owner=last=null;state=previous=[];items=[];
   if(driver)driver.suspend()
  }
 }
}
root.SongStoneTable={mount,solids,renderer,pack,landing};
})(globalThis);
