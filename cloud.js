(function(){
'use strict';
// Older embedded webviews may implement the element without showModal().
function supportDialog(d){
 if(!d||typeof d.showModal==='function')return;
 const layer=document.createElement('div');
 layer.className='modalShade';layer.hidden=true;
 document.body.appendChild(layer);
 d.classList.add('basicDialog');
 d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
 let previous,overflow;
 if(!('open' in d))Object.defineProperty(d,'open',{get(){return this.hasAttribute('open')}});
 d.showModal=function(){
  if(d.open)return;
  previous=document.activeElement;overflow=document.body.style.overflow;
  document.body.style.overflow='hidden';layer.hidden=false;d.setAttribute('open','');
  d.querySelector('button')?.focus();
 };
 d.close=function(){
  if(!d.open)return;
  d.removeAttribute('open');layer.hidden=true;document.body.style.overflow=overflow;
  previous?.focus?.({preventScroll:true});
  d.dispatchEvent(new Event('close'));
 };
 function dismiss(){
  if(d.open&&d.dispatchEvent(new Event('cancel',{cancelable:true})))d.close();
 }
 layer.onclick=dismiss;
 document.addEventListener('keydown',e=>{
  if(!d.open)return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();dismiss()}
  if(e.key==='Tab'){
   const buttons=Array.from(d.querySelectorAll('button:not(:disabled),a[href],input,textarea,[tabindex="0"]')).filter(x=>x.offsetWidth);
   const first=buttons[0],last=buttons[buttons.length-1];
   if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
   else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
  }
 },true);
}
supportDialog(document.getElementById('dialog'));

const C=window.SongCore;
if(!C)return;
const $=id=>document.getElementById(id);
const chip=$('cloudChip');
let host;
try{if(parent!==window&&parent.location.origin===location.origin)host=parent.songSave}catch{}
if(host){
 window.songSave=host;
 host.attach(window,chip);
 return;
}
const endpoint=(window.SONGYUE_SYNC||'').trim().replace(/\/+$/,'');
const configured=/^https:\/\/[^/?#]+$/i.test(endpoint)&&!!window.crypto?.subtle&&location.protocol!=='file:';
const store='songyue.profile.1:'+endpoint,tmp=store+':register',backup=store+':restore';
const get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}};
const put=(k,o)=>localStorage.setItem(k,JSON.stringify(o));
const readGuest=()=>Object.fromEntries(C.keys.flatMap(k=>{
 const d=get(k);return d?.v===5?[ [k,C.progress(d)] ]:[];
}));
const names=['技能五子棋','技能围棋'];
const clock=t=>t?new Date(t).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit'}):'尚未上传';
let p=get(store),busy=false,stale=false,conflict=null,pending=false,error='',note='',timer,lastPush=0,retryAt=0;
let child=null,childChip=null;
const game=()=>child?.songGame||window.songGame;
const safe=()=>!game()||game().safe();
const refresh=()=>game()?.refresh();
const isDirty=()=>!!p&&C.dirty(p);
const el=document.createElement('dialog');el.id='cloudBox';el.setAttribute('aria-labelledby','cloudTitle');
document.body.appendChild(el);supportDialog(el);
el.innerHTML='<div class="cHead"><h2 id="cloudTitle">云存档</h2><button id="cClose" aria-label="关闭存档面板">×</button></div><div id="cMain"></div><div id="cNote" role="status"></div>';
$('cClose').onclick=()=>el.close();
el.addEventListener('close',()=>{if($('cCode'))$('cCode').value='';if($('cLogin'))$('cLogin').value=''}) ;
function summary(games){
 return C.keys.map((k,i)=>{
  const g=games[k];if(!g)return names[i]+' · 暂无进度';
  const t=g.slots[7]?.g?.run,slow=g.slots[17]?.g?.run;
  const last=g.slots[g.last]?.g;
  return names[i]+' · '+Object.values(g.slots).filter(slot=>slot?.g?.mode!==0).length+' 个存档 · '+(g.meta.xp||0)+' 经验'+(t?.floor!=null?' · 爬塔第 '+(t.tier||1)+' 层第 '+(1+t.floor)+' 关':'')+(slow?.floor!=null?' · 非对称爬塔第 '+(slow.tier||1)+' 层第 '+(1+slow.floor)+' 关':'')+(last?.log?.length?' · 最近 '+last.log.length+' 手':'');
 }).join('\n');
}
function status(){
 if(stale)return '本机存档已变化，请刷新';
 if(busy)return '同步中…';
 if(!p)return '存档与同步';
 if(conflict)return '进度冲突 · 请选择';
 if(pending)return '云端有更新 · 请回大厅';
 if(error)return '待重试 · 存档';
 if(isDirty())return '已存本机 · 待上传';
 return p.name+' · 已同步';
}
function paint(){
 for(const b of [chip,childChip])if(b){
  b.querySelector('span').textContent=status();
  b.classList.toggle('attention',!!(stale||conflict||pending||error));
  b.title=p?'上次云端保存 '+clock(p.updated):'管理存档与跨设备同步';
 }
 $('cNote').textContent=stale?'其他页面已修改存档。请刷新后继续。':busy?'正在连接云端…':error||note;
 for(const b of el.querySelectorAll('#cMain [data-net]'))b.disabled=busy||stale;
}
function show(){
 const root=$('cMain');root.textContent='';
 const add=(tag,txt,cl='')=>{const n=document.createElement(tag);n.textContent=txt;n.className=cl;root.append(n);return n};
 function button(txt,fn,style='',net=true){
  const b=add('button',txt,style);
  if(net)b.dataset.net='1';
  b.onclick=async()=>{try{await fn()}catch(e){error=e.message||'操作失败，请检查浏览器存储';paint()}};
  return b;
 }
 $('cloudTitle').textContent=p?p.name+' · 云存档':'存档与同步';
 if(stale){button('刷新页面',()=>location.reload(),'primary',false);paint();return}
 if(p){
  add('p','上次云端保存 '+clock(p.updated)+(isDirty()?'，本机还有新进度。':''));
  add('div',summary(p.games),'cSummary');
  if(conflict){
   const affected=C.merge(p,conflict).conflicts.map(k=>names[C.keys.indexOf(k)]);
   add('p','两端都改过'+affected.join('、')+'。以下是云端进度，选择只影响冲突棋种。');
   add('div',clock(conflict.updated)+'\n'+summary(conflict.games),'cSummary');
   if(safe()){
    button('保留本机并上传',()=>choose('local'),'primary');
    button('使用云端进度',()=>choose('remote'));
   }else add('p','请先返回大厅再处理，当前棋局继续保存在本机。');
  }else{
   if(pending)add('p','云端进度已变化，请先返回大厅刷新。');
   button('立即同步',()=>sync(true),'primary');
  }
  button('查看同步码',()=>{
   const field=$('cCode');field.hidden=!field.hidden;
   if(!field.hidden){field.value=C.code(p);field.focus();field.select()}
   else field.value='';
  },'',false);
  button('复制同步码',async()=>{
   try{await navigator.clipboard.writeText(C.code(p));note='同步码已复制，请只粘贴到自己的设备。';paint()}
   catch{const f=$('cCode');f.hidden=false;f.value=C.code(p);f.focus();f.select()}
  },'',false);
  const f=add('input','');f.id='cCode';f.readOnly=true;f.hidden=true;f.setAttribute('aria-label','同步码');
  add('small','同步码相当于钥匙。请单独保管，勿发给其他人。新设备只需粘贴一次。');
  if(safe())button('退出此账号',()=>{
   if(isDirty()||conflict||pending){note='请先同步或处理冲突。';paint();return}
   if(!confirm('已另存同步码？退出将清除此账号在本机的登录信息和联机记录，恢复原来的游客进度。'))return;
   localStorage.removeItem(store);localStorage.removeItem(tmp);localStorage.removeItem(backup);p=null;note='已切回本机游客存档';error='';refresh();show();
  });
 }else{
  add('div',summary(readGuest()),'cSummary');
  if(!configured)add('p',location.protocol==='file:'?'本地文件模式可导出进度。请在部署后的网页导入，再使用云同步。':'本机自动存档已开启。站点尚未连接云服务，可先用备份文件换设备。站长配置见 SYNC.md。');
  else if(!safe())add('p','请返回大厅再创建账号或登录。');
  else{
   add('p','首次使用只填昵称，自动带入本机进度。换设备请粘贴原设备的完整同步码，游客存档会单独保留。');
   const field=add('input','');field.id='cLogin';field.type='password';field.autocomplete='off';field.maxLength=50;
   field.placeholder='新昵称或完整同步码';field.setAttribute('aria-label',field.placeholder);
   field.type='text';field.spellcheck=false;field.autocapitalize='none';
   field.oninput=()=>{field.type=field.value.includes('.')?'password':'text'};
   const go=button('建档或登录',()=>login(field.value),'primary');
   field.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();go.click()}};
   if(get(tmp))button('重试上次建档',()=>login(get(tmp).name));
   add('small','昵称可用 1–20 个汉字、字母、数字、短横线或下划线。英文不区分大小写。');
  }
 }
 add('h3','本地备份');
 const download=games=>{
  const url=URL.createObjectURL(new Blob([JSON.stringify({format:'songyue-1',games})],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='songyue-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);
 };
 button('导出进度',()=>download(p?p.games:readGuest()),'',false);
 if(get(backup))button('导出替换前备份',()=>download(get(backup)),'',false);
 if(safe())button('导入进度',()=>{
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json';
  input.onchange=async()=>{
   try{
    const file=input.files[0];if(!file||!safe()||busy||stale)return;
    if(file.size>2400000)throw Error('文件过大');
    const imported=validateFile(await file.text());
    if(!safe()||busy||stale||!confirm('仅导入你自己导出的文件。将替换以下有数据的棋种，其他棋种不变。\n'+summary(imported)))return;
    put(backup,p?p.games:readGuest());
    if(p){
     const next=C.copy(p);
     for(const [k,g] of Object.entries(imported)){next.games[k]=g;next.stamps[k]=C.id()}
     persist(next);schedule(500);
    }else{
     for(const [k,g] of Object.entries(imported)){
      const old=get(k);put(k,{...g,sound:old?.sound??true,room:old?.room,active:false});
     }
    }
    refresh();note='导入完成，原进度已备份。';error='';show();
   }catch(e){error='导入失败，请检查文件和可用存储空间。';paint()}
  };input.click();
 });
 add('small','备份不含同步码和好友房间。文件包含棋局与暗牌，请自行保管。');
 paint();
}
function validateFile(raw){
 const obj=JSON.parse(raw,(key,val)=>{
  if(['__proto__','constructor','prototype'].includes(key)||/[<>"'\x60&]/.test(key)||typeof val==='string'&&/[<>"'\x60&]/.test(val))throw Error('格式不符');
  return val;
 });
 if(obj?.format!=='songyue-1')throw Error('格式不符');
 const result={};
 for(const [k,g] of Object.entries(C.check(obj.games))){
  for(const slot of Object.values(g.slots)){
   for(const a of [slot.g,slot.prev])if(a){
    if(!a.run||!Array.isArray(a.run.items)||a.ps?.length!==3||!Array.isArray(a.log)||!Array.isArray(a.b)||a.b.length!==(C.keys[0]===k?225:[9,13].includes(a.n)?a.n*a.n:-1))throw Error('棋局无效');
   }
  }
  result[k]=C.progress(g);
 }
 return result;
}
function open(){note='';show();if(!el.open)el.showModal()}
function persist(next){
 if(stale)throw Error('请刷新页面');
 const saved=get(store);
 if((saved?.version||'')!==(p?.version||'')){stale=true;paint();throw Error('另一页已更新进度，请刷新')}
 next.version=C.id();put(store,next);p=next;
}
function schedule(ms){
 if(!p||stale||conflict||!configured)return;
 clearTimeout(timer);timer=setTimeout(()=>sync(false),ms);
}
async function login(text){
 if(!safe()||busy||p)return;
 const input=text.trim(),name=C.norm(input),existing=input.includes('.');
 if(!existing&&!C.valid(name))throw Error('请输入有效昵称或完整同步码');
 busy=true;error=note='';paint();
 try{
  let next;
  if(existing)next=await C.api(endpoint,C.parse(input),'get');
  else{
   const old=get(tmp);
   next=C.profile(name,readGuest());
   if(old?.name===name)next.key=old.key;
   put(tmp,{name,key:next.key});
   try{
    const saved=await C.api(endpoint,next,'create');
    Object.assign(next,saved);next.base={...next.stamps};
   }catch(e){
    if(e.status!==409)throw e;
    if(old?.name!==name){localStorage.removeItem(tmp);throw e}
    next=await C.api(endpoint,next,'get');
   }
  }
  if(!safe())throw Error('请回到大厅重新登录。');
  persist(next);localStorage.removeItem(tmp);localStorage.removeItem(backup);refresh();
  note=existing?'已载入云端存档。':'建档成功，请复制同步码，换设备时需要它。';
 }catch(e){error=e.message}
 finally{busy=false;if(p)show();paint()}
}
async function choose(choice){
 if(!p||!conflict||busy||!safe())return;
 const {out}=C.merge(p,conflict,choice);
 put(backup,choice==='local'?conflict.games:p.games);
 persist(out);conflict=null;pending=false;refresh();show();await sync(true);
}
async function sync(manual=false){
 if(!p||busy||stale||conflict||!configured)return;
 timerActive=false;
 if(!manual&&Date.now()<retryAt){schedule(retryAt-Date.now()+100);return}
 clearTimeout(timer);busy=true;error=note='';paint();
 try{
  for(let n=0;n<3;n++){
   if(isDirty()){
    const snap=C.copy(p);
    try{
     const written=await C.api(endpoint,snap,'put');
     persist({...p,...written,base:snap.stamps});lastPush=Date.now();pending=false;break;
    }catch(e){if(e.status!==409)throw e}
   }
   const remote=await C.api(endpoint,p,'get');
   if(remote.sha===p.sha){pending=false;break}
   const {out,conflicts}=C.merge(p,remote);
   if(conflicts.length){conflict=remote;pending=false;break}
   if(!safe()){pending=true;break}
   persist(out);pending=false;refresh();
   if(!isDirty())break;
  }
  retryAt=0;
  if(!conflict&&!pending&&!isDirty())note='已与云端同步';
 }catch(e){error=e.message+'。本机进度已保留。';retryAt=Date.now()+(e.status===429?120000:45000)}
 finally{
  busy=false;
  if(!conflict&&!pending&&isDirty())schedule(Math.max(15000,retryAt-Date.now()));
  if(el.open&&(p||conflict)&&!$('cCode')?.value)show();else paint();
 }
}
window.songSave={
 get signed(){return !!p},
 device(k){return C.copy(p?.device?.[k]||{})},
 read(k){return C.load(p,k)},
 write(k,data,init=false){
  const n=C.copy(p);
  if(init&&!p.games[k])return;
  C.edit(n,k,data);
  if(JSON.stringify(n)===JSON.stringify(p))return;
  try{persist(n)}catch(e){error='本机存储写入失败，请保留当前页面并检查浏览器空间。';paint();throw e}
  if(isDirty()&&!timerActive){schedule(Math.max(3500,lastPush+20000-Date.now()));timerActive=true}
  paint();
 },
 hall(){timerActive=false;if(isDirty()||pending)schedule(350)},
 attach(w,b){
  child=w;childChip=b;b.onclick=open;paint();
  w.songCloudDetach=()=>{if(child===w){child=childChip=null;this.hall()}};
  w.addEventListener('pagehide',w.songCloudDetach,{once:true});
 },
 sync,validateFile
};
let timerActive=false;
chip.onclick=open;paint();
window.addEventListener('storage',e=>{if(e.key===store||e.key===null){stale=true;paint()}});
window.addEventListener('online',()=>schedule(200));
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden)schedule(300);
 else if(isDirty())sync();
});
window.addEventListener('pageshow',e=>{if(e.persisted)schedule(300)});
window.setInterval(()=>{if(p&&!document.hidden&&!busy&&!stale&&!conflict&&(isDirty()||safe()))sync()},65000);
if(p)schedule(120);
})();
