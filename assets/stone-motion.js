// 输入只影响显示。姿态、加速度和指针均留在当前页面，坐标按屏幕方向换算。
(function(root){
'use strict';
const {abs,hypot,sin,cos,min,max,PI}=Math,rad=PI/180;
const limit=x=>min(1,max(-1,x));
function screenXY(x,y){
 const a=(root.screen?.orientation?.angle??root.orientation??0)*rad;
 return [x*cos(a)+y*sin(a),y*cos(a)-x*sin(a)]
}
root.createStoneMotion=function(board,wake,notify){
 const control=document.getElementById('motionSwitch');
 const mobile=navigator.maxTouchPoints>0||matchMedia('(pointer:coarse)').matches;
 const sensors=[root.DeviceOrientationEvent,root.DeviceMotionEvent].filter(Boolean);
 const gated=sensors.filter(s=>typeof s.requestPermission==='function');
 const supported=mobile&&root.isSecureContext!==false&&sensors.length>0;
 let allowed=supported&&!gated.length,active=false,listening=false;
 let zero=null,prior=null,gravity=null,neutral=null,fromMouse=false;
 let sweep=null,stroke=null;
 let x=0,y=0,tx=0,ty=0,weight=0,lastTime=0,shake=null;
 function updateControl(){
  if(!control)return;
  control.hidden=!supported||!root.inkEnabled?.()||matchMedia('(prefers-reduced-motion: reduce)').matches;
  control.textContent=allowed?'体感开':'开启体感';
  control.setAttribute('aria-pressed',String(allowed));
  control.title=allowed?'关闭棋子体感':'允许棋子随手机倾斜和晃动'
 }
 function attach(on){
  if(listening===on)return;
  listening=on;
  const change=on?'addEventListener':'removeEventListener';
  root[change]('deviceorientation',orient);
  root[change]('devicemotion',accelerate);
  zero=prior=gravity=neutral=null
 }
 if(control)control.onclick=async()=>{
  if(allowed){allowed=false;attach(false);reset();wake();updateControl();return}
  control.disabled=true;
  try{
   // 必须在同一次按钮手势内申请两个接口的权限。
   const results=await Promise.all(gated.map(s=>s.requestPermission().catch(()=>'denied')));
   allowed=!results.length||results.includes('granted');
  }catch{allowed=false}
  control.disabled=false;updateControl();
  if(!allowed){notify('未获得运动权限，仍可正常下棋。');return}
  if(active)attach(true);
  notify(active?'已开启体感，轻轻倾斜手机试试':'已开启体感，进入棋局并打开特效后生效')
 };
 updateControl();
 document.addEventListener('songyue-effects',updateControl);
 function reset(){
  x=y=tx=ty=weight=lastTime=0;fromMouse=false;
  zero=prior=gravity=neutral=shake=sweep=stroke=null
 }
 function target(a,b,mouse){
  a=limit(a);b=limit(b);
  if(mouse===fromMouse&&abs(a-tx)+abs(b-ty)<(mouse ? .002 : .023))return;
  tx=a;ty=b;fromMouse=mouse;wake()
 }
 function aim(e){
  if(!active||e.pointerType==='touch'||e.pointerType==='pen'||e.sourceCapabilities?.firesTouchEvents)return;
  if(e.type.endsWith('leave')||e.type==='pointercancel'){sweep=stroke=null;if(fromMouse)target(0,0,false);return}
  const r=board.getBoundingClientRect();
  if(!r.width||!r.height)return;
  const u=2*(e.clientX-r.left)/r.width-1,v=2*(e.clientY-r.top)/r.height-1;
  target(u,v,true);
  // 普通瞄准只带动小幅倾斜。快速、大幅折返才触发惯性。
  const time=performance.now();
  if(!sweep||time-sweep.time>145){sweep={u,v,time};return}
  const dx=u-sweep.u,dy=v-sweep.v,d=hypot(dx,dy);
  if(d<.74)return;
  const a=dx/d,b=dy/d;
  if(stroke&&time-stroke.time<200&&a*stroke.a+b*stroke.b<-.68){
   kick(a,b,min(1,d*65/max(30,time-sweep.time)))
  }
  stroke={a,b,time};sweep={u,v,time}
 }
 for(const key of root.PointerEvent?['pointerenter','pointerdown','pointermove','pointerleave','pointercancel']:['mousemove','mouseleave']){
  board.addEventListener(key,aim,{passive:true})
 }
 // 横向急晃时棋子顺惯性滑动。上下晃动时，棋子也会跳离盘面。
 function kick(a,b,strength){
  if(strength<=0)return;
  const now=performance.now();
  if(shake&&now-shake.time<205)return;
  const d=hypot(a,b);
  if(d<.04){a=0;b=-1}else{a/=d;b/=d}
  shake={time:now,x:a,y:b,power:min(1,.32+.68*strength)};
  wake()
 }
 function tilt(a,b){
  const dead=t=>Math.sign(t)*max(0,abs(t)-.038)*2.1;
  const [u,v]=screenXY(dead(a),dead(b));
  target(u,v,false)
 }
 function orient(e){
  if(!listening||!Number.isFinite(e.gamma)||!Number.isFinite(e.beta))return;
  const beta=e.beta*rad,gamma=e.gamma*rad;
  // 使用重力在盘面的投影，避免跨越 ±90° 时 gamma 翻转造成跳变。
  const u=sin(gamma)*cos(beta),v=sin(beta),w=cos(gamma)*cos(beta);
  const now=performance.now();
  if(!zero)zero={u,v,w};
  if(prior){
   const dt=now-prior.time,du=u-prior.u,dv=v-prior.v,dw=w-prior.w;
   const speed=hypot(du,dv,dw)*1000/max(dt,16);
   if(dt<180&&speed>3.1)kick(...screenXY(du,dv),(speed-3.1)/4)
  }
  prior={u,v,w,time:now};
  // 竖握时用法向量分量补足前后倾斜幅度。
  tilt(u-zero.u,(v-zero.v)*zero.w-(w-zero.w)*zero.v)
 }
 function accelerate(e){
  if(!listening)return;
  const a=e.acceleration,g=e.accelerationIncludingGravity,r=e.rotationRate;
  let ax=0,ay=0,az=0;
  if(g&&[g.x,g.y,g.z].every(Number.isFinite)){
   if(!gravity){gravity=[g.x,g.y,g.z];neutral=gravity.slice()}
   const raw=[g.x,g.y,g.z];
   [ax,ay,az]=raw.map((v,i)=>v-gravity[i]);
   for(let i=0;i<3;i++)gravity[i]+=.14*(raw[i]-gravity[i]);
   if(!zero)tilt((gravity[0]-neutral[0])/9.81,(neutral[1]-gravity[1])/9.81)
  }
  if(a&&[a.x,a.y,a.z].every(Number.isFinite)){ax=a.x;ay=a.y;az=a.z}
  const force=hypot(ax,ay,az),spin=r?hypot(r.alpha||0,r.beta||0,r.gamma||0):0;
  const power=max((force-7.5)/11,(spin-185)/270);
  if(power>0){
   const [u,v]=force>7.5?screenXY(-ax,ay):screenXY(r.gamma||0,r.beta||0);
   kick(u,v,power)
  }
 }
 function recenter(){reset();if(active)wake()}
 root.addEventListener('orientationchange',recenter);
 root.screen?.orientation?.addEventListener?.('change',recenter);
 root.addEventListener('blur',recenter);
 function enable(on){
  if(active===on)return;
  active=on;attach(on&&allowed);reset()
 }
 function frame(now){
  const dt=min(45,max(1,now-(lastTime||now-16))),mix=1-Math.exp(-dt/64);
  x+=(tx-x)*mix;y+=(ty-y)*mix;weight+=(Number(fromMouse)-weight)*mix;
  if(abs(x-tx)+abs(y-ty)+abs(weight-Number(fromMouse))<.004){
   x=tx;y=ty;weight=Number(fromMouse)
  }
  const moving=x!==tx||y!==ty||weight!==Number(fromMouse);
  lastTime=moving?now:0;
  let sx=0,sy=0,lift=0,tip=0;
  if(shake){
   const t=max(0,now-shake.time)/1000;
   if(t>=.72)shake=null;
   else{
    const bump=max(0,1-((t-.122)/.122)**2),tail=max(0,t-.244);
    const slide=t<.244 ? .83*sin(PI*t/.244) : -.34*sin(tail*26)*Math.exp(-8*tail)*(1-(tail/.476)**2);
    sx=shake.x*slide*shake.power;sy=shake.y*slide*shake.power;
    lift=1.16*bump*shake.power;
    tip=.87*sin(t*24)*Math.exp(-4.7*t)*shake.power*(1-t/.72)
   }
  }
  return {x,y,weight,sx,sy,lift,tip,moving:moving||!!shake}
 }
 return {enable,frame}
}
})(globalThis);
