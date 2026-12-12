'use strict';
const $=s=>document.querySelector(s),game=$('#game'),tools=$('#tools'),popup=$('#popup');
const names=['离线好友','最后一班岗','听筒那头','未发送的消息'],types=['桌面解谜','监控找异','声音推理'],backs=['booth','cafe','room'];
const storageKey='wuxi.2008.stories.v1';
const data={soft:matchMedia('(prefers-reduced-motion: reduce)').matches,ends:[],runs:[null,null,null],mute:false};
try{Object.assign(data,JSON.parse(localStorage.getItem(storageKey))||{})}catch{}
let mode=-1,finished='',toastTimer,art='',storageOK=true;
function save(){
  try{localStorage.setItem(storageKey,JSON.stringify(data))}
  catch{storageOK=false}
}
const iconPaths={
 sound:'M3 9h4l5-5v16l-5-5H3Z M16 8q4 4 0 8 M19 5q7 7 0 14',
 silent:'M3 9h4l5-5v16l-5-5H3Z M16 9l6 6 M22 9l-6 6',
 full:'M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6',
 back:'M11 5l-7 7 7 7 M4 12h17',
 help:'M12 22a10 10 0 1 0 0-20 10 10 0 1 0 0 20 M9 9a3 3 0 1 1 4.5 2.6Q12 12.3 12 14 M12 17v.5',
 file:'M3 5h7l2 3h9v12H3z M3 10h18',
 right:'M6 12h13m-6-6 6 6-6 6',
 pc:'M3 4h18v13H3Z M8 21h8 M12 17v4 M6 7v7h12V7Z',
 cam:'M3 6h12v12H3Z M15 10l6-4v12l-6-4Z M6 9h3',
 phone:'M6 3 3 5c-1 6 10 17 16 16l2-3-5-4-2 2c-2 0-6-4-6-6l2-2Z',
 play:'M6 4v16l13-8Z',pause:'M8 5v14 M16 5v14',
 close:'M5 5l14 14M5 19 19 5',refresh:'M4 11a8 8 0 1 1 2 6M4 5v6h6',
 eye:'M2 12Q12-3 22 12 12 27 2 12Z M15 12a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
 check:'M4 12l5 5L20 6',del:'M8 5h13v14H8l-6-7Z M12 9l6 6M18 9l-6 6',
};
function icon(id){return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.6"><path d="${iconPaths[id]}"/></svg>`}
const btn=(a,txt,cl='')=>`<button type="button" data-act="${a}" class="${cl}">${txt}</button>`;
function tool(a,id,txt){return `<button data-act="${a}" title="${txt}" aria-label="${txt}">${icon(id)}</button>`}
const pad=n=>String(n).padStart(2,'0');
const pathTo=id=>'assets/'+id+'.webp';
function background(n){
  if(art===n)return;
  art=n;
  const div=document.createElement('div');
  div.style.backgroundImage=`url("${pathTo(n)}")`;
  $('#backdrop').append(div);
  requestAnimationFrame(()=>div.classList.add('in'));
  setTimeout(()=>{for(const old of [...$('#backdrop').children])if(old!==div&&old.compareDocumentPosition(div)&4)old.remove()},750);
}
function notice(s){
  const t=$('#toast');t.textContent=s;t.classList.toggle('on',!!s);
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),3200);
}
function modal(title,content,options=btn('cancel','知道了','lit')){
  popup.innerHTML=`<div class="dialogTitle"><h2>${title}</h2>${tool('cancel','close','关闭')}</div>${content}<div class="row">${options}</div>`;
  cut();if(!popup.open)popup.showModal();
}
function controls(){
  tools.innerHTML=(mode>=0?`<button data-act="home" class="back">${icon('back')}<span>选篇</span></button>`:'')+
    (mode>=0&&!finished?tool('reset','refresh','重玩本篇')+tool('hint','help','操作与线索'):tool('help','help','玩法说明'))+
    tool('sound',data.mute?'silent':'sound',data.mute?'开启声音':'静音')+
    (document.fullscreenEnabled?tool('full','full',document.fullscreenElement?'退出全屏':'全屏'):'');
}
function tag(str){return `<div class="tag"><i></i>${str}</div>`}
function refreshBody(scene){
  cut();
  document.body.className=scene;
  popup.close();notice('');controls();game.scrollTop=0;
}
function leave(){
  if(mode===2)stopSignal();
  fx.clear();finished='';mode=-1;
}
function home(){
  leave();refreshBody('home');background('booth');fx.mix(.2);
  game.innerHTML=`<section class="menu">
    ${tag('2008.11.28　／　雾溪县 · 城关镇')}
    <h1>雾溪来电</h1>
    <p class="lede">姐姐失踪的第七天，她的头像亮了。</p>
    <div class="chapters">${names.slice(0,3).map((n,i)=>btn('go'+i,`<span class="num">0${i+1}</span>${icon(['pc','cam','phone'][i])}<strong>${n}</strong><span class="type">${data.runs[i]?'继续 · ':''}${types[i]}</span>${icon('right')}`,'chapter')).join('')}</div>${lastLetter()}
  </section>
  <footer>${btn('album',icon('file')+`结局簿 <span>${data.ends.length} / ${Object.keys(endings).length}</span>`,'album')}<span class="credit">${btn('intensity',data.soft?'惊吓 · 减弱':'惊吓 · 标准','strength')}<span>原创互动怪谈　·　故事纯属虚构</span></span></footer>`;
  const list=$('.chapters');
  for(const [i,b] of [...list.children].entries()){
    const preview=()=>{list.classList.add('choosing');background(backs[i])};
    b.onpointerenter=e=>{if(e.pointerType==='mouse')preview()};
    b.onfocus=()=>{if(b.matches(':focus-visible'))preview()};
  }
  list.onpointerleave=list.onfocusout=()=>{if(mode===-1){list.classList.remove('choosing');background('booth')}};
}
const endings={
 learn:[3,'教会了','room','你按下了发送。厨房里立刻响起剁葱的声音。\n\n妈忘了关语音。你听见她把刀放下，对旁边的人说。\n\n“晴晴，你看，它现在连你也会学了。再过七年，咱们就能四个人一块儿吃饭了。”'],
 silence:[3,'第三把椅子','cafe','你删掉最后一个字。屏幕上第一次只剩下一个光标。\n\n第二天，阿沅在交接簿上补了一行。\n\n“以后星期五，留三台。唐阿姨也来了。她坐在中间，一手按一边的键盘。她自己那台，没人碰过，一直在打字。”'],
 doorstep:[0,'来接我的人','open','楼梯间没有人。门在身后关上了。\n\n妈说，我失踪的第七天，她收到两条消息。姐姐说她在楼下，我说我在楼下。连错别字都一样。'],
 answered:[0,'已回来','ghost','你叫了声姐。听筒里，你自己的声音跟着叫了声姐。\n\n雾溪寻人网更新了两行。你和唐晴的名字后面都写着「已回来」。屋里只剩下电话的忙音。'],
 sleeping:[0,'离线留言','room','两下。三下。和小时候隔着墙催她关灯时一样。\n\n她把听筒搁在窗台。雨停前，你们谁都没出声。天亮时，门缝里滑进来一只纸鹤，肚子里还包着半块橘子糖。'],
 lost:[1,'替班','cafe','屏幕黑了。前厅的椅子自己转过来，露出背后那件熟悉的外套。\n\n交班簿上，下一任值班员早在七天前签了你的名字。'],
 preserved:[1,'录像以外','stairs','你把六段录像刻在一张空白光盘上，拔了网线。\n\n第二天小满来取。两个人坐在一起看，门口的影子消失了。玻璃上映出两个看录像的人，还有一个替他们撑伞的人。'],
 echo:[2,'分机','open','你按下了转接。对面的人挨家挨户叫着名字。每一声，都用的是你的嗓子。\n\n第二天，家属院的电话簿只剩下一行。所有的分机都通到你家。'],
 dawn:[2,'天亮再说','booth','你没有把这通电话转给任何人。\n\n第一班公交开过堤岸，电话亭的玻璃渐渐透亮。一个女孩从里面出来，光着脚走过大桥。她在桥那头停下来，把鞋里的雨水倒掉。']
};
function album(){
  modal('结局簿',`<p>三篇各完成任一结局，即可读到尾声。结局后可以回到上一次选择。</p>`+names.map((name,i)=>`<h3>0${i+1}　${name}</h3><div class="shelf">${Object.entries(endings).filter(([,e])=>e[0]===i).map(([k,e])=>data.ends.includes(k)?btn('read-'+k,e[1]):'<span>未收录</span>').join('')}</div>`).join(''));
}
function page(k){
  const e=endings[k];modal(e[1],`<p class="pre">${e[3]}</p>`,btn('album','返回结局簿','lit'));
}
// 只在指定情节出现。换篇、重玩或打开说明时取消尚未触发的效果。
let cues=[];
function cut(){cues.forEach(clearTimeout);cues=[];document.querySelectorAll('.intrusion').forEach(el=>el.remove())}
function cue(delay,fn){cues.push(setTimeout(()=>{if(!document.hidden&&!popup.open)fn()},delay))}
function intrusion(target,delay){
  if(data.soft)return;
  cue(delay,()=>{
    if(!target?.isConnected)return;
    const face=document.createElement('div');
    face.className='intrusion';
    face.innerHTML='<img alt="" src="'+pathTo('visitor')+'">';
    target.append(face);fx.effect('shock');
    cues.push(setTimeout(()=>face.remove(),900))
  })
}
function finish(k){
  if(mode===2)stopSignal();
  const e=endings[k];fx.clear();fx.effect(['preserved','dawn','sleeping'].includes(k)?'end':'bad');
  finished=k;if(!data.ends.includes(k))data.ends.push(k);
  data.runs[mode]=null;save();background(e[2]);refreshBody('ending');
  game.innerHTML=`<section class="endcopy">${tag(names[mode]+'　／　结局已收录')}<h2>${e[1]}</h2><p class="pre">${e[3]}</p><div class="row">${btn('retry',icon('refresh')+(mode===1?'重试本段':'回到选择'),'lit')}${btn('again','从头玩')}${btn('home','返回选篇')}</div>${mode<3?lastLetter():''}</section>`;
  if(k==='learn')cue(900,()=>{fx.knock(0);fx.knock(.32);fx.knock(.64)});
  if(k==='doorstep'||k==='echo'||k==='lost')intrusion(game,460);
}
let run;
const current=()=>[desktop,night,phone,coda][mode];
function record(){data.runs[mode]=run;save()}
function enter(i,reset=false,resume=false){
  leave();mode=i;
  if(!resume)run=(!reset&&data.runs[i])||current().initial();
  record();controls();current().render(true);
}
function handle(a,b){
  if(a==='cancel')return popup.close();
  if(a==='sound'){
    data.mute=!data.mute;fx.mute(data.mute);save();controls();
    if(!data.mute)fx.effect('tick');
    if(mode===2&&!finished)phone.sync();
    return;
  }
  if(a==='full'){
    (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notice('当前窗口不能全屏'));return
  }
  if(a==='intensity'){data.soft=!data.soft;save();$('.strength').textContent=data.soft?'惊吓 · 减弱':'惊吓 · 标准';notice(data.soft?'已关闭近脸惊吓、窗外人影和突发音效。':'已开启短暂的近脸惊吓和突发音效。');return}
  if(a==='help')return modal('雾溪来电',`<p>2008 年 11 月，雾溪起了大雾。唐晴没回家，网上却有人看见她。</p><p>从任意一篇进入。小满在家查帖，网管回看录像，接线员守着最后一条电话线。三个视角可以互相印证。每篇走完一次就会收到最后一条消息。</p><p>标准模式有短暂近脸画面和敲击声。选篇页底部可切换成减弱模式。</p><p>单击或触屏操作。右上角问号提供当前线索，Esc 返回。${storageOK?'进度保存在本机浏览器。':'本次只能临时保存。'}所有拨号、消息和网页均为虚构。</p>`);
  if(a==='home')return home();
  if(a==='album')return album();
  if(a.startsWith('read-'))return page(a.slice(5));
  if(/^go[012]$/.test(a)||a==='go3'&&unlocked())return enter(+a[2]);
  if(a==='reset')return modal('重新开始本篇？','<p>本篇进度将从头开始，收录的结局会保留。</p>',btn('cancel','取消')+btn('again','重新开始','lit'));
  if(a==='again')return enter(mode,true);
  if(a==='retry'){if(mode===1){run.errors=0}return enter(mode,false,true)}
  if(mode>=0&&!finished){
    if(a==='hint')return current().hint();
    current().act(a,b);
    if(!finished)record();
  }
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-act]');if(!b)return;
  fx.start();if(!['sound','key'].includes(b.dataset.act))fx.effect('tick');handle(b.dataset.act,b)
});
document.addEventListener('keydown',e=>{
  if(popup.open||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return;
  if(e.key==='Escape'&&mode>=0){e.preventDefault();home();return}
  if(e.target.matches('input,textarea,select'))return;
  if(mode>=0&&!finished&&current().key?.(e)){e.preventDefault();if(!finished)record()}
});
document.addEventListener('fullscreenchange',controls);
function weather(){
  const c=$('#rain'),g=c.getContext('2d'),low=matchMedia('(prefers-reduced-motion: reduce)');
  let prev=0,w,h,drops=[];
  function resize(){
    w=c.width=innerWidth;h=c.height=innerHeight;
    drops=Array.from({length:Math.min(610,w*h/3600)},()=>[Math.random()*w,Math.random()*h,Math.random()*1.3+.36])
  }
  resize();addEventListener('resize',resize);
  function draw(t){
    requestAnimationFrame(draw);
    if(low.matches||(!finished&&mode>=0)||t-prev<32||document.hidden)return;
    const dt=Math.min(60,t-prev);prev=t;g.clearRect(0,0,w,h);g.strokeStyle='rgba(175,216,224,.14)';
    g.beginPath();
    for(const d of drops){
      d[0]-=dt*d[2]*.061;d[1]+=dt*d[2]*.62;
      if(d[1]>h+20||d[0]<0){d[1]=-20;d[0]=Math.random()*(w+65)}
      g.moveTo(d[0],d[1]);g.lineTo(d[0]+d[2],d[1]-d[2]*10)
    }
    g.stroke();
  }
  requestAnimationFrame(draw);
}
function startGame(){
  fx.mute(data.mute);save();home();weather();
  for(const key of ['booth','ghost','room','stairs','open','cafe','mud','visitor','glass'])new Image().src=pathTo(key)
}
