// 松间月 • 首页和同一网站内的棋局共用一个播放器。
(function(){
 'use strict';
 const landing=!!document.querySelector('main .grid a[href="./go.html"]');
 const pref='songyue.music.2';
 const playlist=[['烟花巷','Yanhuaxiang.mp3'+(/^https?:$/.test(location.protocol)?'?v=3.1':'')],['松间月','Song-Jian-Yue.mp3']];
 const $=id=>document.getElementById(id);
 let parentHub;
 try{if(window.parent!==window&&window.parent.location.origin===location.origin)parentHub=window.parent.songyueHub}catch{}
 function makePlayer(){
  let settings={enabled:true,volume:80,track:0},activated=false,failed=false,wants=false;
  const storageKey=pref+':progress';
  try{
   const s=JSON.parse(localStorage.getItem(pref));
   if(typeof s?.enabled==='boolean')settings.enabled=s.enabled;
   if(s?.track===1)settings.track=1;
   if(Number.isFinite(s?.volume))settings.volume=Math.max(1,Math.min(100,s.volume));
  }catch{}
  const track=new Audio();
  track.preload='none';track.loop=true;
  track.src='./'+playlist[settings.track][1];
  const watchers=new Set();
  function update(){
   const data={...settings,playing:!track.paused&&!track.ended,failed,wants};
   for(const fn of watchers)fn(data);
  }
  function keep(){try{localStorage.setItem(pref,JSON.stringify(settings))}catch{}}
  function bookmark(){try{if(track.currentTime>0)sessionStorage.setItem(storageKey+settings.track,String(track.currentTime))}catch{}}
  function volume(value){
   settings.volume=Math.max(1,Math.min(100,Number(value)||1));
   try{track.volume=settings.volume/100}catch{}
   keep();update();
  }
  function start(explicit=false){
   if(!settings.enabled||document.hidden||!activated||wants||!track.paused)return;
   if(failed&&!explicit)return;
   if(explicit&&track.error)track.load();
   failed=false;wants=true;update();
   const pending=track.play();
   if(pending)pending.catch(e=>{
    wants=false;
    if(e.name!=='AbortError'&&e.name!=='NotAllowedError')failed=true;
    update();
   });
  }
  function pause(){wants=false;bookmark();track.pause();update()}
  track.addEventListener('loadedmetadata',()=>{
   try{const pos=Number(sessionStorage.getItem(storageKey+settings.track));if(pos>0&&pos<track.duration-0.02)track.currentTime=pos}catch{}
  },{once:true});
  track.addEventListener('playing',()=>{wants=false;failed=false;update()});
  track.addEventListener('pause',()=>{wants=false;update()});
  track.addEventListener('error',()=>{failed=true;wants=false;update()});
  volume(settings.volume);
  document.addEventListener('visibilitychange',()=>document.hidden?pause():start());
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',()=>start());
  return {
   select(n){
    activated=true;
    if(n!==settings.track){
     pause();settings.track=n;track.src='./'+playlist[n][1];track.load();
     try{track.volume=settings.volume/100}catch{}
    }
    settings.enabled=true;keep();start(true);update();
   },
   toggle(){
    activated=true;
    if(wants||!track.paused){settings.enabled=false;pause()}
    else{settings.enabled=true;start(true)}
    keep();update();
   },
   wake(){activated=true;start()},
   volume,subscribe(fn){watchers.add(fn);update();return ()=>watchers.delete(fn)}
  };
 }
 const player=parentHub?.player||makePlayer();
 const btn=$('musicSwitch'),slider=$('musicVolume'),panel=$('musicSettings'),more=$('musicMore');
 const renderMusic=s=>{
  const on=!s.failed&&(s.playing||s.wants);
  const title=playlist[s.track][0];
  for(let i=0;i<2;i++)$('song'+i).setAttribute('aria-pressed',String(s.track===i));
  const action=s.failed?'重新加载音乐':on?'暂停音乐':'播放音乐';
  btn.classList.toggle('on',on);
  btn.classList.toggle('unavailable',s.failed);
  btn.title=action+' · '+title;
  btn.setAttribute('aria-label',btn.title);
  btn.setAttribute('aria-pressed',String(on));
  $('musicState').textContent=s.failed?'音乐未加载，请检查 MP3 文件':title+(on?' · 播放中':' · 已暂停');
  slider.value=String(s.volume);$('musicReading').textContent=s.volume+'%';
  if($('musicLabel'))$('musicLabel').textContent=s.failed?'重新加载':on?title:'播放音乐';
 };
 const detach=player.subscribe(renderMusic);
 if(parentHub){window.songyueDetach=detach;window.addEventListener('pagehide',detach,{once:true})}
 function expand(visible){
  panel.hidden=!visible;
  more.setAttribute('aria-expanded',String(visible));
 }
 btn.addEventListener('click',player.toggle);
 for(let i=0;i<2;i++)$('song'+i).addEventListener('click',()=>player.select(i));
 more.addEventListener('click',()=>expand(panel.hidden));
 slider.addEventListener('input',()=>{player.volume(slider.value);player.wake()});
 document.addEventListener('click',ev=>{
  if(ev.target.closest('#musicDesk'))return;
  expand(false);player.wake();
 },true);
 document.addEventListener('keydown',ev=>{
  if(ev.target.closest?.('#musicDesk')){
   if(ev.key==='Escape'){expand(false);more.focus()}
   if(ev.key.startsWith('Arrow'))ev.stopPropagation();
   return;
  }
  if(ev.key==='Escape')expand(false);
  if(!ev.ctrlKey&&!ev.altKey&&!ev.metaKey&&['Enter',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(ev.key))player.wake();
 },true);
 if(parentHub){
  const exit=$('home').onclick;
  $('home').onclick=()=>{if(document.body.dataset.view==='hall')parentHub.home();else exit()};
 }
 if(!landing||!/^https?:$/.test(location.protocol))return;
 const main=document.querySelector('main'),title=document.title,cover=$('switchPage'),direct=$('directPage');
 let frame=null,timeout=0;
 function retire(){
  clearTimeout(timeout);
  if(!frame)return;
  try{frame.contentWindow.songyueDetach?.();frame.contentWindow.songCloudDetach?.();frame.contentWindow.songGame?.detach?.()}catch{}
  frame.remove();frame=null;
 }
 function ready(child){
  if(!frame||child!==frame.contentWindow)return;
  clearTimeout(timeout);
  frame.style.visibility='visible';
  cover.hidden=true;
  frame.focus({preventScroll:true});
 }
 function draw(){
  const kind=location.hash.slice(1);
  retire();
  const inGame=kind==='go'||kind==='gomoku';
  main.hidden=inGame;cover.hidden=!inGame;
  document.documentElement.classList.toggle('inGame',inGame);
  if(!inGame){document.title=title;return}
  const caption=kind==='go'?'技能围棋':'技能五子棋';
  $('switchTitle').textContent=caption;
  direct.href='./'+kind+'.html';direct.hidden=true;
  frame=document.createElement('iframe');
  const panel=frame;
  frame.id='gamePage';frame.style.visibility='hidden';
  frame.title=caption;frame.allow='autoplay; clipboard-write';frame.src=direct.href;
  frame.addEventListener('load',()=>{
   if(frame!==panel||cover.hidden)return;
   try{if(panel.contentWindow.songGame)return ready(panel.contentWindow)}catch{}
   direct.hidden=false;
  });
  document.title=caption+' · 松月棋社';
  timeout=setTimeout(()=>{direct.hidden=false},3500);
  document.body.appendChild(frame);
 }
 function home(){
  if(history.state?.songyue){history.back();return}
  history.replaceState(null,'',location.pathname+location.search);draw();
 }
 window.songyueHub={player,home,ready};
 $('stopSwitch').onclick=home;
 for(const a of main.querySelectorAll('.grid a'))a.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  const kind=a.getAttribute('href').includes('gomoku')?'gomoku':'go';
  history.pushState({songyue:true},'','#'+kind);draw();
 });
 window.addEventListener('popstate',draw);
 draw();
 // On a fast, unmetered connection fetch only shared lobby resources in idle time.
 function warmLobby(){
  const conn=navigator.connection;
  if(frame||document.hidden||conn?.saveData||conn?.type==='cellular'||conn?.effectiveType&&conn.effectiveType!=='4g')return;
  for(const path of ['board-v3.css','assets/faces'+(matchMedia('(max-width:900px),(pointer:coarse) and (max-width:1200px)').matches?'-s':'')+'.webp']){
   const hint=document.createElement('link');hint.rel='prefetch';hint.href='./'+path;
   hint.as=path.endsWith('css')?'style':'image';
   document.head.appendChild(hint);
  }
 }
 if(window.requestIdleCallback)requestIdleCallback(warmLobby,{timeout:2000});else setTimeout(warmLobby,1200);
})();
