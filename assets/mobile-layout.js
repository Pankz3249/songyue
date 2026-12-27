// 手机浏览器收放工具栏时会连续改变可视高度。固定游戏窗口，滚动留在当前页面或弹窗中。
(() => {
 'use strict';
 const mobile=navigator.userAgentData?.mobile||/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||
  (navigator.maxTouchPoints>0&&matchMedia('(pointer:coarse),(hover:none)').matches);
 if(!mobile)return;
 const root=document.documentElement,game=!!document.getElementById('hall');
 const embedded=game&&window!==window.top;
 const probe=document.createElement('div');
 probe.style.cssText='position:absolute;top:0;left:0;width:0;height:100svh;visibility:hidden;pointer-events:none';
 probe.setAttribute('aria-hidden','true');
 let width=0,height=0,timer;
 function editing(){
  let focus=document.activeElement;
  if(focus?.tagName==='IFRAME'){
   // 本地文件的子页面可能无法跨窗口读取焦点。
   if(!focus.contentDocument)return true;
   focus=focus.contentDocument.activeElement;
  }
  return focus?.matches('input,textarea,[contenteditable]');
 }
 function measure(){
  const w=window.innerWidth,h=window.innerHeight;
  if(!w||!h)return;
  // 嵌入页以外层已经固定好的尺寸为准。独立打开时也兼容没有 svh 的旧浏览器。
  if(!embedded)document.body.appendChild(probe);
  const small=probe.offsetHeight;
  probe.remove();
  const next=Math.min(small||h,h);
  if(width===w&&height){
   // 同一宽度下只接受更小的安全高度，忽略工具栏反复收起造成的增量。
   // 分屏、旋转等大幅变化可以重新放大。软键盘不会永久缩小游戏区域。
   if(next>=height&&next-height<Math.max(140,height*.22))return;
   if(next<height&&editing())return;
  }
  if(width===w&&height===next)return;
  width=w;height=next;
  root.style.setProperty('--play-height',height+'px');
 }
 measure();
 root.classList.add(game?'phoneGame':'phoneHome');
 window.addEventListener('resize',()=>{
  clearTimeout(timer);
  if(innerWidth!==width)measure();
  else timer=setTimeout(measure,240);
 });
 window.addEventListener('pageshow',measure);
 // 到达边界时不要继续把手势交给浏览器。保留列表原生惯性、轻点、缩放与表单操作。
 let drag=null;
 document.addEventListener('touchstart',e=>{
  drag=null;
  if(e.touches.length!==1||e.target.closest('input,textarea,select,[contenteditable]'))return;
  let box=e.target.closest('.setupOptions,dialog,.modalShade,#musicSettings,.saveScroll');
  if(!box||(box.classList.contains('saveScroll')&&box.scrollHeight<=box.clientHeight)){
   if(!game||document.body.dataset.view!=='hall')return;
   box=document.body;
  }
  const p=e.touches[0];
  drag={box,x:p.clientX,y:p.clientY};
 },{capture:true,passive:true});
 document.addEventListener('touchmove',e=>{
  if(!drag||!e.cancelable||e.touches.length!==1||window.visualViewport?.scale>1)return;
  const p=e.touches[0],dx=p.clientX-drag.x,dy=p.clientY-drag.y;
  // 轻触按钮时手指会略微移动，保留系统生成的 click。
  if(Math.abs(dy)<5||Math.abs(dy)<=Math.abs(dx))return;
  const box=drag.box;
  drag.x=p.clientX;drag.y=p.clientY;
  if(dy>0?box.scrollTop<=0:box.scrollTop+box.clientHeight>=box.scrollHeight-1)e.preventDefault();
 },{capture:true,passive:false});
 for(const event of ['touchend','touchcancel'])document.addEventListener(event,()=>{drag=null},{capture:true,passive:true});
})();
