// 首页唯一接入点。移除 index.html 中引用本文件的一行和 liuguang 目录即可卸载。
(()=>{
 const grid=document.querySelector('main > .grid');
 if(!grid||document.getElementById('lgDoor'))return;
 const door=document.createElement('a'),style=document.createElement('style');
 style.textContent=`
 #lgDoor{margin:18px auto 0;display:flex;justify-content:space-between;align-items:center;gap:10px;min-height:0;padding:0 6% 0 4%;height:110px;background:linear-gradient(95deg,#0518311f,#081b37e3 40%,#0f2946ba 71%,#071b34a1),url(./liuguang/mobile-room.webp?v=671) center 51%/cover}
 #lgDoor img{width:35%;max-width:245px;align-self:flex-end;filter:drop-shadow(0 3px 8px #0008);transition:transform .28s}
 #lgDoor:hover img{transform:translateY(-3px)}
 #lgDoor .lgTitle{font:700 28px/1.4 var(--serif);color:#ffe6ab;letter-spacing:4px;white-space:nowrap}
 #lgDoor .lgTitle small{display:block;font:500 14px/1.75 system-ui,sans-serif;letter-spacing:1px;color:#e1eaff}
 #lgDoor .cta{min-width:136px}
 @media(max-width:690px){
 #lgDoor{margin-top:14px;height:92px;gap:6px;padding:0 5% 0 1.5%}
 #lgDoor img{width:43%;margin:0 0 6px;align-self:center}
 #lgDoor .lgTitle{font-size:clamp(19px,5.6vw,25px);letter-spacing:2px}
 #lgDoor .lgTitle small{font-size:clamp(10px,3.2vw,13px);letter-spacing:0}
 #lgDoor .cta{min-width:0;width:27px;height:31px;font-size:0;gap:0;padding:0 3px 0 0;flex-shrink:0}
 }
 @media(orientation:landscape) and (max-height:550px) and (min-width:691px){#lgDoor{height:84px;margin-top:12px}#lgDoor img{max-width:181px}}
 @media(prefers-reduced-motion:reduce){#lgDoor:hover img{transform:none}}`;
 door.id='lgDoor';door.href='./liuguang/index.html';
 door.innerHTML='<img src="./liuguang/fan.webp?v=600" alt=""><span class="lgTitle">流光牌局<small>2–8 人 · 好友联机 / AI</small></span><span class="cta">进入牌局</span>';
 document.head.appendChild(style);
 grid.insertAdjacentElement('afterend',door);
 door.dataset.gameRoute='liuguang';
 (globalThis.songyuePages??=new Map()).set('liuguang',{caption:'流光牌局',page:'./liuguang/index.html',version:'6100'});
})();
