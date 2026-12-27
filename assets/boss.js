// 松月棋社 · 桌面快捷切换。遮挡层在开局前布局，按键路径不访问存储或网络。
(()=>{
 'use strict';
 if(navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||
    navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)return;
 const storageKey='songyue.quick-screen.1',channel='songyue-quick-602';
 const presets={code:'F8',mods:0};
 const allowed=/^(?:Key[A-Z]|Digit[0-9]|F(?:[1-9]|1[0-9]|2[0-4])|Numpad(?:[0-9]|Add|Subtract|Multiply|Divide|Decimal)|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Space|Insert|Delete|Home|End|PageUp|PageDown|Pause|ScrollLock|Arrow(?:Down|Up|Right|Left))$/;
 const valid=x=>x&&allowed.test(x.code)&&Number.isInteger(x.mods)&&x.mods>=0&&x.mods<16;
 const mods=e=>(e.ctrlKey?1:0)|(e.altKey?2:0)|(e.shiftKey?4:0)|(e.metaKey?8:0);
 const code=e=>e.code||e.key;
 function label(k){
  const names={Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Space:'空格'};
  const a=['Ctrl','Alt','Shift','⌘'].filter((v,i)=>k.mods&(1<<i));
  return [...a,names[k.code]||k.code.replace(/^(Key|Digit)/,'').replace('Numpad','小键盘 ')].join(' + ')
 }
 let binding=presets,hidden=false,recording=false,remote=false,root=null,child=null;
 try{const k=JSON.parse(localStorage.getItem(storageKey));if(valid(k))binding=k}catch{}
 const listeners=new Set();
 // The file:// parent and its embedded game can have separate event queues.
 // Blank the child immediately while the host promotes its prepared page.
 let shade;
 if(parent!==window){
  try{if(frameElement?.id==='gamePage')root=parent.songyueBoss}catch{}
  remote=!root&&location.protocol==='file:'&&window.name==='songyue-local'
 }
 if(remote){
  shade=document.createElement('div');
  shade.style.cssText='position:fixed;inset:0;z-index:2147483647;background:white;will-change:opacity;opacity:0;pointer-events:none';
  document.body.appendChild(shade)
 }
 function notify(v){
  hidden=v;
  for(const f of listeners)try{f(v)}catch{}
 }
 const api=window.songyueBoss={
  get hidden(){return hidden},
  subscribe(f){listeners.add(f);if(hidden)f(true);return ()=>listeners.delete(f)},
  receive(v,k){if(k&&valid(k))setKey(k);if(v!==hidden)notify(v)}
 };
 // Opaque file:// frames use a small command channel, never forward typed keys.
 const leader=!root&&!remote;
 const send=(dest,op,extra)=>dest.postMessage({channel,op,...extra},'*');
 const frame=()=>document.getElementById('gamePage')?.contentWindow;
 function dispatch(op){
  if(root)return root[op]();
  if(remote){if(op==='toggle'&&!hidden)shade.style.opacity='1';send(parent,op);return}
  api[op]()
 }
 const widgets=[];
 function setKey(k){
  binding=k;
  for(const btn of widgets)btn.lastElementChild.textContent=label(k);
  if(leader){
   display.textContent=label(k);
   if(child)child.receive(hidden,k);
   else if(location.protocol==='file:'&&frame())send(frame(),'sync',{hidden,k})
  }
 }
 function addButton(){
  const dock=document.getElementById('musicDock')||document.getElementById('musicSettings');
  if(!dock)return;
  const btn=document.createElement('button');
  btn.type='button';btn.id='quickSetup';btn.title='自定义老板键';btn.dataset.quietUi='';
  btn.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.6" fill="none" aria-hidden="true"><rect x="1.5" y="5" width="21" height="14" rx="3"/><path d="M5 9h2m1 0h2m1 0h2m1 0h2m1 0h2M5 12h2m1 0h2m1 0h2m1 0h2m1 0h2M8 15h8"/></svg>老板键 <kbd></kbd>';
  btn.style.cssText='display:flex;gap:7px;align-items:center;justify-content:center;min-height:38px;max-width:100%;padding:5px 13px;color:#f9dca2;background:#0e3030;border:1px solid #dabc837d;border-radius:18px;font:14px/1.4 system-ui,sans-serif;cursor:pointer';
  btn.lastElementChild.style.cssText='font:600 12px system-ui;color:#fff1d5;white-space:normal';
  btn.lastElementChild.textContent=label(binding);widgets.push(btn);dock.appendChild(btn);
  btn.onclick=()=>{
   if(dock.id==='musicSettings'){dock.hidden=true;document.getElementById('musicMore')?.setAttribute('aria-expanded','false')}
   dispatch('settings')
  }
 }
 function consume(e){e.preventDefault();e.stopImmediatePropagation()}
 function keyboard(e){
  const c=code(e);
  if(recording){
   consume(e);
   if(e.repeat||e.isComposing)return;
   if(c==='Escape'){cancelRecord();return}
   if(/^(Control|Shift|Alt|Meta)(Left|Right)?$/.test(c))return;
   if(!allowed.test(c)){status.textContent='这个键不能单独使用，请换一个键。按 Esc 取消。';return}
   if((e.metaKey||e.ctrlKey)&&/^(Key[WTRNLP]|Digit\d|F4)$/.test(c)||e.altKey&&c==='F4'||['F5','F11','F12'].includes(c)){
    status.textContent='这个组合通常被系统或浏览器占用，请换一个键。';return
   }
   save({code:c,mods:mods(e)});return
  }
  if(c===binding.code&&mods(e)===binding.mods){
   // An unmodified printable shortcut must not take over a text field.
   const typing=!(binding.mods&11)&&/^(Key|Digit|Numpad|Space|Backquote|Minus|Equal|Bracket|Backslash|Semicolon|Quote|Comma|Period|Slash)/.test(c);
   if(typing){
    const target=e.composedPath?.()[0]||e.target;
    if(target?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName)&&!['button','range','checkbox','radio'].includes(target.type)){
     if(hidden||config?.open)e.stopImmediatePropagation();
     return
    }
   }
   consume(e);if(!e.repeat)dispatch('toggle');return
  }
  if(hidden){
   // Keep game bindings, including Escape and arrows, out of search.
   e.stopImmediatePropagation();
   if(e.key==='Escape')e.preventDefault();
   if(!leader||e.target!==host)e.preventDefault()
  }else if(config?.open){
   if(e.key==='Escape'){consume(e);closeConfig()}
   else e.stopImmediatePropagation()
  }
 }
 let host,config,display,status,capture,mask,field,oldTitle='',epoch=0,previous=null,dialogs;
 addButton();
 window.addEventListener('keydown',keyboard,true);
 if(!leader){
  if(root){
   const off=root.attach(api);
   window.songyueQuickDetach=off;
   window.addEventListener('pagehide',off,{once:true});
  }else{
   window.addEventListener('message',e=>{
    const m=e.data;
    if(e.source===parent&&m?.channel===channel&&m.op==='sync'){api.receive(m.hidden,m.k);shade.style.opacity=m.hidden?'1':'0'}
   });
   send(parent,'hello')
  }
  return
 }
 api.attach=bridge=>{
  child=bridge;child.receive(hidden,binding);
  return ()=>{if(child===bridge)child=null}
 };
 if(location.protocol==='file:')window.addEventListener('message',e=>{
  const m=e.data;
  if(!e.source||m?.channel!==channel||e.source!==frame())return;
  if(m.op==='hello'){
   child=null;send(e.source,'sync',{hidden,k:binding})
  }else if(m.op==='toggle'||m.op==='settings')api[m.op]()
 });
 // Shadow styles keep board themes and modal blur/transitions off the switch path.
 host=document.createElement('div');host.dataset.quietUi='';
 host.style.cssText='all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none';
 const shadow=host.attachShadow({mode:'open'});
 shadow.innerHTML=`
 <style>
 *{box-sizing:border-box}
 dialog,button,input{font:15px/1.55 system-ui,"Microsoft YaHei",sans-serif}
 dialog{border:0;padding:0}
 button{cursor:pointer;color:inherit;background:none;border:0}
 button:focus-visible,input:focus-visible{outline:2px solid #769dff;outline-offset:3px}
 #search{position:fixed;inset:0;display:block;width:100%;height:100%;max-width:none;max-height:none;margin:0;background:white;color:#222;overflow:hidden;contain:strict;will-change:opacity;opacity:.0001;pointer-events:none}
 #search::backdrop{background:#fff}
 #search.active{opacity:1;pointer-events:auto}
 #back{position:absolute;right:24px;top:18px;border-radius:6px;color:#606570;font-size:14px}
 #back:hover{background:#f2f4f8}
 #box{position:absolute;top:31%;left:50%;transform:translate(-50%,-50%);width:min(652px,88%)}
 #box:focus{outline:none}
 h1{display:flex;align-items:center;justify-content:center;gap:12px;margin:0 0 29px;font-size:32px;letter-spacing:3px;font-weight:600;color:#31374b}
 form{display:flex;align-items:stretch;height:49px;border:2px solid #bcc1cd;border-radius:11px}
 form:focus-within{border-color:#4766f6}
 input{flex:1;min-width:0;padding:0 16px;border:none;background:transparent;color:#222;font-size:17px}
 input:focus-visible{outline:none}
 form button{width:112px;border-radius:0 10px 10px 0;background:#4766f6;color:#fff;font-size:17px;margin:-2px}
 form button:hover{background:#3557e1}
 #config{position:fixed;inset:0;pointer-events:auto;color:#e6f2ec;background:#102e30;border:1px solid #ae935e;border-radius:18px;width:min(420px,92vw);margin:auto;padding:24px;max-height:90vh;overflow:auto;box-shadow:0 18px 50px #04141840}
 #config::backdrop{background:#06171699}
 #config:not([open]){display:none}
 #config h2{font-size:22px;color:#ffe2a6;margin:0}
 #config p{font-size:14px;color:#c3d8d5;margin:12px 0}
 #config button{border:1px solid #c5ac7266;border-radius:9px;padding:8px 13px}
 #config button:hover{border-color:#ffe1a1}
 #config #capture{background:#ffe1a5;color:#20302b;font-weight:600}
 #config output{display:block;background:#061c20;color:#ffdf9f;text-align:center;margin:16px 0;padding:12px;border-radius:10px;font:600 23px/1.5 system-ui}
 #config #msg{min-height:44px;color:#e9d49e}
 .row{display:flex;gap:8px;flex-wrap:wrap}
 #done{margin-left:auto}
 @media(max-height:420px){#box{top:52%}}
 </style>
 <dialog id="search" aria-label="网页搜索" inert>
  <div id="box" tabindex="-1" autofocus><h1><svg width="38" height="38" viewBox="0 0 36 36" aria-hidden="true" stroke="#4766f6" fill="none" stroke-width="4" stroke-linecap="round"><circle cx="15" cy="15" r="11.5"/><path d="M24 24L33 33"/></svg>网页搜索</h1>
   <form method="get" action="https://www.baidu.com/s" rel="noopener noreferrer" target="_blank">
    <input id="term" name="wd" type="search" aria-label="搜索关键词" placeholder="输入关键词" autocomplete="off" required>
    <button type="submit">百度一下</button>
   </form>
  </div><button id="back" type="button" title="返回上一页">返回</button>
 </dialog>
 <dialog id="config" aria-labelledby="label">
  <h2 id="label">老板键</h2>
  <p>按一次切到搜索页并静音，再按一次返回。联机对局会继续。</p>
  <output id="binding"></output>
  <div class="row"><button id="capture">更改按键</button><button id="reset">恢复 F8</button><button id="done">完成</button></div>
  <p id="msg" role="status"></p>
  <p>仅在网页获得焦点时生效。输入文字时会保留普通字符键，建议使用功能键或组合键。</p>
 </dialog>`;
 document.body.appendChild(host);
 const el=id=>shadow.getElementById(id);
 mask=el('search');config=el('config');field=el('box');capture=el('capture');display=el('binding');status=el('msg');
 // Static modals are known at startup. The cloud panel is mounted later.
 dialogs=Array.from(document.getElementsByTagName('dialog'));
 const standard='可用单键或 Ctrl、Alt、Shift 等组合。请避开系统和浏览器快捷键。';
 function cancelRecord(){
  recording=false;display.textContent=label(binding);capture.textContent='更改按键';status.textContent=standard
 }
 function save(k){
  setKey(k);cancelRecord();
  try{localStorage.setItem(storageKey,JSON.stringify(k));status.textContent='已保存。按 '+label(k)+' 试一下。'}
  catch{status.textContent='浏览器限制了本机存储，本次打开期间有效。'}
 }
 const show=d=>{if(!d.open){if(d.showModal)d.showModal();else d.setAttribute('open','')}};
 const close=d=>{if(d.open){if(d.close)d.close();else d.removeAttribute('open')}};
 function closeConfig(){cancelRecord();close(config)}
 api.settings=()=>{if(!hidden){cancelRecord();show(config)}};
 capture.onclick=()=>{
  if(recording)return cancelRecord();
  recording=true;display.textContent='请按键…';capture.textContent='取消';status.textContent='直接按下想用的快捷键，按 Esc 取消。'
 };
 el('reset').onclick=()=>save(presets);el('done').onclick=closeConfig;
 config.oncancel=e=>{e.preventDefault();closeConfig()};
 mask.oncancel=e=>e.preventDefault();
 function messageChild(on){
  if(child)child.receive(on);
  else if(location.protocol==='file:'&&frame())send(frame(),'sync',{hidden:on})
 }
 // Defer focus and modal bookkeeping past the first paint on the common path.
 // An existing top-layer dialog requires instant promotion to cover it.
 function promote(){
  show(mask);
  if(shadow.activeElement!==field)field.focus({preventScroll:true})
 }
 const guard=new MutationObserver(changes=>{
  if(hidden&&changes.some(m=>m.target.tagName==='DIALOG'&&m.target.open)){
   close(mask);promote()
  }
 });
 function conceal(){
  const ticket=++epoch;
  mask.className='active';mask.inert=false;
  previous=document.activeElement;oldTitle=document.title;document.title='网页搜索';
  notify(true);messageChild(true);
  guard.observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  if(config.open||dialogs.some(d=>d.open)||document.getElementById('cloudBox')?.open){promote();return}
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(hidden&&ticket===epoch)promote()}))
 }
 function restore(){
  ++epoch;guard.disconnect();
  mask.className='';mask.inert=true;close(mask);
  document.title=oldTitle;
  notify(false);messageChild(false);
  if(previous?.isConnected&&document.activeElement!==previous)previous.focus?.({preventScroll:true});
  previous=null
 }
 api.toggle=()=>hidden?restore():conceal();
 api.title=t=>{if(hidden)oldTitle=t;else document.title=t};
 el('back').onclick=restore;
 window.addEventListener('storage',e=>{
  if(e.key!==storageKey||recording)return;
  try{const k=JSON.parse(e.newValue);setKey(valid(k)?k:presets)}catch{}
 });
 setKey(binding)
})();
