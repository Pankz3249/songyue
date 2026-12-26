// 只有页面自己选择的音频才会写入本机曲库。云存档与联机均不读这个数据库。
(function(){
 'use strict';
 const landing=!!document.querySelector('main .grid a[href="./go.html"]');
 const $=id=>document.getElementById(id);
 const pref='songyue.music.2';
 let hub;
 try{if(window.parent!==window&&window.parent.location.origin===location.origin)hub=window.parent.songyueHub}catch{}
 const parentHub=hub;
 function makePlayer(){
  const songs=[{id:0,name:'烟花巷',url:'./Yanhuaxiang.mp3'+(/^https?:$/.test(location.protocol)?'?v=3.1':'')},{id:1,name:'松间月',url:'./Song-Jian-Yue.mp3'}];
  for(const v of Array.isArray(window.SONGYUE_MUSIC)?window.SONGYUE_MUSIC:[]){
   if(!v||typeof v.file!=='string'||!v.file||/^(?:[a-z]+:|\/)|\\|\.\./i.test(v.file))continue;
   const id='site:'+v.file;
   if(!songs.some(t=>t.id===id))songs.push({id,name:String(v.name||v.file),url:'./'+v.file,site:true});
  }
  const settings={enabled:true,volume:80,track:window.SONGYUE_FIRST_SONG&&songs[2]?songs[2].id:0};
  try{
   const s=JSON.parse(localStorage.getItem(pref));
   if(typeof s?.enabled==='boolean')settings.enabled=s.enabled;
   if(Number.isFinite(s?.volume))settings.volume=Math.max(1,Math.min(100,s.volume));
   if(songs.some(t=>t.id===s?.track)||typeof s?.track==='string'&&s.track.startsWith('local:'))settings.track=s.track;
  }catch{}
  const track=new Audio(),subscribers=new Set();
  track.loop=true;track.preload='none';
  let activated=false,wants=false,failed=false,current=null,objectURL='',note='',loaded=false,db=null,revision=0,nonce=0;
  const keep=()=>{try{localStorage.setItem(pref,JSON.stringify(settings))}catch{}};
  function update(){
   const state={...settings,current,list:songs,note,revision,failed,wants,playing:!track.paused&&!track.ended};
   for(const fn of subscribers)fn(state);
  }
  function bookmark(){
   try{if(current&&track.currentTime>0)sessionStorage.setItem(pref+':progress'+current.id,String(track.currentTime))}catch{}
  }
  function pause(){++nonce;wants=false;bookmark();track.pause();update()}
  function play(explicit=false){
   if(!current||!settings.enabled||!activated||document.hidden||wants||!track.paused)return;
   if(failed&&!explicit)return;
   if(explicit&&track.error)track.load();
   failed=false;wants=true;update();
   const token=++nonce;
   const fail=e=>{
    if(token!==nonce)return;
    wants=false;failed=!['NotAllowedError','AbortError'].includes(e?.name);update()
   };
   try{track.play()?.catch(fail)}catch(e){fail(e)}
  }
  function volume(v){settings.volume=Math.min(100,Math.max(1,+v||1));try{track.volume=settings.volume/100}catch{}keep();update()}
  function switchTo(id,explicit=false){
   const next=songs.find(t=>t.id===id)||songs[0];
   if(explicit){settings.enabled=true;activated=true}
   if(next!==current){
    pause();failed=false;
    const old=objectURL;
    current=next;settings.track=next.id;
    objectURL=next.blob?URL.createObjectURL(next.blob):'';
    track.src=objectURL||next.url;
    if(old)URL.revokeObjectURL(old);
    try{track.volume=settings.volume/100}catch{}
   }
   keep();play(explicit);update();
  }
  function transaction(mode,run){
   return new Promise((resolve,reject)=>{
    const tx=db.transaction('audio',mode),req=run(tx.objectStore('audio'));
    tx.oncomplete=()=>resolve(req.result);tx.onerror=tx.onabort=()=>reject(tx.error);
   });
  }
  function fallback(){
   note='本机曲库不可用，导入的歌仅在当前页面有效。';update();
  }
  async function restore(){
   try{
    if(!window.indexedDB)throw Error('no database');
    const scope=new URL('.',location.href).pathname;
    db=await new Promise((resolve,reject)=>{
     const req=indexedDB.open('songyue-audio:'+scope,1);
     req.onupgradeneeded=()=>req.result.createObjectStore('audio',{keyPath:'id'});
     req.onerror=req.onblocked=()=>reject(req.error);
     req.onsuccess=()=>resolve(req.result);
    });
    db.onversionchange=()=>{db.close();db=null;fallback()};
    const rows=await transaction('readonly',o=>o.getAll());
    for(const item of rows)if(item?.blob instanceof Blob&&typeof item.id==='string'&&item.id.startsWith('local:')&&!songs.some(s=>s.id===item.id))songs.push(item);
    revision++;
   }catch{db=null;fallback()}
   loaded=true;
   if(!current)switchTo(settings.track);
   update();
  }
  async function add(files){
   const list=Array.from(files);if(!list.length)return;
   let missed=0,duplicate=0;const added=[];
   for(const file of list){
    if(!file.size||!(/\.(mp3|m4a|aac|wav|flac|ogg|opus|webm)$/i.test(file.name)||file.type?.startsWith('audio/'))){missed++;continue}
    const id='local:'+file.name+'|'+file.size+'|'+file.lastModified;
    const known=songs.find(t=>t.id===id);
    if(known){duplicate++;continue}
    const item={id,name:file.name.replace(/\.[^.]+$/,'')||'我的音乐',blob:file,local:true};
    songs.push(item);added.push(item);revision++;
   }
   if(!added.length){note=duplicate?'所选曲目已在曲库中。':'请选择可播放的音频文件。';update();return}
   note='已选中 '+added.length+' 首，正在保存…';
   switchTo(added[0].id,true);
   let saved=0;
   await ready;
   for(const item of added){
    if(!db||!songs.includes(item))continue;
    try{await transaction('readwrite',o=>o.put(item));saved++}catch{}
   }
   note=(saved===added.length?'已保存在本机浏览器。':'有 '+(added.length-saved)+' 首仅本页有效，请检查存储空间或浏览器限制。')+(missed||duplicate?' 已跳过 '+(missed+duplicate)+' 个重复或不支持的文件。':'');update();
  }
  async function remove(id){
   const item=songs.find(s=>s.id===id);
   if(!item?.local)return;
   await ready;
   try{if(db)await transaction('readwrite',o=>o.delete(id))}catch{note='移除失败，请检查浏览器存储权限。';update();return}
   if(!songs.includes(item))return;
   songs.splice(songs.indexOf(item),1);revision++;
   if(current===item)switchTo(0);
   note='已移出曲库，设备上的原文件保留。';update();
  }
  track.addEventListener('loadedmetadata',()=>{
   try{const pos=Number(sessionStorage.getItem(pref+':progress'+current.id));if(pos>0&&pos<track.duration-.1)track.currentTime=pos}catch{}
  });
  track.addEventListener('playing',()=>{wants=false;failed=false;update()});
  track.addEventListener('pause',()=>{wants=false;update()});
  track.addEventListener('error',()=>{if(track.error){wants=false;failed=true;update()}});
  document.addEventListener('visibilitychange',()=>document.hidden?pause():play());
  window.addEventListener('pagehide',pause);
  window.addEventListener('pageshow',()=>play());
  if(songs.some(s=>s.id===settings.track))switchTo(settings.track);
  const ready=restore();
  return {
   select(id){note='';switchTo(id,true)},
   toggle(){activated=true;if(wants||!track.paused){settings.enabled=false;pause()}else{settings.enabled=true;play(true)}keep();update()},
   wake(){activated=true;play()},volume,add,remove,subscribe(fn){subscribers.add(fn);update();return ()=>subscribers.delete(fn)}
  };
 }
 const player=parentHub?.player||makePlayer();
 const btn=$('musicSwitch'),slider=$('musicVolume'),panel=$('musicSettings'),more=$('musicMore');
 const select=$('myMusic'),input=$('songFiles'),remove=$('delMusic');
 let seen=-1,chosen=null;
 const renderMusic=s=>{
  const on=!s.failed&&(s.playing||s.wants);
  const title=s.current?.name||'正在读取本机曲库';
  for(let i=0;i<2;i++)$('song'+i).setAttribute('aria-pressed',String(s.track===i));
  const action=s.failed?'重新加载音乐':on?'暂停音乐':'播放音乐';
  btn.classList.toggle('on',on);btn.classList.toggle('unavailable',s.failed);
  btn.title=action+' · '+title;
  btn.setAttribute('aria-label',btn.title);btn.setAttribute('aria-pressed',String(on));
  $('musicState').textContent=s.failed?'无法播放，请更换曲目或格式':title+(on?' · 播放中':' · 已暂停');
  slider.value=String(s.volume);$('musicReading').textContent=s.volume+'%';
  if($('musicLabel'))$('musicLabel').textContent=s.failed?'重新加载':on?title:'播放音乐';
  if(seen!==s.revision){
   select.textContent='';
   for(let i=0;i<s.list.length;i++){
    const option=document.createElement('option'),item=s.list[i];
    option.value=String(item.id);
    option.textContent=(item.local?'本机 · ':item.site?'站点 · ':'内置 · ')+item.name;
    select.appendChild(option);
   }
   seen=s.revision;
  }
  select.value=String(s.track);chosen=s.current;
  remove.hidden=!chosen?.local;
  $('musicNote').textContent=s.note||'导入仅保存在此浏览器，不上传。';
 };
 const detach=player.subscribe(renderMusic);
 if(parentHub){window.songyueDetach=detach;window.addEventListener('pagehide',detach,{once:true})}
 select.onchange=()=>player.select(['0','1'].includes(select.value)?+select.value:select.value);
 $('addMusic').onclick=()=>input.click();
 input.onchange=()=>{const files=Array.from(input.files||[]);input.value='';player.add(files)};
 remove.onclick=()=>{if(chosen?.local&&confirm('从本机曲库移除「'+chosen.name+'」？不会删除设备原文件。'))player.remove(chosen.id)};
 function expand(visible){
  panel.hidden=!visible;
  more.setAttribute('aria-expanded',String(visible));
 }
 if($('homeImport'))$('homeImport').onclick=e=>{e.stopPropagation();expand(true);input.click()};
 btn.addEventListener('click',player.toggle);
 for(let i=0;i<2;i++)$('song'+i).addEventListener('click',()=>player.select(i));
 more.addEventListener('click',()=>expand(panel.hidden));
 slider.addEventListener('input',()=>{player.volume(slider.value);player.wake()});
 document.addEventListener('click',ev=>{
  if(ev.target.closest('#musicDesk')||ev.target.closest('#homeImport'))return;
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
  const route=location.hash.slice(1),online=route.endsWith('-online'),kind=route.replace(/-online$/,'');
  retire();
  const inGame=kind==='go'||kind==='gomoku';
  main.hidden=inGame;cover.hidden=!inGame;
  document.documentElement.classList.toggle('inGame',inGame);
  if(!inGame){document.title=title;return}
  const caption=kind==='go'?'技能围棋':'技能五子棋';
  $('switchTitle').textContent=caption;
  direct.href='./'+kind+'.html'+(online?'#online':'');direct.hidden=true;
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
 for(const a of main.querySelectorAll('.grid a, .onlineQuick a'))a.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  const href=a.getAttribute('href'),kind=(href.includes('gomoku')?'gomoku':'go')+(href.includes('#online')?'-online':'');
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
