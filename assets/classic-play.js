(function(root){
'use strict';
const R=root.ClassicGo,levels=['简单','普通','困难','高手'],modes=['人机','本地双人'];
const descriptions=['适合刚学会规则。电脑常留出空地，也会放过吃子的机会。','会主动提子、救棋，偶尔会漏看。试着先围角，再向边上发展。','兼顾围地和攻防，会预判你的应手。','多算一轮攻防，留意断点、反击和连续叫吃。'];
const color=p=>p===1?'黑':'白',label=p=>color(p)+'方';
const act=(cmd,name,cl='',disabled=false)=>'<button data-wei="'+cmd+'" class="'+cl+'"'+(disabled?' disabled':'')+'>'+name+'</button>';
const choices=(key,names,pick,aria)=>'<div class="weiSelect" role="group" aria-label="'+aria+'">'+names.map((name,i)=>'<button data-wei="'+key+i+'" aria-pressed="'+(i===pick)+'">'+name+'</button>').join('')+'</div>';
const key='songyue.classicGo.v1.',cache=new Map();
function load(k){
 if(cache.has(k))return cache.get(k);
 try{return JSON.parse(localStorage.getItem(key+k))}catch{return null}
}
root.createClassicPlay=function(ui){
 const {$,dlg,toast,icon,stone,openBox,confirmBox,mount,unmount,draw,closeBox,clearPick,pos,goodCode,goodToken}=ui;
 let localConfig=null,hint=-1,reason='',outlook=null;
 let cfg={mode:0,n:9,level:0,me:1},g=null,session=null,ask=null,report=null,offline='',timer=0,task=0,worker=null,watch=0,storageOK=true;
 const slot=()=>cfg.mode+'-'+cfg.n;
 const computer=()=>g&&cfg.mode===0&&g.phase==='play'&&g.turn!==cfg.me;
 const blocked=()=>cfg.mode===2&&(!net.ready()||ask);
 const canAim=()=>!!g&&!blocked()&&(g.phase==='score'||g.phase==='play'&&(cfg.mode===1||g.turn===cfg.me));
 function store(k,v){
  try{localStorage.setItem(key+k,JSON.stringify(v));cache.delete(k)}
  catch{cache.set(k,v);if(storageOK)toast('无法写入本机存档，请勿关闭页面');storageOK=false}
 }
 function save(){
  if(!g)return;
  if(session)store('room',{...session,game:R.pack(g)});
  else store(slot(),{...cfg,game:R.pack(g)});
 }
 const savedRoom=()=>{
  const x=load('room');
  return x&&goodCode(x.code)&&goodToken(x.token)&&Number.isSafeInteger(x.round)&&x.round>0&&R.sizes.includes(x.game?.n)?x:null;
 };
 function menu(){
  if(g)return;

  const {mode,n,level,me}=cfg,old=load(slot());
  let html=choices('m',modes,mode,'对弈方式')+'<h3>棋盘</h3>'+
   choices('n',R.sizes.map((v,i)=>'<b>'+v+' 路</b><small>'+['小盘练习','中盘对局','全盘对弈'][i]+'</small>'),R.sizes.indexOf(n),'棋盘大小');
  let actions='';
  if(mode===0){
   html+='<h3>电脑难度</h3>'+choices('l',levels,level,'电脑难度')+'<p class="weiTip">'+descriptions[level]+'</p>'+
    '<h3>我方执子</h3>'+choices('p',[stone(1)+'执黑先手',stone(2)+'执白后手'],me-1,'我方执子');
  }
  if(mode===1)html+='<p class="weiTip">同一台设备，两人轮流落子。收官后共同核对死子，依次确认结果。</p>';
  const saved=old&&old.game?.n===n&&R.unpack(old.game);
  if(saved&&saved.phase!=='end'){
   html+='<p class="weiTip">本机存档 · '+n+' 路 · '+(mode===0?levels[old.level]+' · 执'+color(old.me)+' · ':'')+saved.log.length+' 手</p>';
   actions=act('continue','继续对局','primary')+act('new','另开新局');
  }else actions=act('start','开始对局','primary');
  html+='<p class="weiKomi">空盘黑先 · 白贴 7.5 点 · 活子与围空合计<br>连续两次虚着后，标记死子并确认数子。</p>';
  openBox('mode','经典围棋','<div class="setupOptions weiSetup">'+html+'</div><div class="dialogActions">'+actions+'</div>');
 }
 function enter(game){
  cancel();outlook=null;g=game;
  if(dlg.open)closeBox();
  mount(g);commit();
 }
 function leave(){
  cancel();net.close();if(!g)return;
  save();
  if(session){ui.stopLink();cfg=localConfig;localConfig=null}
  g=session=ask=report=outlook=null;offline='';
  unmount();
 }
 function commit(){
  // 只在局面变更时更新，光影动画和鼠标移动复用本次结果。
  if(outlook)outlook=g.phase==='play'?R.estimate(g):null;
  hint=-1;reason='';cancel();clearPick();save();render();schedule();
 }
 function cancel(){
  task++;clearTimeout(timer);clearTimeout(watch);worker?.terminate();worker=null;
 }
 function schedule(){
  cancel();
  if(!computer()||dlg.open||document.hidden||root.songyueBoss?.hidden)return;
  const id=task;
  const valid=()=>task===id&&computer()&&!dlg.open&&!document.hidden&&!root.songyueBoss?.hidden;
  function finish(k){
   if(!valid())return;
   if(!R.apply(g,{type:'move',k},g.turn))R.move(g,R.PASS);
   if(k===R.PASS)toast('电脑虚着');
   commit();
  }
  function fallback(){
   if(!valid())return;
   clearTimeout(watch);worker?.terminate();worker=null;finish(R.choose(g,cfg.level));
  }
  timer=setTimeout(()=>{
   if(!valid())return;
   try{
    worker=R.worker();
    worker.onmessage=e=>finish(e.data);
    worker.onerror=e=>{e.preventDefault();fallback()};
    worker.onmessageerror=fallback;
    watch=setTimeout(fallback,4000);
    worker.postMessage({game:g,level:cfg.level});
   }catch{fallback()}
  },[410,510,620,720][cfg.level]);
 }
 function submit(a,p){
  if(!g)return;
  if(session){
   if(!net.submit(a))return toast('请等待好友或网络回应');
   if(!net.ready()){clearPick();render()}
   return;
  }
  if(!R.apply(g,a,p||(cfg.mode===1?g.turn:cfg.me)))return;
  if(a.type==='agree'&&cfg.mode===0)R.apply(g,a,3-cfg.me);
  commit();
 }
 function play(k){
  if(!canAim())return;
  if(g.phase==='score'){
   if(g.b[k])submit({type:'mark',k});else toast('点棋子标记整串死子，再点一次取消');
   return;
  }
  const v=R.tryMove(g,k);
  if(v.err)return toast(v.err);
  submit({type:'move',k});
 }
 function help(){
  openBox('weiHelp','经典围棋 · 玩法','<h3>先占角，再围地</h3><p>黑先白后，每手在空交叉点放一子。横竖相邻的同色棋子连成一串，紧挨的空点就是气。点棋子可查看整串的气。触屏先点预览，再点原位落子。</p>'+
   '<h3>提子与打劫</h3><p>先提走被堵住最后一口气的对方棋串，自己的棋也必须有气。禁止落子后重现任何先前的盘面。橙圈提醒只剩一口气的棋串。</p>'+
   '<h3>怎么看形势</h3><p>点棋盘下方的「形势」，再点即可收起。黑白实心方块是已围住的空点，空心方块是附近棋子有优势的潜力点，未标的空点归属未定。可以照常落子，标记随棋局更新。联机时只有自己看得到。</p>'+
   '<p>估算合计盘上棋子、围空和潜力点，白方另加 7.5 点。暂不判断死活，未定点不计入。最终以双方核对后的数子为准。</p>'+
   '<h3>何时结束</h3><p>没有值得下的地方时选「虚着」。双方连续虚着，进入数子。点选无力做活的整串死子，双方有分歧可继续下。人机局由你核对，电脑接受标记。</p>'+
   '<h3>怎样计分</h3><p>移除死子后，活子和仅被一方围住的空点各计 1 点，公空不计，白方另加 7.5 点。提子数只供参考。</p>');
 }
 function name(p){
  if(cfg.mode===1)return label(p);
  return p===cfg.me?'我方':session?'好友':'电脑';
 }
 function toggleEstimate(){
  if(g?.phase!=='play')return;
  const keepFocus=document.activeElement?.dataset?.wei==='estimate';
  clearPick();hint=-1;reason='';
  outlook=outlook?null:R.estimate(g);
  render();
  if(keepFocus)$('weiBar').querySelector('.weiEstimate')?.focus({preventScroll:true});
 }
 function estimateView(s,notice){
  const seats=[1,2].map(p=>{
   const points=p===1?s.black:s.white;
   return '<div class="weiPlayer weiForecast'+(g.turn===p?' toMove':'')+'">'+
    '<strong>'+stone(p)+name(p)+'</strong><b>'+points+' 点</b>'+
    '<div class="weiBreak"><span>盘上<b>'+s.stones[p]+'</b></span>'+
    '<span>围空<b>'+s.secure[p]+'</b></span><span>潜力<b>'+s.likely[p]+'</b></span></div></div>';
  }).join('');
  const diff=s.black-s.white;
  const lead=s.unsettled>g.b.length*.8?'布局中，归属未定':(diff>0?'黑':'白')+'暂多 '+Math.abs(diff)+' 点';
  return '<div class="weiSeats">'+seats+'</div><div class="weiInfo weiOutlook" role="status">'+
   '<div><strong>估算 · '+lead+'</strong><small>未定 '+s.unsettled+' 点</small></div>'+
   '<div class="weiKey"><span>实心为围空</span><span>空心为潜力</span><small>白加 7.5 点</small></div>'+
   '<p>'+(notice||'盘上棋子均计入，死活待终局核对。')+'</p></div>';
 }
 function render(){
  if(!g)return;
  const {phase,turn,n,log}=g,done=phase==='end',counting=phase==='score',last=log[0];
  const title=session?'好友联机 · '+session.code:modes[cfg.mode]+(cfg.mode===0?' · '+levels[cfg.level]:'');
  const agree=cfg.mode===1?(g.agreed===1?2:1):cfg.me;
  report=counting||done&&!g.resigned?R.score(g):null;
  const pending=blocked(),me=cfg.me;
  let msg=done?label(g.winner)+(g.resigned?'中盘胜':'胜 '+report.diff+' 点'):counting?'请核对死子':computer()?'电脑思考中':cfg.mode===1?'轮到'+label(turn):turn===me?'轮到你':'等待好友';
  if(offline)msg='联机已断开';
  else if(ask)msg=ask.p===me?'等待好友确认':'好友发来申请';
  else if(pending)msg='正在同步';
  else if(counting&&g.agreed)msg=cfg.mode===1?'请白方确认':g.agreed&me?'等待好友确认':'好友已确认';
  $('stage').innerHTML='<div class="line stageName"><span class="chapter serif">'+n+' 路</span><h2>经典围棋</h2></div><span class="huntTag">'+title+'</span>';
  $('status').innerHTML='<i class="statusDot"></i><b>'+msg+'</b>';
  $('wood').classList.toggle('busy',!canAim());
  const forecast=phase==='play'?'<button class="weiEstimate" data-wei="estimate" aria-pressed="'+!!outlook+'" title="'+(outlook?'收起形势':'查看双方占地估算')+'">形势</button>':'';
  $('weiBar').innerHTML=forecast+(offline?act('reconnect','重连房间','emphasis'):ask?
   (ask.p===me?act('decline','取消申请'):act('decline','拒绝')+act('accept','同意','emphasis')):
   done?act(session?'again':'start',session?'换色再战':'再来一局','emphasis',pending)+act('back','返回大厅'):
   counting?act('resume','继续下','',pending)+act('agree',cfg.mode===1?color(agree)+'方确认':'确认数子','emphasis',pending||!!(g.agreed&agree)):
   act('undo',session?'申请悔棋':'悔棋','',pending||!log.some(m=>cfg.mode===1||m.p===me))+
   act('pass','虚着','emphasis',!canAim())+act('resign','认输','',pending));
  const sides=[1,2].map(p=>'<div class="weiPlayer'+(turn===p&&phase==='play'?' toMove':'')+'"><strong>'+stone(p)+name(p)+'</strong><small>'+
   (report?'活子 '+report.stones[p]+' · 围空 '+report.empty[p]:'盘上 '+g.b.filter(v=>v===p).length+' · 提子 '+g.caps[p])+'</small>'+
   (report?'<b>'+(p===1?report.black:report.white)+' 点</b>':'')+'</div>').join('');
  const intro=reason?reason:offline?offline:ask?(ask.type==='undo'?'悔棋将回到申请者上次出手前。':'同意后双方换色，开始下一局。'):
   counting?'点棋子标记整串死子，再点取消。小方块显示归属，改动需重新确认。':
   done?(g.resigned?label(g.resigned)+'认输。':'已移除 '+g.dead.size+' 枚死子计算归属，公空 '+report.empty[0]+' 点。'):
   g.passes?'上一手虚着。再虚着一次，进入数子。':log.length===0?'从空盘开始，黑先白后。试着先占角，沿边围地。':
   '点棋子查看气，橙圈表示只剩一口气。双方连续虚着后数子。';
  const rows=log.slice(0,6).map((m,i)=>'<li><small>第 '+(log.length-i)+' 手</small>'+stone(m.p)+'<b>'+(m.k<0?'虚着':pos(m.k))+'</b><small>'+(m.resume?'复弈':m.count?'提 '+m.count+' 子':'')+'</small></li>').join('');
  const details='<div class="weiSeats">'+sides+'</div><div class="weiInfo"><div><strong>'+(done?'终局':counting?'核对死子':'第 '+(log.length+1)+' 手')+'</strong>'+
   (last&&phase==='play'?'<small>'+color(last.p)+' · '+(last.k<0?'虚着':pos(last.k))+(last.count?' 提 '+last.count+' 子':'')+'</small>':'')+
   '<small>白贴 7.5 点</small></div><p>'+intro+'</p></div>';
  $('weiSide').innerHTML=(outlook?estimateView(outlook,offline||ask||g.passes?intro:''):details)+
   '<div class="weiHistory"><h3>棋谱 <small>共 '+log.length+' 手</small></h3><ol>'+rows+'</ol></div>'+
   '<div class="weiBottom">'+act('rules',icon('book')+'玩法')+
   (cfg.mode===0&&cfg.level===0&&phase==='play'?act('tip',reason?'收起提示':'看提示','weiHint',!canAim()):'')+(session?'<small>第 '+session.round+' 局 · 我执'+color(me)+'</small>':done?act('setup','换个棋盘'):act('restart',icon('restart')+'重开'))+'</div>';
  draw();
 }
 function tip(){
  if(cfg.mode!==0||cfg.level!==0||!canAim()||g.phase!=='play')return;
  clearPick();outlook=null;
  if(reason){reason='';hint=-1;render();return}
  hint=R.choose(g,2,()=>.5);
  if(hint<0)reason='可以考虑虚着，和对方一起核对地盘。';
  else{
   const m=R.tryMove(g,hint),own=m.own;
   const clue=m.taken.length?'这手能提走对方 '+m.taken.length+' 子。':
    own.stones.length>1?'连上自己的棋，这一串有 '+own.libs.size+' 口气。':
    g.log.length<g.n?'先往角和边上走，借助棋盘边界围地。':'这里落子后有 '+own.libs.size+' 口气，留意附近的黑白棋。';
   reason='试试 '+pos(hint)+'。'+clue;
  }
  render();
 }
 function disconnected(msg){
  net.close();ask=null;
  if(!session)return;
  if(dlg.open)closeBox();
  offline=msg;clearPick();render();
 }
 const net=root.createClassicRoom({send:ui.sendClassic,fail:ui.linkError,
  change(game,room,request,info){
   const first=!g;
   if(first)localConfig={...cfg};
   session=room;ask=request;offline='';
   cfg.mode=2;cfg.n=game.n;cfg.me=room.host===(room.round%2===1)?1:2;
   if(first)enter(game);
   else{
    if(dlg.open)closeBox();
    Object.assign(g,game);commit();
   }
   if(info)toast(info);
  }
 });
 function command(cmd){
  if(!g&&/^(?:[mp][01]|l[0-3]|n[0-2])$/.test(cmd)){
   const i=+cmd[1];
   if(cmd[0]==='m'&&i!==cfg.mode){cfg.mode=i;cfg.me=1}
   if(cmd[0]==='l')cfg.level=i;
   if(cmd[0]==='n')cfg.n=R.sizes[i];
   if(cmd[0]==='p')cfg.me=i+1;
   return menu();
  }
  const newGame=()=>enter(R.create(cfg.n));
  if(cmd==='back')return leave();
  if(cmd==='setup'){leave();return menu()}
  if(cmd==='rules')return help();
  if(cmd==='estimate')return toggleEstimate();
  if(cmd==='tip')return tip();
  if(cmd==='reconnect'&&session)return ui.resumeClassic({...session,game:R.pack(g)});
  if(cmd==='continue'){
   const v=load(slot()),old=R.unpack(v?.game);
   if(old&&old.n===cfg.n&&old.phase!=='end'){cfg.level=levels[v.level]?Number(v.level):0;cfg.me=v.me===2?2:1;enter(old)}
   return;
  }
  if(cmd==='start')return newGame();
  if(cmd==='new'||cmd==='restart'){
   return confirmBox('重新开局？','将覆盖本机这份 '+cfg.n+' 路'+modes[cfg.mode]+'进度，其他棋盘和模式不受影响。','重新开局',newGame,true);
  }
  if(!g)return;
  if(cmd==='undo'&&!session){
   if(R.undo(g,cfg.mode===0?cfg.me:0)){commit();toast('已悔棋')}
   return;
  }
  if(cmd==='pass'&&canAim()&&g.phase==='play')return confirmBox(g.passes?'进入数子？':'虚着一手？',g.passes?'双方都已虚着，可标记死子或继续下。':'本手不落子。如果对方也虚着，就进入数子。','确认虚着',()=>submit({type:'move',k:R.PASS}));
  if(cmd==='resign'){
   const p=cfg.mode===1?g.turn:cfg.me;
   return confirmBox(label(p)+'认输？','对方将直接获胜。','确认认输',()=>submit({type:'resign'},p),true);
  }
  if(cmd==='agree'){
   const p=cfg.mode===1?(g.agreed===1?2:1):cfg.me;
   return confirmBox(label(p)+'确认数子？','黑 '+report.black+' 点，白 '+report.white+' 点（含贴点）。'+label(report.winner)+'胜 '+report.diff+' 点。请先核对全部死子。','确认结果',()=>submit({type:'agree'},p));
  }
  if(['resume','undo','again','accept','decline'].includes(cmd))submit({type:cmd});
 }
 document.addEventListener('click',e=>{
  const btn=e.target.closest('button[data-wei]');
  if(btn&&!btn.disabled)command(btn.dataset.wei);
 });
 document.addEventListener('visibilitychange',()=>{if(g)schedule()});
 root.songyueBoss?.subscribe(()=>{if(g)schedule()});
 return {menu,play,leave,help,canAim,cancel,schedule,savedRoom,disconnected,toggleEstimate,
  startRoom:net.start,receive:net.receive,
  detach(){cancel();net.close()},
  get hint(){return hint},get active(){return !!g},get report(){return report},get outlook(){return outlook}};
};
})(globalThis);
