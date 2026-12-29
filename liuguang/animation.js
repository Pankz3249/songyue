// 关节局部旋转与平移按父子顺序复合。角色图鉴、牌桌和导出动画使用同一个求解器。
(function(L){
'use strict';
const {min,max,cos,sin,PI,hypot}=Math;
const clamp=(v,a,b)=>min(b,max(a,v)),dt=1/120;
const ramp=(x,a,b)=>{const q=clamp((x-a)/(b-a),0,1);return q*q*q*(q*(q*6-15)+10)};
const pulse=(t,a,b,c,d)=>ramp(t,a,b)*(1-ramp(t,c,d));
const rigs=new WeakMap();
// 静候出牌时的点头、侧转、歪头角度。演示和出牌时逐渐交还给动作本身。
const resting=[
 [0,0,0],[-.018,.023,-.038],[.032,-.046,.064],
 [.042,0,.104],[0,0,0],[-.047,-.084,.023],[0,0,0]
];
function init(id){
 const n=L.actors[id].joints.length;
 return {id,matrix:new Float32Array(n*16),local:new Float32Array(n*7),
  x:new Float64Array(72),v:new Float64Array(72),track:[],left:0}
}
// Skin matrices already include inverse bind. Export also uses the local quaternion / delta.
function bone(state,k,ax=0,ay=0,az=0,dx=0,dy=0,dz=0){
 const {matrix:m,local}=state,o=k*16;
 const joint=L.actors[state.id].joints[k],p=joint.parent*16;
 const a=sin(ax/2),b=sin(ay/2),c=sin(az/2),A=cos(ax/2),B=cos(ay/2),C=cos(az/2);
 const x=a*B*C-A*b*c,y=A*b*C+a*B*c,z=A*B*c-a*b*C,w=A*B*C+a*b*c;
 const l=k*7;
 local[l]=x;local[l+1]=y;local[l+2]=z;local[l+3]=w;
 local[l+4]=dx;local[l+5]=dy;local[l+6]=dz;
 m[o]=1-2*(y*y+z*z);m[o+1]=2*(x*y+w*z);m[o+2]=2*(x*z-w*y);
 m[o+4]=2*(x*y-w*z);m[o+5]=1-2*(x*x+z*z);m[o+6]=2*(y*z+w*x);
 m[o+8]=2*(x*z+w*y);m[o+9]=2*(y*z-w*x);m[o+10]=1-2*(x*x+y*y);
 m[o+12]=dx+joint.x;m[o+13]=dy+joint.y;m[o+14]=dz+joint.z;m[o+15]=1;
 for(let t=0;t<3;t++)m[o+12+t]-=joint.x*m[o+t]+joint.y*m[o+4+t]+joint.z*m[o+8+t];
 if(p>=0)for(let j=0;j<=12;j+=4){
  const a=m[o+j],b=m[o+j+1],c=m[o+j+2];
  for(let t=0;t<3;t++)m[o+j+t]=m[p+t]*a+m[p+t+4]*b+m[p+t+8]*c+(j===12?m[p+t+12]:0)
 }
}
function transform(m,k,x,y,z){
 const i=k*16;
 return [0,1,2].map(t=>m[i+t]*x+m[i+t+4]*y+m[i+t+8]*z+m[i+t+12])
}
// World-space support acceleration incorporates both rotation and translational recoil.
function acceleration(state,index,xyz){
 const old=state.track[index]||(state.track[index]={xyz,vel:[0,0,0],a:[0,0,0]});
 for(let i=0;i<3;i++){
  const v=(xyz[i]-old.xyz[i])/dt;
  old.a[i]+=.54*(clamp((v-old.vel[i])/dt,-25000,25000)-old.a[i]);
  old.vel[i]=v
 }
 old.xyz=xyz;return old.a
}
function step(st,t,cue){
 const {id,x,v,matrix:m}=st,r=L.actors[id],sgn=r.arm[4][0]>512?1:-1;
 const {role,shock,smile,p,side,beat,follow,lookX,lookY,slot}=cue;
 const {mood='',gain=1}=cue;
 const wink=mood==='wink'?pulse(p,.03,.25,.50,.89):0;
 const glance=mood==='glance'?pulse(p,.025,.34,.63,.98):0;
 const hush=mood==='hush'?pulse(p,0,.32,.57,.94):0;
 const bounce=mood==='spring'?pulse(p,.01,.135,.165,.36)-.69*pulse(p,.24,.43,.46,.73):0;
 const breathe=sin(t*(1.79+.042*id)+slot*2.2+id*.39);
 const shift=sin(t*1.11+.83*id+slot*.72);
 const play=role?pulse(p,.055,.265,.395,.775)-.20*pulse(p,0,.075,.085,.19):0;
 const hit=shock?pulse(p,.23+beat*.015,.455+beat*.013,.61,.935):0;
 const laugh=smile?pulse(p,.04,.30,.67,.97):0;
 // 胸廓的先行运动和回位决定随动骨的惯性。各个角色保留自己的节拍。
 const pace=[.84,.95,1.08,1,1.02,.90,1.06][id];
 const settle=sin(t*.87+slot+id)*sin(t*1.63+.34*id);
 const flourish=wink*.71+glance-.53*hush;
 const attention=follow?pulse(p,.07,.29,.45,.91):0;
 const turn=side===0?-sgn:-Math.sign(side);
 // Backward Euler, independent of display frame rate. Limit speed at soft constraints.
 function spring(i,target,omega,damping,force=0,limit=Infinity){
  const next=(v[i]+dt*(omega*omega*(target-x[i])+force))/(1+2*omega*damping*dt+(omega*dt)**2);
  const q=x[i]+dt*next;
  x[i]=clamp(q,-limit,limit);v[i]=q===x[i]?next:next*.18;
  return x[i]
 }
 const lean=spring(0,.134*play-.129*hit-.059*laugh+.016*breathe+.115*flourish+.08*bounce,18,.84);
 const twist=spring(1,turn*(.068*attention+.084*glance-.04*wink)-.047*sgn*play+.023*shift+.047*lookX,17,.85);
 const roll=spring(2,turn*(.037*play-.035*hit+.03*laugh+.062*flourish)+.013*shift,18,.74);
 const push=spring(3,play+.23*hit+.18*laugh+.14*wink-.1*glance+.024*breathe,24,.77);
 const flick=spring(4,-.209*play+.086*hit-.013*v[3]+.012*shift,27,.72);
 const [nod,yaw,rollHead]=resting[id],rest=1-max(wink,glance,hush,play,hit,laugh,Math.abs(bounce));
 const head=spring(5,nod*rest+.10*play-.134*hit-.084*laugh-.13*flourish+.018*breathe+.045*lookY-.018*v[0],20,.76);
 const gaze=spring(6,yaw*rest-side*.076+turn*(.07*attention-.145*glance+.082*wink)+.084*lookX+.016*shift,18,.74);
 const tilt=spring(7,rollHead*rest+turn*(.062*play-.079*hit+.094*laugh+.154*wink-.084*glance+.08*hush)+.021*shift,21,.71);
 const hop=spring(8,pace*(30*play-36*hit+6*breathe+3.5*settle+11*laugh*sin(p*24)+
   25*wink-18*glance+18*hush+43*bounce),25,.56);
 const smileWeight=spring(9,laugh,26,.81),shockWeight=spring(10,hit,24,.81);
 const hip=spring(11,.005*shift-roll*.34,12,.77);
 bone(st,0,0,-.13*twist,hip,5*shift+4*flourish,hop*.10,0);
 bone(st,1,-lean*.43,twist*.48,roll*.46,0,hop*.29,0);
 bone(st,2,-lean*.57,twist*.52,roll*.54,-sgn*play*8,hop*.61,play*12);
 bone(st,3,head*.4,gaze*.33,tilt*.48);
 bone(st,4,head*.6,gaze*.67,tilt*.52);
 bone(st,5,-.108*push,sgn*.04*push,sgn*.048*push);
 bone(st,6,-.205*push,-sgn*.048*push,-sgn*.055*push,0,6*push,0);
 bone(st,7,-.15*flick,sgn*.16*flick,sgn*.54*flick);
 bone(st,8,.028*lean,0,roll*-.43);
 bone(st,9,lean*.17,0,hip*.93);bone(st,10,0,0,hip);
 bone(st,11,0,sgn*.29*flick,sgn*.12*flick);
 const at=(k,b=r.joints[k])=>acceleration(st,k,transform(m,b.parent,b.x,b.y,b.z));
 // Pendulums: motion at each link is inherited before evaluating the next one.
 function chain(k,i,w,d,len,span,air){
  const a=at(k),j=r.joints[k].parent*16;
  const az=spring(i,air-.31*m[j+1],w,d,gain*a[0]/len,span);
  const ax=spring(i+1,0,w*.94,d,-gain*a[2]/len,span*.77);
  bone(st,k,ax,0,az)
 }
 chain(12,12,13,.61,850,.095,.009*shift);
 chain(13,14,10,.52,940,.115,.012*shift);
 chain(14,16,20,.31,132,.37,0);
 for(let j=0;j<2;j++){
  const k=15+j*5,i=18+j*10,a=sin(t*1.65+j*1.2+id);
  chain(k,i,15,.60,645,.062,.008*a-.15*lean+.012*settle);
  chain(k+1,i+2,12,.50,610,.082,.018*a);
  chain(k+2,i+4,10,.49,375,.149,.036*a+.19*roll);
  chain(k+3,i+6,14,.54,1033,.099,.009*a);
  chain(k+4,i+8,11,.51,991,.112,.014*a)
 }
 chain(25,38,18,.43,180,.24,0);
 for(let j=0;j<2;j++){
  const side=j?1:-1;
  bone(st,26+j,0,0,0,side*(1.7*smileWeight-1.8*shockWeight),-2.5*smileWeight+2*shockWeight-2.8*wink*j);
  bone(st,28+j,0,0,0,0,1.8*smileWeight-3.3*shockWeight+wink*(j?3:-2))
 }
 if(!r.chest)return;
 // Paired, supported soft tissue. Translational inertia plus weak transverse coupling.
 // The fitted satin follows each support, with an extra shorter, stiffer response at its edge.
 for(let j=0;j<2;j++){
  const k=30+j*2,i=40+j*8,other=40+(1-j)*8;
  const [cx,cy]=r.chest[j],a=acceleration(st,k,transform(m,2,cx,cy,196));
  const w=([0,15.4,16.4,14.7,0,15.7][id])*(j?.979:1.021);
  const coupling=49*(x[other+1]-x[i+1]);
  const u=spring(i,-roll*19,w,.38,-gain*.85*a[0]+38*(x[other]-x[i]),18);
  // 将重心前倾、呼吸和垂直加速度投到随动方向。软限位避免衣襟翻折。
  const h=spring(i+1,lean*19+gain*2.2*breathe,w,.285,
   -gain*(1.03*a[1]+.15*a[2])+coupling,39);
  const z=spring(i+2,-h*.31,w*1.14,.40,-gain*.54*a[2],21);
  const travel=34*Math.tanh(h/34);
  bone(st,k,-travel*.0011,u*.00083,u*.00051,u,travel,z);
  const b=at(k+1);
  const seam=spring(i+3,0,23,.46,-.63*b[1],8.4);
  const lateral=spring(i+4,0,26,.56,-.55*b[0],5.7);
  bone(st,k+1,seam*.001,0,0,lateral,seam,-seam*.38)
 }
}
function simulate(st,t,cue){
 if(st.t===t)return st;
 if(st.t===undefined||t<st.t||t-st.t>350){
  Object.assign(st,init(st.id));st.t=t;step(st,t/1000,cue);return st
 }
 st.left+=min(.12,(t-st.t)/1000);st.t=t;
 while(st.left>=dt-1e-9){
  st.left-=dt;
  step(st,t/1000-st.left,{...cue,p:max(0,cue.p-st.left*1000/cue.duration)})
 }
 return st
}
// 手动演示、实战牌型反馈和待机眨眼共享表情时间轴。屏幕重绘不推进模拟。
const durationFor=k=>({glance:2390,hush:1920,smile:1780,wink:1700,spring:1810,shock:1640})[k]||1460;
L.durationFor=durationFor;
// 按人物偏好交替响应连续出牌，不让同桌牌友同步表情。
const manners=[
 ['hush','glance','smile'],['glance','hush','wink'],['wink','smile','glance'],['glance','wink','hush'],
 ['hush','smile','glance'],['glance','hush','wink'],['wink','glance','smile']
];
function pose(s,t,slot,id,side,beat,role,shock,smile,ev=s.fx){
 const r=L.actors[id],inGallery=s.popup==='cast',grip=r.arm[4];
 const frame={index:7+id,tile:[0,0,1,1],grip:.5+(grip[0]-512)/1536,cardY:grip[1]/1536};
 if(!s.fxOn)return frame;
 let group=rigs.get(s);if(!group)rigs.set(s,group=new Map());
 const key=inGallery?'gallery':slot;
 let st=group.get(key);
 if(!st||st.id!==id){st=init(id);group.set(key,st)}
 const kind=ev?.ev?.kind,played=kind==='play',rank=played?L.rank(ev.ev.id):0;
 const tap=inGallery?s.demo:s.react?.slot===slot?s.react:null;
 const direct=tap&&t>=tap.start&&t<tap.start+durationFor(tap.kind);
 let mood='',p=ev?.progress||0,duration=ev?.duration||690,face=0,mix=0;
 if(direct&&(inGallery||!(role||shock))){
  mood=tap.kind;duration=durationFor(mood);p=(t-tap.start)/duration;
  role=mood==='play';smile=mood==='smile';shock=mood==='shock';
 }else if(role){
  mood=rank>=10||ev.ev.last?'wink':manners[id][((ev.before?.plays||0)+slot)%3]
 }else if(shock)mood='shock';
 else if(smile)mood='smile';
 else if(kind==='draw'&&ev.ev.by===slot)mood='hush';
 else if(!played&&!inGallery&&s.g?.turn===slot){
  const tick=t+id*277+slot*439;
  const phase=(tick%5200)/5200;
  if(phase<.39){mood=manners[id][Math.floor(tick/5200)%3];p=phase/.39;duration=2028;smile=mood==='smile'}
 }
 if(mood){
  face=({wink:1,glance:2,hush:3,smile:4,shock:5,play:[2,2,1,1,2,2,1][id],spring:4})[mood]||0;
  const later=shock&&!direct;
  mix=pulse(p,later?.22:.04,later?.41:.21,face===1?.49:.73,face===1?.66:.945);
 }else{
  const phase=(t+id*437+slot*289)%(3410+id*162);
  if(phase<174){face=3;mix=pulse(phase,0,66,90,174)}
 }
 const gain=[.42,1,1.55][s.motion??1]??1;
 simulate(st,t,{slot,side,beat,role,shock,smile,p,duration,mood:role?'play':mood,gain,
  follow:role||played,lookX:inGallery?s.lookX||0:(s.lookX||0)*.45,lookY:inGallery?s.lookY||0:0});
 const c=transform(st.matrix,11,...grip,235);
 return {...frame,grip:.5+(c[0]-512)/1536,cardY:c[1]/1536,matrix:st.matrix,face,mix,blink:!mood,mood}
}
L.rig={init,simulate,pose,transform};
})(globalThis.LG);
