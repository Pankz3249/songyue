// 角色共用一个着色器。只有第一次出场时才创建该角色的顶点、索引缓冲。
(function(L){
'use strict';
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec2 texCoord;
layout(location=2) in vec4 joints;
layout(location=3) in vec4 weights;
uniform mat4 bones[34];
uniform vec4 origin;
uniform vec4 frame;
out vec2 uv;
out vec3 world;
void main(){
 ivec4 j=ivec4(joints);
 vec4 p=vec4(position*(1./16.),1.);
 vec3 v=(weights.x*(bones[j.x]*p)+weights.y*(bones[j.y]*p)+
         weights.z*(bones[j.z]*p)+weights.w*(bones[j.w]*p)).xyz;
 world=v;
 uv=texCoord;
 vec2 px=origin.xy+(v.xy-vec2(512.,768.))*origin.z;
 gl_Position=vec4(px/frame.xy*vec2(2.,-2.)+vec2(-1.,1.),-v.z/640.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec2 uv;
in vec3 world;
uniform sampler2D paint;
uniform vec4 origin;
uniform vec4 frame;
uniform sampler2D expression;
uniform vec4 eyes;  // 绑定姿态中的眼睛中点和双眼向量
uniform vec4 mouth; // 嘴唇相对于双眼中心的坐标、表情权重、眨眼
uniform vec4 still;
uniform vec4 acting;
uniform vec4 offsets;
uniform int actorId;
vec3 readFace(vec4 cell,vec2 bias,vec2 xy,float lod){
 // 眼距、嘴角高度和头部角度逐张标定，贴图随蒙皮移动。
 vec2 q=vec2(xy.x*cell.z+xy.y*bias.x,xy.y*cell.w+xy.x*bias.y);
 vec2 st=cell.xy+q;
 return textureLod(expression,st/vec2(1536.,1024.),max(0.,lod+log2(cell.z/length(eyes.zw)))).rgb;
}
vec3 expressionAt(vec2 px,vec3 original,float lod){
 // 新礼服的静态面妆直接取自主画稿，只有表演时才采样眼唇。
 bool gown=actorId==1||actorId==2||actorId==3||actorId==5;
 if(gown&&mouth.z<.001)return original;
 vec2 forward=normalize(eyes.zw);
 vec2 rel=px-eyes.xy;
 vec2 q=vec2(dot(rel,forward),dot(rel,vec2(-forward.y,forward.x)));
 q.y/=mouth.y;
 q.x=(q.x-q.y*mouth.x)/length(eyes.zw);
 float upper=length(vec2(q.x*.99,(q.y+.046)*1.74));
 float lower=length(vec2(q.x*1.52,(q.y-.88)*1.42));
 float middle=length(vec2(q.x*1.20,(q.y-.36)*1.32));
 float mask=1.-smoothstep(.655,.98,min(min(upper,lower),middle));
 // 紫宸的月牙和眉弓由底图与眉骨驱动，换眼神时不叠第二层眉饰。
 if(actorId==5)mask*=smoothstep(-.265,-.125,q.y);
 if(mask<.001)return original;
 vec3 a=gown?original:readFace(still,offsets.xy,q,lod);
 vec3 b=readFace(acting,offsets.zw,q,lod);
 if(gown){
  // 只在五官范围过渡，保留原画的脸型、雀斑、额饰和面颊光影。
  vec2 eye=vec2((abs(q.x)-.49)*2.42,(q.y+.065)*2.68);
  vec2 lip=vec2(q.x*1.61,(q.y-.99)*2.18);
  float features=1.-smoothstep(.65,1.13,min(length(eye),length(lip)));
  mask*=features;
  vec3 baseTone=textureLod(paint,px/vec2(1024.,1536.),max(4.5,lod)).rgb;
  vec3 atlasTone=readFace(still,offsets.xy,q,4.5);
  b=clamp(b+clamp(baseTone-atlasTone,vec3(-.12),vec3(.12))*.72,0.,1.);
 }
 float phase=mouth.z*mix(1.,1.-smoothstep(.14,.42,q.y),mouth.w);
 // 转换眼部时缩短交叉淡化，减少瞳孔重影，嘴角保持较慢过渡。
 float eyeBand=1.-smoothstep(.14,.35,abs(q.y));
 float teeth=actorId==2 ? smoothstep(.60,.85,q.y)*(1.-smoothstep(.36,.56,abs(q.x))) : 0.;
 vec3 ink=mix(a,b,mix(phase,smoothstep(.28,.72,phase),max(eyeBand,.82*teeth)));
 return mix(original,ink,mask);
}
out vec4 colour;
void main(){
 // 避免掠射角下的细小三角形采到整张贴图的平均色。
 // 原点的 w 分量为每个纹素在实际帧缓冲上覆盖的像素宽度。
 float lod=-log2(max(.0001,origin.w))-.36;
 vec4 c=textureLod(paint,uv,max(0.,lod));
 vec4 soft=textureLod(paint,uv,max(0.,lod)+1.);
 c.rgb=clamp(c.rgb+.23*clamp(c.rgb-soft.rgb,vec3(-.21),vec3(.21))*smoothstep(.82,.99,soft.a),0.,1.);
 c.rgb=expressionAt(uv*vec2(1024.,1536.),c.rgb,lod);
 vec3 n=cross(dFdy(world),dFdx(world));
 n=normalize(n+vec3(0.,0.,.0001));
 if(c.a<.075)discard;
 vec3 key=normalize(vec3(-.42+frame.z*.45,-.49+.27*frame.w,.84));
 float light=clamp(dot(n,key),-.35,1.);
 float shine=pow(max(dot(n,normalize(key+vec3(0.,0.,1.))),0.),24.);
 float edge=pow(1.-clamp(n.z,0.,1.),2.);
 float mask=smoothstep(.32,.93,max(max(c.r,c.g),c.b));
 vec3 rgb=c.rgb*(.957+.062*light)+vec3(1.,.92,.74)*shine*(.009+.025*mask)
          +vec3(.023,.045,.065)*edge;
 colour=vec4(rgb,c.a);
}`;
// 每列分别为双眼中心 x 与 y、眼距、眼唇间距、唇中点横移、双眼高差，单位为各 512 格内的像素。
const landmarks=[
 [[272,166,186,193,6,-6],[272,166,186,187,6,-6],[274,173,183,194,15,-16],[272,170,186,186,6,-4],[279,150,187,188,5,-6],[277,155,186,198,4,-4]],
 [[269,124,210,237,7,-4],[271,124,210,234,6,-4],[269,125,211,237,5,-4],[270,148,210,213,6,-3],[270,124,209,239,5,-3],[271,122,210,258,5,-4]],
 [[265,139,211,236,5,-1],[265,140,211,228,8,-1],[264,140,211,236,6,-1],[265,158,210,212,6,-1],[265,135,211,228,8,-2],[265,136,211,255,5,-2]],
 [[263,148,222,244,5,-3],[263,148,222,236,4,-3],[263,149,222,243,5,-3],[263,171,222,218,7,-2],[263,144,222,245,6,-2],[263,137,222,267,5,-2]],
 [[275,195,184,195,7,-2],[275,195,184,188,7,-2],[275,201,184,194,10,-8],[275,208,184,175,7,-3],[276,187,184,178,11,-9],[275,188,184,202,7,-4]],
 [[282,198,175,177,2,0],[282,198,175,172,2,0],[282,198,175,177,2,0],[282,210,175,162,2,0],[282,189,175,175,2,0],[282,190,173,184,2,0]],
 [[279,173,181,191,6,-9],[279,173,181,183,6,-8],[275,171,181,194,15,-20],[279,185,181,168,6,-9],[280,165,182,178,6,-17],[276,164,181,196,7,-9]]
];
function bindFace(gl,u,v){
 const r=L.actors[v.model],[[a,b],[c,d]]=r.eyes;
 const X=(a+c)*.5,Y=(b+d)*.5,dx=c-a,dy=d-b,len=Math.hypot(dx,dy);
 const x=r.lip[0]-X,y=r.lip[1]-Y,k=v.face||0;
 gl.uniform4f(u.eyes,X,Y,dx,dy);
 gl.uniform1i(u.actorId,v.model);
 gl.uniform4f(u.mouth,(x*dx+y*dy)/len,(y*dx-x*dy)/len,v.mix||0,v.blink?1:0);
 const table=landmarks[v.model],A=table[0],B=table[k];
 gl.uniform4f(u.still,A[0],A[1],A[2],A[3]);
 gl.uniform4f(u.acting,B[0]+512*(k%3),B[1]+(k>=3?512:0),B[2],B[3]);
 gl.uniform4f(u.offsets,A[4],A[5],B[4],B[5])
}
L.unpackSkin=function(id){
 const [parts,packed]=L.meshBank[id],raw=atob(packed);
 const data=new Uint8Array(raw.length);
 for(let j=0;j<raw.length;j++)data[j]=raw.charCodeAt(j);
 // 正面固定相机仅提交可见的曲面。旋腕时不让反面投影穿过前臂或发丝。
 const segments=M=>M-(M===70?18:10);
 const indices=new Uint16Array(parts.reduce((n,[M,h])=>n+6*segments(M)*(h-1),0));
 let base=0,k=0;
 for(const [M,h] of parts){
  const end=base+(h-1)*M;
  const front=segments(M);
  for(let row=base;row<end;row+=M)for(let i=0;i<front;i++){
   const a=row+i,b=a+1;
   indices[k++]=a;indices[k++]=a+M;indices[k++]=b;
   indices[k++]=b;indices[k++]=a+M;indices[k++]=b+M
  }
  base+=h*M
 }
 if(base*18!==raw.length||base>65535||k!==indices.length)throw Error('角色数据损坏');
 return {data,indices}
};
L.createCastRenderer=function(gl,watch){
 const p=watch(gl.createProgram(),'deleteProgram');
 for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
  const sh=watch(gl.createShader(type),'deleteShader');
  gl.shaderSource(sh,source);gl.compileShader(sh);
  if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
  gl.attachShader(p,sh)
 }
 gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
 const [origin,frame,bones]=['origin','frame','bones[0]'].map(k=>gl.getUniformLocation(p,k)),cache=[];
 const u={};
 for(const name of ['still','acting','offsets','eyes','mouth','expression','actorId'])u[name]=gl.getUniformLocation(p,name);
 function prepare(id){
  const {data,indices}=L.unpackSkin(id);
  const vao=watch(gl.createVertexArray(),'deleteVertexArray');
  gl.bindVertexArray(vao);
  for(const [target,buf] of [[gl.ARRAY_BUFFER,data],[gl.ELEMENT_ARRAY_BUFFER,indices]]){
   gl.bindBuffer(target,watch(gl.createBuffer(),'deleteBuffer'));gl.bufferData(target,buf,gl.STATIC_DRAW)
  }
  for(const [j,n,type,norm,offset] of [[0,3,gl.SHORT,false,0],[1,2,gl.UNSIGNED_SHORT,true,6],[2,4,gl.UNSIGNED_BYTE,false,10],[3,4,gl.UNSIGNED_BYTE,true,14]]){
   gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,n,type,norm,18,offset)
  }
  return {vao,count:indices.length}
 }
 return (actors,tex,w,h,x,y,ratio)=>{
  if(!actors.length)return;
  gl.useProgram(p);gl.enable(gl.CULL_FACE);gl.uniform1i(u.expression,3);
  gl.uniform4f(frame,w,h,x,y);
  for(const v of actors){
   const obj=cache[v.model]||(cache[v.model]=prepare(v.model));
   gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,tex[15+v.model]);
   gl.activeTexture(gl.TEXTURE0);bindFace(gl,u,v);
   gl.bindVertexArray(obj.vao);gl.bindTexture(gl.TEXTURE_2D,tex[v.index]);
   gl.uniform4f(origin,v.x,v.y,v.w/1536,v.w*ratio/1536);
   gl.uniformMatrix4fv(bones,false,v.matrix);
   gl.drawElements(gl.TRIANGLES,obj.count,gl.UNSIGNED_SHORT,0)
  }
  gl.bindVertexArray(null);gl.disable(gl.CULL_FACE)
 }
};
})(globalThis.LG);
