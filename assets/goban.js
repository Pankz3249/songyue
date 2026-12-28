// 3D 围棋。用同一组相机参数投影棋盘、求交点和绘制标记。局面归游戏逻辑所有。
(function(root){
'use strict';
const {sqrt,min,max,hypot,cos,sin}=Math;
function camera(aspect,mode,n){
 const wide=mode==='garden'&&aspect>1.14;
 const pitch=mode==='top'?.999:wide?.65:.886;
 const level=sqrt(1-pitch*pitch),dist=mode==='top'?30:wide?5.6:7.5;
 const scale=mode==='top'?.473:wide?min(.445,aspect*.342):.447;
 const mid=mode==='top'?.498:wide?.550:.477;
 const pitchData=[pitch,level,dist,scale],step=1.76/(n-1),radius=step*.456;
 function project(x,z,y=0){
  const f=scale/(1-(pitch*y+level*z)/dist);
  return [.5+x*f/aspect,mid+(pitch*z-level*y)*f]
 }
 function point(k,height=0){
  return project((k%n-(n-1)/2)*step,(Math.floor(k/n)-(n-1)/2)*step,height)
 }
 function cell(u,v){
  const y=(v-mid)/scale,z=y/(pitch+y*level/dist),x=(u-.5)*aspect*(1-level*z/dist)/scale;
  const i=Math.round((x+.88)/step),j=Math.round((z+.88)/step);
  if(i<0||j<0||i>=n||j>=n)return -1;
  return j*n+i||0
 }
 return {point,project,cell,step,mid,pitchData,radius,wide,aspect,n}
}
const common=`
precision highp float;
precision highp int;
uniform vec4 cam; // sine, cosine, camera distance, projection scale
uniform vec4 vp;  // pixel dimensions, optical center, grid interval
uniform int pass;
vec2 project(vec3 p){
 float f=cam.w/(1.-dot(p.yz,cam.xy)/cam.z);
 return vec2(.5,vp.z)+vec2(p.x*vp.y/vp.x,dot(p.yz,vec2(-cam.y,cam.x)))*f;
}
`;
const vs='#version 300 es\n'+common+`
uniform vec4 men[248]; // xyz center, signed radius
flat out vec4 stone;
void main(){
 vec2 square=vec2((gl_VertexID==1||gl_VertexID==2||gl_VertexID==4)?1.:-1.,
   (gl_VertexID==2||gl_VertexID==4||gl_VertexID==5)?1.:-1.);
 vec2 pos=square;
 stone=vec4(0.);
 if(pass!=0){
  stone=men[gl_InstanceID];
  float r=abs(stone.w);
  bool onGrid=r>.055;
  float air=onGrid?max(0.,stone.y-.49*r):0.;
  float pad=pass==1?2.55*r+air*.73:1.27*r;
  vec3 center=stone.xyz;
  if(pass==1)center+=vec3(air*.38,-air,air*.35);
  float depth=1.-dot(center.yz,cam.xy)/cam.z;
  pos=(project(center)-.5)*vec2(2.,-2.)+square*pad*2.*cam.w*vec2(vp.y/vp.x,1.)/depth;
 }
 gl_Position=vec4(pos,0.,1.);
}`;
const fs='#version 300 es\n'+common+`
uniform sampler2D room;
uniform int garden;
flat in vec4 stone;
out vec4 frag;
const vec3 sun=vec3(-.600,.693,-.400);
const vec3 amber=vec3(1.,.77,.53);
const float base=-.205;
float hash(vec2 p){
 vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
 a+=dot(a,a.yzx+33.33);
 return fract((a.x+a.y)*a.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float sq(vec2 a){return dot(a,a);}
float bed(vec2 p){return max(abs(p.x),abs(p.y));}
float stripe(float d,float width,float aa){return 1.-smoothstep(width-aa,width+aa,d);}
float spec(vec3 n,vec3 v,vec3 l,float power){return pow(max(dot(n,normalize(v+l)),0.),power);}
float depth(vec3 p){return .52-.185*dot(p.yz,cam.xy);}
vec3 reflected(vec3 r,float rough){
 vec2 st=vec2(.5+.49*r.x,.23-.36*r.y+.14*r.z);
 return textureLod(room,clamp(st,.006,.994),rough).rgb;
}
vec3 wood(vec2 p){
 float j=noise(p*vec2(8.,2.6));
 float a=p.x+.016*sin(p.y*3.+p.x*4.)+.007*j+.002*noise(p*vec2(31.,7.));
 float b=noise(vec2(a*260.,p.y*5.));
 float line=pow(.5+.5*sin(451.*a+3.*b),7.);
 float light=noise(vec2(a*49.,p.y*.78));
 float k=.65*j+.35*light;
 return mix(vec3(.81,.516,.281),vec3(1.,.779,.495),k)+.044*(b-.5)-.043*line;
}
float dapples(vec2 p){
 float n=noise(p*3.7)*.51+noise(p*8.)*.31+noise(p*15.)*.18;
 return (.56+.44*sin(p.x*4.-p.y*1.8))*smoothstep(.42,.72,n);
}
vec3 board(vec3 p,vec3 v,bool top,vec2 pixel){
 vec2 st=p.xz;
 float edge=bed(st);
 float shade=dapples(st);
 if(!top){
  vec2 uv=abs(p.x)>.9999?vec2(p.z,p.y):p.xy;
  vec3 b=wood(uv*vec2(1.,2.));
  b*=mix(vec3(.43,.33,.27),vec3(.77,.65,.61),smoothstep(-.228,.01,p.y));
  b+=.045*noise(uv*54.)+.019*sin(p.y*590.+3.*noise(uv*32.));
  b+=.08*exp(-abs(p.y+.007)*300.);
  return b;
 }
 vec3 c=wood(st);
 float horizontal=1.-smoothstep(.0,.019,1.-edge);
 vec3 n=normalize(vec3(sign(p.x)*smoothstep(.981,1.,abs(p.x)),1.,sign(p.z)*smoothstep(.981,1.,abs(p.z))));
 vec2 id=round(st/vp.w),diff=abs(st-id*vp.w);
 vec2 aa=vec2(1.,1./cam.x)/(vp.y*cam.w);
 float lines=max(stripe(diff.x,.0021,aa.x*.67),stripe(diff.y,.0021,aa.y*.67))*stripe(edge,.881,aa.y*.6);
 float stars=0.;
 vec2 a=abs(id);
 if(vp.w>.18){
  if((a.x==2.&&a.y==2.)||length(a)==0.)stars=stripe(length(diff),.0135,.0017);
 }else if((a.x==0.||a.x==4.)&&(a.y==0.||a.y==4.))stars=stripe(length(diff),.012,.0018);
 c=mix(c,vec3(.137,.076,.036),max(lines,stars));
 c*=vec3(1.,.986,.964)*(.985-.19*shade-.105*smoothstep(.57,1.33,st.x-.41*st.y));
 float glow=exp(-sq((st-vec2(-.61,-.56))*vec2(2.2,1.3)));
 c+=vec3(1.,.85,.66)*glow*.127;
 c+=vec3(.78,.86,1.)*.12*exp(-sq((st-vec2(.56,-.64))*vec2(2.9,1.7)));
 c+=reflected(reflect(-v,n),3.)*.056;
 c=mix(c,c*.75+amber*.33*max(0.,dot(n,sun))+.41*spec(n,v,sun,38.),horizontal);
 c+=.12*exp(-abs(edge-.986)*470.);
 return c;
}
// Ray against ellipsoid, with world-space normals at the hit point.
vec2 roots(vec3 o,vec3 d,vec3 pos,vec3 axes){
 vec3 a=(o-pos)/axes,b=d/axes;
 float q=dot(b,b),s=dot(a,b),delta=s*s-q*(dot(a,a)-1.);
 if(delta<0.)return vec2(100.);
 float k=sqrt(delta);
 return vec2((-s-k)/q,(-s+k)/q);
}
vec3 bowl(vec3 p,vec3 n,vec3 v,float rim,float seed){
 float a=atan(p.z,p.x),y=p.y;
 vec2 uv=vec2(a*12.+sin(y*15.+a)*.4+seed,y*5.);
 float grain=noise(uv)+.23*noise(uv*3.8)+.19*noise(uv*9.);
 vec3 b=mix(vec3(.117,.039,.017),vec3(.59,.309,.134),grain*.83);
 b*=.65+.39*max(dot(sun,n),0.)+.19*sin(15.*y);
 b+=spec(n,v,sun,26.)*.3*amber+spec(n,v,sun,210.)*.38;
 b+=reflected(reflect(-v,n),3.)*(.08+.18*pow(1.-abs(dot(n,v)),4.));
 b+=vec3(.24,.14,.09)*rim;
 return b*smoothstep(-.205,-.112,y);
}
void main(){
 vec2 uv=gl_FragCoord.xy/vp.xy;uv.y=1.-uv.y;
 vec2 q=(uv-vec2(.5,vp.z))*vec2(vp.x/vp.y,1.)/cam.w;
 vec3 eye=vec3(0.,cam.z*cam.x,cam.z*cam.y);
 vec3 d=vec3(q.x,-q.y*cam.y,q.y*cam.x)-eye;
 vec3 v=normalize(-d);
 float dust=(hash(gl_FragCoord.xy)-.5)*.016;
 if(pass==0){
  vec2 back=uv;
  back.y=uv.y<.322?uv.y*1.32:.425+(uv.y-.322)*.847;
  back.x=(back.x-.5)*min(1.,vp.x/vp.y*.607)+.5;
  if(garden==0)back.y=.48+.52*uv.y;
  vec3 col=texture(room,back).rgb;
  float dep=.999;
  vec3 floorP=eye+d*((base-eye.y)/d.y);
  float edge=bed(floorP.xz-vec2(.071,.065))-1.;
  col*=.99-.41*exp(-max(edge,0.)*27.)-.22*(1.-smoothstep(.0,.093,edge));
  col*=1.-.29*sq(uv-.5);
  vec3 p=eye+d*(-eye.y/d.y);
  if(bed(p.xz)<=1.){
   col=board(p,v,true,uv);dep=depth(p);
  }else{
   vec3 lo=(vec3(-1.,base,-1.)-eye)/d,hi=(vec3(1.,0.,1.)-eye)/d;
   vec3 nearT=min(lo,hi),farT=max(lo,hi);
   float t=max(max(nearT.x,nearT.y),nearT.z);
   if(t<min(min(farT.x,farT.y),farT.z)){
    p=eye+t*d;col=board(p,v,false,uv);dep=depth(p);
   }
  }
  if(garden==1&&abs(uv.x-.5)>.19){
   float side=sign(uv.x-.5);
   vec3 c=vec3(side*1.36,.015,side*.235+.145);
   vec3 axes=vec3(.31,.247,.31);
   vec2 f=floorP.xz-c.xz-vec2(.064,.056);
   if(dep>.98)col*=1.-.76*exp(-sq(f)*10.3)-.17*exp(-sq(f)*4.);
   vec2 h=roots(eye,d,c,axes);
   float rim=.14,ty=(rim-eye.y)/d.y;
   vec3 m=eye+ty*d-c;
   if(h.x<8.){
    vec3 w=eye+h.x*d,off=w-c;
    if(w.y<=rim&&w.y>=base){
     col=bowl(off,normalize(off/(axes*axes)),v,0.,side);dep=depth(w);
    }else if(w.y>rim&&length(m.xz)<.269){
     if(length(m.xz)>.239){
      col=bowl(m,vec3(0,1,0),v,.75,side);dep=depth(eye+ty*d);
     }else{
      col=vec3(.105,.044,.023);
      dep=depth(eye+ty*d)-.00001+.025;
     }
    }
   }
  }
  frag=vec4(col+dust,1.);gl_FragDepth=dep;return;
 }
 vec3 c=stone.xyz;
 float r=abs(stone.w);
 bool grid=r>.055;
 if(pass==1){
  float top=grid?.0004:.109;
  float height=max(0.,c.y-r*.49-top);
  vec3 p=eye+d*((top-eye.y)/d.y);
  vec2 distance=(p.xz-c.xz)/r;
  float ao=.56*exp(-2.2*sq(distance))*exp(-29.*height);
  vec2 off=distance-vec2(.34,.28)*(1.+height/r);
  float l=length(off*vec2(.92,1.));
  float blur=.25+height/r*.35;
  float penumbra=(1.-smoothstep(.83-blur,1.04+blur,l))*.375/(1.+height*7.);
  float a=clamp(ao+penumbra+.16*exp(-sq(distance)*.72-height*9.),0.,.86);
  if(a<.004)discard;
  frag=vec4(.062,.028,.02,a);gl_FragDepth=depth(p);return;
 }
 vec3 axes=r*vec3(1.,.49,1.);
 vec2 hits=roots(eye,d,c,axes);
 if(hits.x>5.)discard;
 vec3 p=eye+d*hits.x,off=(p-c)/axes;
 vec3 n=normalize(off/vec3(1.,.49,1.));
 vec3 reflectRay=reflect(-v,n);
 float fresnel=pow(1.-max(0.,dot(n,v)),3.);
 float diff=clamp(dot(n,sun),0.,1.);
 float amb=clamp(n.y*.5+.5,0.,1.);
 vec3 env=reflected(reflectRay,2.95);
 float seed=hash(c.xz);
 float glaze=spec(n,v,sun,56.)*.41+spec(n,v,sun,550.)*.48;
 vec2 w=reflectRay.xy;
 float door=smoothstep(.53,.84,-reflectRay.z)*stripe(abs(w.x-.15),.48,.12)*stripe(abs(w.y-.36),.27,.09);
 door*=smoothstep(.013,.026,abs(fract(w.x*4.)-.5));
 float rim=spec(n,v,normalize(vec3(.83,.28,-.69)),22.);
 vec3 color;
 if(stone.w<0.){
  color=vec3(.012,.012,.02)+vec3(.076,.077,.099)*amb*amb;
  color+=.048*diff+env*(.061+.14*fresnel)+vec3(.089,.104,.14)*door;
  color+=amber*glaze+vec3(.118,.135,.21)*rim;
 }else{
  vec2 pp=off.xz;
  float pearl=sin(dot(pp,vec2(cos(seed*6.),sin(seed*6.)))*64.+off.y*6.)*.009;
  color=vec3(.55,.529,.516)+vec3(.285,.286,.32)*amb+.132*diff+pearl;
  color+=.36*glaze+.11*rim+vec3(.025,.026,.047)*door;
 }
 color=mix(color,vec3(.51,.276,.114),.29*(1.-amb));
 color*=.77+.23*smoothstep(-.5,.5,off.y);
 if(!grid)color*=.75+.25*smoothstep(.082,.155,c.y);
 if(grid)color*=1.-.105*dapples(p.xz);
 frag=vec4(color+dust,1.);gl_FragDepth=depth(p);
}`;
function stones(c,b,drop){
 const list=[];
 if(c.wide)for(const side of [-1,1]){
  for(let l=0;l<4;l++){
   const count=[1,6,12,17][l];
   for(let j=0;j<count;j++){
    const a=j*2*Math.PI/count+1.3*l+side*.72,d=l*.067+.0036*cos(j*17+l*18+side);
    const h=.155+.037*(1-l/3)+.01*sin(j*19+l);
    list.push(side*1.36+cos(a)*d,h,side*.235+.145+sin(a)*d,side*(.0348+.0018*cos(j*13+l*8)))
   }
  }
 }
 for(let k=0;k<b.length;k++)if(b[k]){
  const x=k%c.n*c.step-.88,z=Math.floor(k/c.n)*c.step-.88;
  const above=drop&&drop[k]||0;
  list.push(x,c.radius*.49+above,z,b[k]===1?-c.radius:c.radius)
 }
 return new Float32Array(list)
}
// Free fall from rest, then two collisions with a restitution coefficient of .19.
function lift(ms,r){
 const t=max(0,ms)*.001,flight=.188,g=2*r*2.45/(flight*flight);
 if(t<flight)return .5*g*(flight*flight-t*t);
 let elapsed=t-flight,v=g*flight*.19;
 for(let i=0;i<2;i++){
  const span=2*v/g;
  if(elapsed<span)return v*elapsed-.5*g*elapsed*elapsed;
  elapsed-=span;v*=.19
 }
 return 0
}
function renderer(surface,photo,failed){
 const gl=surface.getContext('webgl2',{antialias:false,alpha:false,depth:true,stencil:false,preserveDrawingBuffer:false});
 if(!gl)throw Error('WebGL 2');
 const prog=gl.createProgram();
 for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
  const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
  gl.attachShader(prog,shader);gl.deleteShader(shader)
 }
 gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
 gl.useProgram(prog);
 const u={};for(const id of ['cam','vp','garden','pass','room','men[0]'])u[id]=gl.getUniformLocation(prog,id);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,photo);
 gl.generateMipmap(gl.TEXTURE_2D);
 if(gl.getError()!==gl.NO_ERROR)throw Error('Garden texture');
 gl.uniform1i(u.room,0);
 surface.addEventListener('webglcontextlost',e=>{e.preventDefault();failed()});
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
 return function draw(c,b,drop){
  const w=surface.width,h=surface.height;
  gl.viewport(0,0,w,h);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.uniform4f(u.cam,...c.pitchData);
  gl.uniform4f(u.vp,w,h,c.mid,c.step);
  gl.uniform1i(u.garden,c.wide?1:0);
  const v=stones(c,b,drop);
  if(v.length)gl.uniform4fv(u['men[0]'],v);
  gl.uniform1i(u.pass,0);gl.drawArraysInstanced(gl.TRIANGLES,0,6,1);
  if(v.length){
   gl.uniform1i(u.pass,1);gl.enable(gl.BLEND);gl.depthMask(false);
   gl.drawArraysInstanced(gl.TRIANGLES,0,6,v.length/4);
   gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(u.pass,2);
   gl.drawArraysInstanced(gl.TRIANGLES,0,6,v.length/4)
  }
 }
}
root.SongGoban={camera,renderer,lift,stones};
})(globalThis);
