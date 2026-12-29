// 只有页面自己选择的音频才会写入本机曲库。云存档与联机均不读这个数据库。
(function(){
 'use strict';
 const landing=!!document.querySelector('main .grid a[href="./go.html"]');
 const $=id=>document.getElementById(id);
 // Resolve the common catalog relative to this script, even on a nested standalone page.
 const musicRoot=new URL('.',document.currentScript?.src||location.href);
 const pref='songyue.music.2';
 const mobile=!!navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||
  (navigator.maxTouchPoints>0&&matchMedia('(pointer:coarse),(hover:none)').matches);
 let hub;
 try{if(window.parent!==window&&window.parent.location.origin===location.origin)hub=window.parent.songyueHub}catch{}
 // Local file frames may have opaque origins. Only exchange controls and display data.
 const local=location.protocol==='file:';
 if(!hub&&local&&window.parent!==window&&window.name==='songyue-local'){
  const channel=new MessageChannel(),port=channel.port1;
  let listen=null,serial=0;
  const pending=new Map();
  port.onmessage=({data})=>{
   if(data.state)listen?.(data.state);
   if(data.ticket){pending.get(data.ticket)?.(data.result);pending.delete(data.ticket)}
  };
  const remote={subscribe(fn){listen=fn;return ()=>{listen=null;port.close()}}};
  for(const op of ['wake','toggle','volume','seek','select','remove','home'])remote[op]=arg=>port.postMessage({op,arg});
  remote.add=files=>new Promise(resolve=>{
   const ticket=++serial;pending.set(ticket,resolve);
   port.postMessage({op:'add',arg:Array.from(files),ticket});
  });
  hub={player:remote,home:remote.home};
  window.parent.postMessage('songyue-local-ready','*',[channel.port2]);
 }
 const parentHub=hub;
 function makePlayer(){
  const songs=[{id:0,name:'烟花巷',url:new URL('Yanhuaxiang.mp3',musicRoot).href+(/^https?:$/.test(location.protocol)?'?v=3.1':'')},{id:1,name:'松间月',url:new URL('Song-Jian-Yue.mp3',musicRoot).href}];
  for(const v of Array.isArray(window.SONGYUE_MUSIC)?window.SONGYUE_MUSIC:[]){
   if(!v||typeof v.file!=='string'||!v.file||/^(?:[a-z]+:|\/)|\\|\.\./i.test(v.file))continue;
   const id='site:'+v.file;
   if(!songs.some(t=>t.id===id))songs.push({id,name:String(v.name||v.file),url:new URL('./'+v.file,musicRoot).href,site:true});
  }
  const settings={enabled:true,volume:80,track:window.SONGYUE_FIRST_SONG&&songs[2]?songs[2].id:0};
  try{
   const s=JSON.parse(localStorage.getItem(pref));
   if(typeof s?.enabled==='boolean')settings.enabled=s.enabled;
   if(Number.isFinite(s?.volume))settings.volume=Math.max(1,Math.min(100,s.volume));
   if(songs.some(t=>t.id===s?.track)||typeof s?.track==='string'&&s.track.startsWith('local:'))settings.track=s.track;
  }catch{}
  const track=new Audio(),subscribers=new Set();
  track.loop=true;track.preload='metadata';
  let activated=false,wants=false,failed=false,current=null,objectURL='',note='',loaded=false,db=null,revision=0,nonce=0;
  const keep=()=>{try{localStorage.setItem(pref,JSON.stringify(settings))}catch{}};
  const media=window.navigator?.mediaSession;
  function update(){
   const state={...settings,current,elapsed:track.currentTime||0,duration:Number.isFinite(track.duration)?track.duration:0,list:songs,note,revision,failed,wants,playing:!track.paused&&!track.ended};
   for(const fn of subscribers)fn(state);
  }
  function seek(value){
   if(!Number.isFinite(value)||!Number.isFinite(track.duration)||!track.duration)return;
   track.currentTime=Math.min(track.duration,Math.max(0,value));update();
  }
  function pause(){++nonce;wants=false;track.pause();update()}
  // 只暂停本次播放。保留进度和用户的音乐偏好，回到前台由音符键继续。
  let pagePaused=false;
  function leavePage(){
   if(activated||wants||!track.paused)pagePaused=true;
   pause();
  }
  function play(explicit=false){
   if(window.songyueBoss?.hidden)return;
   if(mobile){
    if(document.hidden||pagePaused&&!explicit)return;
    if(explicit)pagePaused=false;
   }
   if(!current||!settings.enabled||!activated||(document.hidden&&!explicit)||wants||!track.paused)return;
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
  let resumeMusic=false;
  window.songyueBoss?.subscribe(covered=>{
   if(covered){
    resumeMusic=settings.enabled&&(!track.paused||wants);
    ++nonce;wants=false;track.muted=true;track.pause();
   }else{
    track.muted=false;
    if(resumeMusic&&settings.enabled)play();
    resumeMusic=false;
   }
  });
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
    track.currentTime=0;
    if(media&&window.MediaMetadata){
     try{media.metadata=new MediaMetadata({title:next.name,album:'松月棋社'})}catch{}
    }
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
    const scope=musicRoot.pathname;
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
   if(!added.length){note=duplicate?'所选曲目已在曲库中。':'请选择可播放的音频文件。';update();return {message:note}}
   note='已选中 '+added.length+' 首，正在保存…';
   switchTo(added[0].id,true);
   let saved=0;
   await ready;
   for(const item of added){
    if(!db||!songs.includes(item))continue;
    try{await transaction('readwrite',o=>o.put(item));saved++}catch{}
   }
   note=(saved===added.length?'已保存在本机浏览器。':'有 '+(added.length-saved)+' 首仅本页有效，请检查存储空间或浏览器限制。')+(missed||duplicate?' 已跳过 '+(missed+duplicate)+' 个重复或不支持的文件。':'');update();
   return {count:added.length,title:added[0].name,message:note};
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
  for(const event of ['loadedmetadata','durationchange','timeupdate','seeked'])track.addEventListener(event,update);
  track.addEventListener('playing',()=>{wants=false;failed=false;update()});
  track.addEventListener('pause',()=>{wants=false;update()});
  track.addEventListener('error',()=>{if(track.error){wants=false;failed=true;update()}});
  if(mobile){
   // 部分浏览器会在切回前台或收到系统媒体命令时自行恢复音频。
   track.addEventListener('play',()=>{if(document.hidden||pagePaused)pause()});
   document.addEventListener('freeze',leavePage);
  }
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden){if(mobile)leavePage()}
   else if(!mobile)play();
  });
  function setPlaying(on){
   if(mobile&&on&&document.hidden)return;
   activated=true;settings.enabled=on;
   if(on)play(true);else pause();
   keep();update();
  }
  if(media){
   try{media.setActionHandler('seekto',e=>seek(e.seekTime))}catch{}
   for(const action of ['play','pause','stop']){
    try{media.setActionHandler(action,()=>setPlaying(action==='play'))}catch{}
   }
  }
  window.addEventListener('pagehide',mobile?leavePage:pause);
  if(!mobile)window.addEventListener('pageshow',()=>play());
  if(songs.some(s=>s.id===settings.track))switchTo(settings.track);
  const ready=restore();
  return {
   // Recover only if the browser interrupted active playback during a view change.
   checkpoint(){
    if(mobile){leavePage();return ()=>{}}
    const active=settings.enabled&&(!track.paused||wants),token=nonce;
    return ()=>{if(active&&token===nonce&&track.paused)play()};
   },
   select(id){note='';switchTo(id,true)},
   toggle(){setPlaying(!wants&&track.paused)},
   wake(){activated=true;play()},volume,seek,add,remove,subscribe(fn){subscribers.add(fn);update();return ()=>subscribers.delete(fn)}
  };
 }
 const player=parentHub?.player||makePlayer();
 const btn=$('musicSwitch'),slider=$('musicVolume'),panel=$('musicSettings'),more=$('musicMore');
 const select=$('myMusic'),input=$('songFiles'),remove=$('delMusic');
 let seen=-1,chosen=null,draggingTime=false,signature='';
 const seekBar=$('songSeek'),clock=$('songTime');
 const time=v=>Math.floor(v/60)+':'+String(Math.floor(v%60)).padStart(2,'0');
 function showTime(value,duration){
  const str=time(value)+' / '+(duration?time(duration):'--:--');
  if(clock.textContent!==str)clock.textContent=str;
  seekBar.setAttribute('aria-valuetext',str);
 }
 seekBar.addEventListener('input',()=>{
  draggingTime=true;showTime(+seekBar.value,+seekBar.max);
 });
 function finishSeek(){
  if(!draggingTime)return;
  draggingTime=false;player.seek(+seekBar.value);
 }
 for(const e of ['change','blur','pointercancel'])seekBar.addEventListener(e,finishSeek);
 const renderMusic=s=>{
  if(chosen?.id!==s.current?.id)draggingTime=false;
  if(!draggingTime){
   seekBar.disabled=!s.duration;
   seekBar.max=s.duration||1;seekBar.value=s.elapsed||0;
   showTime(s.elapsed||0,s.duration);
  }
  const key=JSON.stringify([s.track,s.enabled,s.revision,s.volume,s.failed,s.playing,s.wants,s.note,s.current?.id]);
  if(signature===key)return;
  signature=key;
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
  $('musicNote').textContent=s.note||'可直接拖入音乐文件，仅保存在此浏览器。';
 };
 const detach=player.subscribe(renderMusic);
 // 首页、独立棋局和内嵌棋局各自接收文件，统一交给现有播放器。
 let notice,hideTimer,dragging=false,submission=0;
 function clearDrop(){
  clearTimeout(hideTimer);
  if(notice)notice.hidden=true;
  dragging=false;
 }
 function dropMessage(text,delay){
  if(!notice){
   notice=document.createElement('div');
   notice.setAttribute('role','status');
   notice.setAttribute('aria-live','polite');
   notice.style.cssText='position:fixed;z-index:2147483647;left:50%;top:12vh;transform:translateX(-50%);width:max-content;max-width:88vw;box-sizing:border-box;padding:13px 20px;border-radius:13px;border:1px solid #efc982;color:#ffedbf;background:#092927f5;box-shadow:0 8px 32px #00181877;pointer-events:none;text-align:center;white-space:pre-line;overflow-wrap:anywhere;font:500 15px/1.65 sans-serif';
  }
  const host=document.querySelector('dialog[open]')||document.body;
  if(notice.parentNode!==host)host.appendChild(notice);
  notice.textContent=text;notice.hidden=false;
  clearTimeout(hideTimer);hideTimer=setTimeout(clearDrop,delay);
 }
 function fileDrag(e){
  const dt=e.dataTransfer;
  return !!dt&&(Array.from(dt.types||[]).includes('Files')||Array.from(dt.items||[]).some(t=>t.kind==='file')||dt.files?.length>0);
 }
 function previewDrop(e){
  if(!fileDrag(e))return;
  e.preventDefault();
  e.dataTransfer.dropEffect='copy';
  if(!dragging){
   dragging=true;
   dropMessage('♫  松开即可导入音乐\n支持多首 · 仅保存在本机浏览器',1800);
  }else{
   clearTimeout(hideTimer);hideTimer=setTimeout(clearDrop,1800);
  }
 }
 document.addEventListener('dragenter',previewDrop,true);
 document.addEventListener('dragover',previewDrop,true);
 document.addEventListener('dragleave',e=>{
  if(dragging&&!e.relatedTarget){clearTimeout(hideTimer);hideTimer=setTimeout(clearDrop,100)}
 },true);
 document.addEventListener('dragend',()=>{if(dragging)clearDrop()},true);
 window.addEventListener('pagehide',clearDrop);
 document.addEventListener('drop',async e=>{
  if(!fileDrag(e))return;
  e.preventDefault();
  const files=Array.from(e.dataTransfer.files||[]);
  const ticket=++submission;
  clearDrop();
  if(!files.length){dropMessage('请直接拖入音乐文件。',3200);return}
  try{
   dropMessage('正在导入音乐…',12000);
   const result=await player.add(files);
   if(ticket!==submission||dragging)return;
   const hint=result?.count?'♫  已导入 '+result.count+' 首 · '+result.title.slice(0,40)+'\n':'';
   dropMessage(hint+(result?.message||'请选择音频文件。'),4200);
  }catch{
   if(ticket===submission&&!dragging)dropMessage('导入失败，请用音乐面板重新选择文件。',4000);
  }
 },true);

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
 btn.addEventListener('click',()=>player.toggle());
 for(let i=0;i<2;i++)$('song'+i).addEventListener('click',()=>player.select(i));
 more.addEventListener('click',()=>expand(panel.hidden));
 slider.addEventListener('input',()=>{player.volume(slider.value);player.wake()});
 document.addEventListener('click',ev=>{
  if(ev.target.closest('[data-quiet-ui]')||ev.target.closest('#musicDesk')||ev.target.closest('#homeImport'))return;
  expand(false);
  if(mobile&&ev.target.closest('.grid a, .onlineQuick a, [data-game-route], #handbook, #stopSwitch, #directPage, #home'))return;
  player.wake();
 },true);
 document.addEventListener('keydown',ev=>{
  if(ev.target.closest?.('#musicDesk')){
   if(ev.key==='Escape'){expand(false);more.focus()}
   if(ev.key.startsWith('Arrow'))ev.stopPropagation();
   return;
  }
  if(ev.key==='Escape'&&!panel.hidden){expand(false);ev.preventDefault()}
  if(!ev.ctrlKey&&!ev.altKey&&!ev.metaKey&&['Enter',' ','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(ev.key))player.wake();
 },true);
 if(parentHub&&!$('home')){
  window.songyueReturnHome=()=>parentHub.home();
  parentHub.ready?.(window);
 }else if(parentHub){
  const exit=$('home').onclick;
  $('home').onclick=()=>{if(document.body.dataset.view==='hall')parentHub.home();else exit()};
 }
 if(!landing||(!local&&!/^https?:$/.test(location.protocol)))return;
 const main=document.querySelector('main'),title=document.title,cover=$('switchPage'),direct=$('directPage');
 let frame=null,timeout=0,disconnect=null,resumeView=()=>{};
 if(local)window.addEventListener('message',event=>{
  if(!frame||event.source!==frame.contentWindow||event.data!=='songyue-local-ready'||!event.ports?.[0]||disconnect)return;
  const port=event.ports[0],active=frame;
  const display=({id,name,local,site})=>({id,name,local,site});
  const off=player.subscribe(state=>port.postMessage({state:{...state,list:state.list.map(display),current:state.current&&display(state.current)}}));
  disconnect=()=>{off();port.close()};
  port.onmessage=async({data:{op,arg,ticket}})=>{
   if(frame!==active)return;
   if(op==='home')return home();
   if(op==='add'){
    const result=await player.add(arg);
    if(frame===active)port.postMessage({ticket,result});
   }else if(['wake','toggle','volume','seek','select','remove'].includes(op))player[op](arg);
  };
  ready(event.source);
 });
 function retire(){
  clearTimeout(timeout);
  if(!frame)return;
  disconnect?.();disconnect=null;
  try{frame.contentWindow.songyueQuickDetach?.();frame.contentWindow.songyueDetach?.();frame.contentWindow.songCloudDetach?.();frame.contentWindow.songGame?.detach?.()}catch{}
  frame.remove();frame=null;
 }
 function ready(child){
  if(!frame||child!==frame.contentWindow)return;
  clearTimeout(timeout);
  frame.style.visibility='visible';
  cover.hidden=true;
  if(!window.songyueBoss?.hidden)frame.focus({preventScroll:true});
  resumeView();
 }
 function draw(){
  const [route,invite]=location.hash.slice(1).split('#',2),online=route.endsWith('-online'),kind=route.replace(/-online$/,'');
  resumeView=player.checkpoint();
  retire();
  const extra=window.songyuePages?.get(kind);
  const inGame=!!extra||kind==='go'||kind==='gomoku';
  main.hidden=inGame;cover.hidden=!inGame;
  document.documentElement.classList.toggle('inGame',inGame);
  if(!inGame){if(window.songyueBoss)window.songyueBoss.title(title);else document.title=title;resumeView();return}
  const caption=extra?.caption||(kind==='go'?'技能围棋':'技能五子棋');
  $('switchTitle').textContent=caption;
  const token=/^(room|direct)=/.test(invite||'')?'#'+invite:online?'#online':'';
  if(invite)history.replaceState(history.state,'',location.pathname+location.search+'#'+route);
  const page=extra?.page||'./'+kind+'.html',version=extra?.version||(kind==='go'?'681':'640');
  direct.href=page+'?standalone=1&v='+version+token;direct.hidden=true;
  frame=document.createElement('iframe');
  const panel=frame;
  frame.id='gamePage';frame.style.visibility='hidden';
  frame.title=caption;frame.allow='autoplay; clipboard-write'+(extra?'':'; accelerometer; gyroscope');if(local)frame.name='songyue-local';
  frame.src=page+(local?'':'?v='+version)+token;
  frame.addEventListener('load',()=>{
   if(frame!==panel||cover.hidden)return;
   try{if(panel.contentWindow.songGame)return ready(panel.contentWindow)}catch{}
   direct.hidden=false;
  });
  if(window.songyueBoss)window.songyueBoss.title(caption+' · 松月棋社');else document.title=caption+' · 松月棋社';
  timeout=setTimeout(()=>{direct.hidden=false},3500);
  document.body.appendChild(frame);
 }
 function home(){
  if(history.state?.songyue){history.back();return}
  history.replaceState(null,'',location.pathname+location.search);draw();
 }
 window.songyueHub={player,home,ready};
 $('stopSwitch').onclick=home;
 for(const a of main.querySelectorAll('.grid a, .onlineQuick a, a[data-game-route]'))a.addEventListener('click',e=>{
  if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
  e.preventDefault();
  const href=a.getAttribute('href'),kind=a.dataset.gameRoute||(href.includes('gomoku')?'gomoku':'go')+(href.includes('#online')?'-online':'');
  history.pushState({songyue:true},'','#'+kind);draw();
 });
 window.addEventListener('popstate',draw);
 draw();
 // On a fast, unmetered connection fetch only shared lobby resources in idle time.
 function warmLobby(){
  const conn=navigator.connection;
  if(frame||document.hidden||conn?.saveData||conn?.type==='cellular'||conn?.effectiveType&&conn.effectiveType!=='4g')return;
  for(const path of ['board-v3.css?v=570','assets/faces'+(matchMedia('(max-width:900px),(pointer:coarse) and (max-width:1200px)').matches?'-s':'')+'.webp']){
   const hint=document.createElement('link');hint.rel='prefetch';hint.href='./'+path;
   hint.as=path.includes('.css')?'style':'image';
   document.head.appendChild(hint);
  }
 }
 if(window.requestIdleCallback)requestIdleCallback(warmLobby,{timeout:2000});else setTimeout(warmLobby,1200);
})();
