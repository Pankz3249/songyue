// 同一浏览器内两种棋共用偏好，不随棋谱、房间或云档传播。
(() => {
 const key='songyue.effects.1', button=document.getElementById('visualSwitch');
 if(!button)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 let pref=null;
 try{pref=localStorage.getItem(key)}catch{}
 const enabled=()=>pref==='on'||(pref!=='off'&&!reduce.matches);
 function refresh(){
  const on=enabled();
  document.body.classList.toggle('enhanced',on);
  button.setAttribute('aria-checked',String(on));
  button.title=on?'关闭增强特效，保留原版反馈':'开启技能与胜负特效';
  document.getElementById('visualState').textContent=on?'开':'关';
  if(!on)window.inkFX?.stop(true);
  document.dispatchEvent(new Event('songyue-effects'));
 }
 window.inkEnabled=enabled;
 button.onclick=()=>{
  pref=enabled()?'off':'on';
  try{localStorage.setItem(key,pref)}catch{}
  refresh();
 };
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null){pref=e.newValue;refresh()}});
 window.addEventListener('pageshow',e=>{
  if(!e.persisted)return;
  try{pref=localStorage.getItem(key)}catch{}
  refresh();
 });
 reduce.addEventListener?.('change',refresh);
 refresh();
})();
