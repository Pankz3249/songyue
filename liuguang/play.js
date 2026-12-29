(function(L){
'use strict';
const $=id=>document.getElementById(id);
const desk=$('musicDesk');
const stage=$('stage'),controls=$('controls'),status=$('status'),boot=$('boot');
const canvas=$('ink'),ctx=canvas.getContext('2d',{alpha:true});
const key='songyue.liuguang.1';
const copy=obj=>JSON.parse(JSON.stringify(obj));
const s={
 resolution:'auto',online:false,config:{n:4,h:1,fast:false,simple:true},sound:true,fxOn:false,loading:false,reason:'',lookX:0,lookY:0,
 actor:3,favorite:3,motion:1,closeup:false,bones:false,react:null,page:0,view:0,history:0,pick:null,focus:null,hover:null,press:null,warning:false,gate:false,
 g:null,save:null,fx:null,popup:null,toast:null,victory:0
};
let W=0,H=0,images,spots,zones=[],dirty=true,clock=0,last=0,painted=-100,wait=0,ac,noise;
let net;
let world=null,worldCanvas=null,lightImages,request=0,pending=null,quality=null,mouseX=0,mouseY=0;
const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const coarse=!!window.matchMedia?.('(pointer: coarse)').matches;
// 手机横屏、连接鼠标的平板和请求桌面站点的 iPad 也从静态档开始。
const mobile=coarse||!!navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)||
 (navigator.maxTouchPoints>1&&(navigator.platform==='MacIntel'||!!window.matchMedia?.('(hover: none)').matches));
s.mobile=mobile;
let use3D=!reduced&&!mobile&&(navigator.hardwareConcurrency||6)>=4&&(navigator.deviceMemory||6)>=4;
function store(){
 try{
  localStorage.setItem(key,JSON.stringify({resolution:s.resolution,config:s.config,favorite:s.favorite,motion:s.motion,quality,fxOn:s.fxOn,sound:s.sound,game:s.save}));
  s.warning=false;
 }catch{s.warning=true}
}
function restore(){
 try{
  const data=JSON.parse(localStorage.getItem(key)||'{}');
  if(L.valid(data.game))s.save=data.game;
  if(Number.isInteger(data.favorite)&&L.cast[data.favorite])s.actor=s.favorite=data.favorite;
  if([0,1,2].includes(data.motion))s.motion=data.motion;
  const cfg=data.config;
  if(Number.isInteger(cfg?.n)&&cfg.n>=2&&cfg.n<=8&&Number.isInteger(cfg.h)&&cfg.h>=1&&cfg.h<=cfg.n){
   s.config={n:cfg.n,h:cfg.h,fast:!!cfg.fast,simple:cfg.simple!==false}
  }
  if(['auto','720','1080','1440','2160'].includes(data.resolution))s.resolution=data.resolution;
  if(['high','low'].includes(data.quality)){
   quality=data.quality;use3D=!mobile&&quality==='high'
  }
  if(typeof data.sound==='boolean')s.sound=data.sound;
 }catch{s.warning=true}
}
function measure(){
 s.drag=null;
 const {width:w,height:h}=stage.getBoundingClientRect();
 if(w<=0||h<=0)return;
 const scale=Math.max(360/w,500/h,Math.min(1,1440/w,1060/h));
 const ratio=w/h;
 const native=window.devicePixelRatio||1;
 const scale3=s.resolution==='auto'?Math.max(native,Math.min(1.45,1920/Math.max(w,h))):
   Math.min(Number(s.resolution)/Math.min(w,h),Number(s.resolution)*16/9/Math.max(w,h));
 const cap=mobile&&!world&&s.resolution==='auto'?2:Infinity;
 const dpr=Math.min(scale3,cap,Math.sqrt(8294400/(w*h)),4096/Math.max(w,h));
 W=w*scale;H=h*scale;
 canvas.width=Math.max(1,Math.round(w*dpr));canvas.height=Math.max(1,Math.round(h*dpr));
 s.pixels=canvas.width+' × '+canvas.height;
 if(worldCanvas){worldCanvas.width=canvas.width;worldCanvas.height=canvas.height}
 ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
 ctx.imageSmoothingQuality='high';
 if(s.pick!=null)s.focus=s.pick;
 dirty=true
}
// 使用普通脚本，完整解压后可从 file:// 独立运行。
function asset(name){
 return new Promise((resolve,reject)=>{
  const tag=document.createElement('script');
  tag.onload=()=>{tag.remove();resolve()};
  tag.onerror=()=>{tag.remove();reject(Error('Missing '+name))};
  tag.src=name+'.js?v='+(name==='expressions'?'670':'690');document.head.appendChild(tag)
 })
}
function releaseHD(){
 delete L.studio;delete L.meshBank;delete L.expressions;delete L.castArt
}
function loadStudio(){
 if(pending)return pending;
 const files=['studio','expressions'];
 if(!L.createCastRenderer)files.push('puppet');
 if(mobile)files.push('cast-art');
 // 多次点击共用一次加载。等待所有脚本落定后再清理，避免晚到的脚本覆盖重试。
 pending=Promise.allSettled(files.map(asset)).then(results=>{
  const failure=results.find(r=>r.status==='rejected');
  if(failure)throw failure.reason;
  if(!L.studio||!L.meshBank||!L.expressions||!L.createCastRenderer||(mobile&&!L.castArt))throw Error('Missing images')
 }).finally(()=>{pending=null;if(!s.loading)releaseHD()});
 return pending
}
function staticMode(reason=''){
 request++;s.loading=false;s.fxOn=false;s.drag=null;
 if(world){world.close();world=null}
 if(worldCanvas){worldCanvas.remove();worldCanvas=null}
 images=lightImages;s.lookX=s.lookY=0;s.reason=reason;
 if(!pending)releaseHD();
 s.bones=false;s.demo=null;s.react=null;
 if(s.fx){
  const lastSeat=s.fx.ev?.by??-1;
  s.popup=null;incoming(lastSeat)
 }
 measure();
 if(reason)toast(reason);
 paint()
}
async function highMode(){
 if(world||s.loading)return;
 const ticket=++request,layer=document.createElement('canvas');
 s.loading=true;s.reason='';dirty=true;
 try{
  layer.setAttribute('aria-hidden','true');
  const context=layer.getContext('webgl2',{alpha:false,antialias:true,depth:true,stencil:false,powerPreference:'high-performance'});
  if(!context)throw Error('WebGL 2');
  await loadStudio();
  if(request!==ticket)return;
  const decode=url=>load(url,true);
  const [data,cast]=await Promise.all([
   Promise.all([...L.studio,...L.expressions].map(decode)),
   mobile?Promise.all(L.castArt.map(decode)):lightImages.slice(7,14)
  ]);
  if(request!==ticket)return;
  data.splice(7,0,...cast);
  // 图像已经解码，实时绘制只需保留网格和图片。
  delete L.studio;delete L.expressions;delete L.castArt;
  if(context.isContextLost())throw Error('Lost on load');
  const driver=L.createStudio(layer,data,()=>{
   if(worldCanvas===layer)staticMode('显卡连接中断，已切换静态画面')
  });
  stage.insertBefore(layer,canvas);
  world=driver;worldCanvas=layer;images=data;s.fxOn=true;s.loading=false;
  measure();paint()
 }catch(e){
  if(request===ticket){
   console.warn('3D',e.message);
   staticMode(e.message==='WebGL 2'?'此设备未启用 WebGL 2，已使用静态画面':'高清画面不可用，已使用静态画面')
  }
 }
}
function changeQuality(high){
 quality=high?'high':'low';
 s.popup=null;
 if(high){highMode();if(s.loading)toast('正在载入 3D，可继续使用静态画面')}
 else staticMode();
 store()
}
stage.addEventListener('pointermove',e=>{
 if(!world||e.pointerType!=='mouse')return;
 const b=stage.getBoundingClientRect();
 mouseX=Math.min(1,Math.max(-1,2*(e.clientX-b.left)/b.width-1));
 mouseY=Math.min(1,Math.max(-1,2*(e.clientY-b.top)/b.height-1))
});
stage.addEventListener('pointerleave',()=>{mouseX=mouseY=0});
// 短噪声包络模拟纸牌翻动、落桌和烟花。声音只在牌局前台播放。
function enableSound(){
 if(!s.sound||window.songyueBoss?.hidden)return;
 try{
  if(!ac){
   const Context=window.AudioContext||window.webkitAudioContext;
   if(!Context)return;
   ac=new Context();
   noise=ac.createBuffer(1,Math.ceil(ac.sampleRate*.46),ac.sampleRate);
   const a=noise.getChannelData(0);
   for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
  }
  if(ac.state==='suspended')ac.resume().catch(()=>{});
 }catch{}
}
function swoosh(freq=2600,duration=.08,volume=.09,delay=0){
 if(!s.sound||!noise||document.hidden||window.songyueBoss?.hidden)return;
 try{
  const src=ac.createBufferSource(),b=ac.createBiquadFilter(),amp=ac.createGain(),t=ac.currentTime+delay;
  src.buffer=noise;b.type='bandpass';b.frequency.setValueAtTime(freq,t);
  b.frequency.exponentialRampToValueAtTime(freq*.4,t+duration);
  amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(volume,t+.008);
  amp.gain.exponentialRampToValueAtTime(.0001,t+duration);
  src.connect(b).connect(amp).connect(ac.destination);
  src.start(t);src.stop(t+duration+.002)
 }catch{}
}
function toast(txt){s.toast={txt,end:clock+1680};dirty=true}
function settings(){store();dirty=true}
function updateSave(){
 s.save=s.g.phase==='end'?null:copy(s.g);
 store();
}
function lobby(){
 Object.assign(s,{g:null,react:null,view:0,history:0,page:0,pick:null,focus:null,gate:false,fx:null,popup:null,toast:null,drag:null});
 dirty=true
}
function start(resume=false){
 const g=resume?copy(s.save):L.deal(s.config.n,s.config.h);
 lobby();
 s.config.n=g.players.length;s.config.h=g.h;
 if(!resume)g.simple=s.config.simple;
 s.config.simple=g.simple===true;
 s.g=g;s.gate=g.h>1;
 s.view=g.players[g.turn].bot?0:g.turn;
 updateSave();
 if(!resume&&s.fxOn){
  s.fx={before:g,type:'deal',start:clock,progress:0,duration:1080};
  for(let j=0;j<6;j++)swoosh(4250-j*400,.135,.105,j*.125);
 }else incoming(-1);
 if(s.warning)toast('本机存档不可用，请勿关闭页面');
}
function receive(v,source,animate,first){
 const old=s.g;
 s.online=true;s.view=v.seat;s.code=v.code;s.roster=v.roster;s.g=v.game;s.gate=false;s.fx=null;
 s.drag=null;s.pick=null;s.focus=null;s.page=0;s.toast=null;
 s.popup=null;dirty=true;
 if(s.fxOn&&first&&v.seq===0){
  s.fx={before:s.g,type:'deal',start:clock,progress:0,duration:980}
 }else if(animate&&v.ev&&old&&s.fxOn){
  s.fx={before:old,ev:v.ev,type:v.ev.kind,start:clock,duration:v.ev.got.length?820:610,progress:0,source:v.ev.by===s.view?source:null};
  swoosh(2400,.19,.13)
 }else incoming(-1);
 paint()
}
if(L.network)net=L.network({
 config:()=>s.config,receive,toast,
 roster:v=>{s.roster=v.roster;dirty=true},
 link:on=>{if(s.disconnected!==!on){s.disconnected=!on;dirty=true;if(!on)toast('连接中断，正在重连')}},
 home:()=>{s.online=false;s.disconnected=false;lobby();paint()}
});
function incoming(previous){
 const g=s.g,active=g.players[g.turn];
 s.fx=null;s.pick=null;s.focus=null;dirty=true;
 if(g.phase==='end'){
  s.victory=clock;s.gate=g.h>1;
  if(g.winner>=0)for(let j=0;j<4;j++){swoosh(215,.36,.33,j*.21);swoosh(4850,.43,.081,j*.21+.045)}
  return;
 }
 if(s.online){
  if(s.view===g.turn){s.pick=g.phase==='drawn'?g.drawn:null;s.focus=s.pick??L.legal(g)[0]??null}
  return
 }
 if(active.bot){s.gate=g.h>1;wait=s.config.fast?255:780}
 else{
  if(s.view!==g.turn||previous<0)s.page=0;
  s.view=g.turn;
  s.gate=g.h>1&&(previous!==g.turn||s.gate);
  if(s.gate)s.popup='gate';
  if(g.phase==='drawn')s.pick=g.drawn;
  s.focus=s.pick??L.legal(g)[0]??null
 }
}
function act(cmd,source){
 if(s.online){
  if(net.busy()||s.disconnected)return;
  s.popup=null;dirty=true;net.move(cmd,source);return
 }
 const g=s.g,before=copy(g),ev=L.act(g,cmd);
 if(!ev)return;
 s.popup=null;s.toast=null;dirty=true;
 updateSave();
 const ms=ev.kind==='play'?(ev.got.length?1070:ev.extra||ev.last||L.rank(ev.id)>9?930:690):ev.kind==='draw'?520:420;
 const duration=ms*(before.players[ev.by].bot&&s.config.fast?.63:1);
 if(ev.kind!=='pass')swoosh(3800,.22,.125);
 if(ev.kind==='play')swoosh(420,.14,.34,s.fxOn?duration*(ev.got.length?.395:.54)/1000:0);
 if(s.fxOn)s.fx={before,ev,type:ev.kind,start:clock,duration,progress:0,source};
 else incoming(ev.by)
}
function play(source){
 if(s.pick==null||!L.legal(s.g).includes(s.pick))return;
 if(L.rank(s.pick)===13)s.popup='colour';
 else act({kind:'play',id:s.pick},source)
}
function click(id){
 if(document.hidden||window.songyueBoss?.hidden||!zones.some(z=>z.id===id))return;
 s.drag=null;s.press=null;s.hover=null;s.toast=null;dirty=true;
 const cfg=s.config,g=s.g;
 if(id==='sound')s.sound=!s.sound;
 enableSound();
 if(!['play','deck','draw'].includes(id))swoosh(1650,.057,.072);
 if(id==='network'||id==='room'||(s.online&&['exit','again','lobby','speed'].includes(id))){net.form();return}
 else if(id==='exit'){
  if(g)s.popup='menu';
  else if(window.songyueReturnHome)window.songyueReturnHome();
  else location.href='../index.html';
 }else if(id==='quality'){s.popup='quality'}
 else if(id==='cast'){s.popup='cast';s.demo=null;s.bones=false}
 else if(id==='closeup'){s.closeup=!s.closeup}
 else if(id==='bones'){s.bones=!s.bones}
 else if(id==='motion'){
  s.motion=(s.motion+1)%3;
  s.demo={kind:'spring',start:clock};settings()
 }else if(/^greet[1-7]$/.test(id)){
  const slot=Number(id.slice(-1)),i=s.react?.slot===slot?(s.react.i+1)%4:0;
  s.react={slot,i,kind:['wink','glance','smile','spring'][i],start:clock};
 }else if(id==='pinActor'){s.favorite=s.actor;settings()}
 else if(id==='cast3d'){quality='high';highMode();store()}
 else if(/^actor[0-6]$/.test(id)){s.actor=Number(id.slice(-1));s.demo=null}
 else if(id.startsWith('demo-')){s.demo={kind:id.slice(5),start:clock}}
 else if(id.startsWith('res-')){
  s.resolution=id.slice(4);measure();settings()
 }else if(id==='low'||id==='high'){changeQuality(id==='high')}
 else if(id==='type0'||id==='type1'){cfg.simple=id==='type0';settings()}
 else if(id==='help'||id==='log'){
  s.popup=id;s.history=0
 }else if(id==='sound'){settings();toast(s.sound?'音效已开启':'音效已关闭')}
 else if(id==='close'||id==='closeOk')s.popup=s.popup==='restart'?'menu':null;
 else if(id==='older')s.history++;
 else if(id==='recent')s.history--;
 else if(id==='lobby')lobby();
 else if(id==='restart')s.popup='restart';
 else if(id==='start'&&s.save)s.popup='replace';
 else if(id==='start'||id==='confirm'||id==='again')start();
 else if(id==='continue')start(true);
 else if(id==='ready'){s.gate=false;s.popup=null}
 else if(/^n[2-8]$/.test(id)){cfg.n=Number(id[1]);cfg.h=Math.min(cfg.n,cfg.h);settings()}
 else if(id==='less'||id==='more'){cfg.h+=id==='more'?1:-1;settings()}
 else if(id.startsWith('speed')){
  cfg.fast=id==='speed'?!cfg.fast:id==='speed1';settings();
  if(g)wait=cfg.fast?255:780
 }else if(id==='prev'||id==='next'){
  s.page=spots.page+(id==='next'?1:-1);s.pick=null;s.focus=null
 }else if(/^c\d+$/.test(id)){
  const i=Number(id.slice(1));
  if(i===s.pick)play();else s.pick=i;
 }else if(id.startsWith('why')){
  toast(g.phase==='chase'?'追光只能出'+L.suits[g.colour]+'数字牌':g.phase==='drawn'?'只能打出刚摸到的牌，或选择保留':L.legal(g).length?'请接同花色、同数字、同功能或流光牌':'无牌可接，请先摸一张');
 }else if(id==='play')play();
 else if(id.startsWith('hue'))act({kind:'play',id:s.pick,colour:Number(id[3])});
 else if(id==='deck'||id==='draw'||id==='pass')act({kind:id==='pass'?'pass':'draw'});
 paint()
}
let activeDrag=null;
const buttons=new Map();
// Capture the pointer on the physical card, not the draw pile underneath it.
// Cancelling or rotating the screen never commits a move.
function dragControl(b,id){
 const i=Number(id.slice(1));
 let gesture=null,blockClick=false;
 const point=e=>{
  const box=stage.getBoundingClientRect();
  return {x:(e.clientX-box.left)*W/box.width,y:(e.clientY-box.top)*H/box.height}
 };
 b.onclick=e=>{
  if(blockClick&&e?.detail!==0){blockClick=false;return}
  click(id)
 };
 b.onpointerdown=e=>{
  blockClick=false;s.press=id;dirty=true;
  if(!e||!world||e.button!==0||!e.isPrimary||s.fx||s.popup||!spots.cards[i])return;
  b.setPointerCapture(e.pointerId);
  gesture={...point(e),pointer:e.pointerId,origin:spots.cards[i],g:s.g};
  activeDrag=()=>{blockClick=true;gesture=null;activeDrag=null}
 };
 b.onpointermove=e=>{
  if(window.songyueBoss?.hidden||!gesture||gesture.pointer!==e.pointerId||s.g!==gesture.g||!world||s.fx||s.popup||s.gate)return;
  const q=point(e),dx=q.x-gesture.x,dy=q.y-gesture.y;
  if(!s.drag&&Math.hypot(dx,dy)<10)return;
  blockClick=true;
  const card=gesture.origin,w=card.w*1.045;
  const x=Math.max(w*.36,Math.min(W-w*.36,card.x+dx));
  const y=Math.max(w*.65,Math.min(H-w*.35,card.y+dy));
  const top=spots.top;
  const ready=Math.abs(x-top.x)<top.w*1.26&&Math.abs(y-top.y)<top.w*.94;
  s.drag={id:i,x,y,w,r:Math.min(.29,Math.max(-.29,dx*.0015)),ready};
  dirty=true
 };
 function end(e,drop){
  if(e&&gesture&&gesture.pointer!==e.pointerId)return;
  if(drop&&s.drag&&e)b.onpointermove(e);
  const d=s.drag;
  s.press=null;s.drag=null;dirty=true;
  if(drop&&!window.songyueBoss?.hidden&&gesture&&gesture.g===s.g&&d?.id===i&&d.ready&&!document.hidden&&world&&!s.fx&&!s.popup&&!s.gate&&L.legal(s.g).includes(i)){
   s.pick=i;enableSound();play(d);paint()
  }
  gesture=null;activeDrag=null;
 }
 b.onpointerup=e=>end(e,true);
 b.onlostpointercapture=b.onpointercancel=e=>{if(gesture)end(e,false)};
}
function controlsFor(list){
 for(const [id,b] of buttons)if(!list.some(z=>z.id===id)){
  b.remove();buttons.delete(id);
  if(s.hover===id)s.hover=null;
 }
 for(const {id,x,y,w,h,label} of list){
  let b=buttons.get(id);
  if(!b){
   b=document.createElement('button');buttons.set(id,b);
   b.type='button';b.dataset.action=id;
   b.onclick=()=>click(id);
   b.onpointerenter=e=>{if(e.pointerType==='mouse'){s.hover=id;dirty=true}};
   b.onpointerleave=()=>{if(s.hover===id)s.hover=null;s.press=null;dirty=true};
   b.onpointerdown=()=>{s.press=id;dirty=true};
   b.onpointerup=b.onpointercancel=()=>{s.press=null;dirty=true};
   if(/^c\d+$/.test(id))dragControl(b,id);
   controls.appendChild(b);
  }
  if(b.getAttribute('aria-label')!==label)b.setAttribute('aria-label',label);
  const movable=world&&/^c\d+$/.test(id);
  const pos='left:'+x/W*100+'%;top:'+y/H*100+'%;width:'+w/W*100+'%;height:'+h/H*100+'%'+(movable?';touch-action:none;cursor:grab':'');
  if(b.dataset.pos!==pos){b.style.cssText=pos;b.dataset.pos=pos}
 }
}
function paint(){
 if(window.songyueBoss?.hidden||!images||!W||!H)return;
 let r;
 try{r=L.render(ctx,W,H,images,s,clock,world)}
 catch(e){
  if(!world)throw e;
  console.warn('3D',e.message);staticMode('已切换到静态画面');return
 }
 spots=r.spots;zones=r.zones;
 if(mobile&&!world&&!s.loading)refineMobile();
 if(desk){
  const m=spots.music;
  if(desk.hidden===!!m)desk.hidden=!m;
  if(m){
   const pos='left:'+m.x/W*100+'%;top:'+m.y/H*100+'%;width:'+m.w/W*100+'%;height:'+m.h/H*100+'%';
   if(desk.dataset.pos!==pos){desk.style.cssText=pos;desk.dataset.pos=pos}
  }
 }
 if(spots.capacity){s.page=spots.page;s.focus=null}
 controlsFor(zones);
 const g=s.g;
 const info=!g?'流光牌局，'+s.config.n+' 人局，本机玩家 '+s.config.h+' 人':g.phase==='end'?(g.winner<0?'和局':g.players[g.winner].name+'获胜'):
  s.gate?'交接中，轮到'+g.players[g.turn].name:g.logs[0]+'。当前'+L.suits[g.colour]+'，轮到'+g.players[g.turn].name;
 if(status.textContent!==info)status.textContent=info;
 painted=clock;dirty=false
}
function frame(timestamp){
 const dt=last?Math.max(0,Math.min(80,timestamp-last)):0;
 last=timestamp;
 if(!document.hidden&&!window.songyueBoss?.hidden){
  clock+=dt;
  if(s.toast&&clock>s.toast.end){s.toast=null;dirty=true}
  const g=s.g;
  if(s.fx&&s.popup)s.fx.start+=dt;
  else if(s.fx){
   s.fx.progress=(clock-s.fx.start)/s.fx.duration;
   if(s.fx.progress>=1)incoming(s.fx.ev?.by??-1);
  }else if(!s.online&&g&&!s.popup&&g.phase!=='end'&&g.players[g.turn].bot){
   wait-=dt;
   if(wait<=0)act(L.bot(g))
  }
  const end=g?.phase==='end',moving=Math.abs(mouseX-s.lookX)+Math.abs(mouseY-s.lookY)>.002;
  const animate=!s.popup||s.popup==='cast';
  if(world&&animate){
   const a=1-Math.exp(-dt*.008);
   s.lookX+=(mouseX-s.lookX)*a;s.lookY+=(mouseY-s.lookY)*a;
  }
  const reacting=s.react&&clock-s.react.start<2350;
  const interval=s.fx||s.drag||moving||reacting||s.popup==='cast'?15:end?30:32;
  if(dirty||(s.fxOn&&animate&&clock-painted>=interval))paint();
 }
 requestAnimationFrame(frame)
}
function conceal(){
 last=0;s.drag=null;s.press=null;
 if(ac?.state==='running')ac.suspend().catch(()=>{});
 if(s.g&&s.g.h>1&&s.g.phase!=='end'){
  s.fx=null;s.popup=null;s.gate=true;s.toast=null;incoming(-1);paint()
 }
}
function wake(){
 last=0;measure();paint();
 if(!window.songyueBoss?.hidden&&s.sound&&ac?.state==='suspended')ac.resume().catch(()=>{});
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)conceal();else wake()});
window.addEventListener('pagehide',conceal);
window.addEventListener('pageshow',wake);
window.addEventListener('resize',measure);
if(window.ResizeObserver)new ResizeObserver(measure).observe(stage);
window.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.target?.closest?.('#musicDesk')||$('net')?.open||e.repeat||e.key!=='Escape')return;
 if(s.popup)click('close');else if(s.g)click('exit');
});
function load(name,embedded=false){
 return new Promise((resolve,reject)=>{
  const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;
  // 只更新更换了立绘的图集和单人图，继续复用原桌景、牌面缓存。
  const version=/^mobile-(?:start|cast[1235])$/.test(name)?'690':name.startsWith('mobile-')?'671':'660';
  img.src=embedded?name:name+'.webp?v='+version
 })
}
async function desktopImages(){
 const cast=asset('cast-art').then(()=>Promise.all(L.castArt.map(url=>load(url,true))));
 const [imgs,people]=await Promise.all([
  Promise.all(['deck0','deck1','deck2','deck3','deck4','room','room-v','stone','rail'].map(n=>load(n))),cast
 ]);
 delete L.castArt;
 imgs.splice(7,0,...people);
 return imgs
}
const roomName=i=>i===6?'room-v':'room';
const requested=new Set();
async function mobileImages(){
 // 首屏只取当前方向的桌景和一张全牌组、全角色图集。任意入口均可直接开局。
 const slot=L.viewRoom(W||innerWidth,H||innerHeight).index;
 const [sheet,room,stone,rail]=await Promise.all(['start',roomName(slot),'stone','rail'].map(n=>load('mobile-'+n)));
 const unit=sheet.width/16;
 function tile(x,y,w,h){
  const el=document.createElement('canvas');
  el.width=w*unit;el.height=h*unit;
  el.getContext('2d').drawImage(sheet,x*unit,y*unit,el.width,el.height,0,0,el.width,el.height);
  return el
 }
 const decks=[0,1,2,3].map(i=>tile(i*4,0,4,4.5));
 decks.push(tile(14,4.5,2,1.5));
 const people=L.actors.map((_,i)=>tile(i*2,4.5,2,3));
 requested.add(slot);
 return [...decks,room,room,...people,stone,rail]
}
function refineMobile(){
 // 只替换静态图像，不改变选牌、联机状态或当前动画。失败时仍有完整的底图。
 function improve(index,name){
  if(requested.has(index))return;
  requested.add(index);
  load('mobile-'+name).then(img=>{
   lightImages[index]=img;
   if(!world)dirty=true
  }).catch(()=>{ /* 弱网下保留首屏图，避免每帧重试。 */ })
 }
 const room=L.viewRoom(W,H).index;
 improve(room,roomName(room));
 if(s.popup==='cast'){
  const model=L.cast[s.actor].model;
  improve(7+model,'cast'+model)
 }else if(s.g){
  for(let i=0;i<5;i++)improve(i,'deck'+i);
  spots.seats.forEach(({model})=>{
   if(model!=null)improve(7+model,'cast'+model)
  })
 }
}
window.songyueBoss?.subscribe(covered=>{
 last=0;s.drag=null;s.press=null;dirty=true;
 if(covered){
  activeDrag?.();
  if(ac?.state==='running')ac.suspend().catch(()=>{});
 }else if(s.online&&s.fx)incoming(-1)
});
restore();measure();
(mobile?mobileImages():desktopImages()).then(imgs=>{
 lightImages=images=imgs;paint();boot.remove();requestAnimationFrame(frame);if(use3D)highMode();if(net&&location.hash?.includes('join='))net.form()
}).catch(()=>{
 boot.innerHTML='牌桌载入失败，请检查文件是否完整解压。<br><a href="./index.html">重试</a>　<a href="../index.html">返回棋社</a>'
});
})(globalThis.LG);
