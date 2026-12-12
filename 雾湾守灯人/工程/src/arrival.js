import {createComboGuide} from './combo-guide.js';
import {appendLookSetting,appendFpsSetting,appendComfortSetting} from './look-settings.js';
import {getChoice,saveChoice} from './camera-comfort.js';
import {readStage} from './voyage-data.js';
const $=id=>document.getElementById(id), journal=$('front-panel'), content=$('front-content');
const modes = ['story','school','battle','trial','free','outer','stars','drill'];
const progress=readStage();
function markJourney(id,key,total){
  try {
    const data=JSON.parse(localStorage.getItem(key));
    const n=Array.isArray(data?.done)?new Set(data.done).size:0;
    if(!n||n>total)return;
    const small=document.createElement('small');
    small.textContent=n+' / '+total;
    $(id).append(small);
  } catch {}
}
markJourney('stars','stormward-stars-v1',5);
markJourney('drill','stormward-drills-v1',4);
markJourney('school','stormward-school-v1',14);

if(progress>0)$('story').textContent=progress===4?'重访雾湾':'继续守灯';
if(progress===4){
  $('outer').disabled=false;
  $('outer-unlock').hidden=true;
  $('outer').removeAttribute('aria-describedby');
}
function panel(title,body){content.innerHTML='<h2>'+title+'</h2>'+body;journal.showModal();}
$('guide').onclick=()=>{panel('守灯手册','<p>渡口在燃烧，藤架已折断，石岬的风铃也偏了方向。找到三座灯台，解开它们各自的难题。</p><dl><dt>探索</dt><dd>WASD 移动，空格跳跃，Shift 疾行。鼠标或 J / L 转向，I / K 俯仰。</dd><dt>施法</dt><dd>数字 1–9 切换前九道法术。X 水涌，C 引雷，V 岩阶，触屏可点对应纹章。按住左键或 E 施法。斩切先点一次，再按住划线。</dd><dt>寻路</dt><dd>B 向面前铺出一座能行走的潮桥，持续 16 秒。Q 带你来到当前灯台前，F 在三灯亮起后召回渡船。P 暂停，手记里可打开舒适镜头、保存风景照。R 可重开。</dd><dt>学堂</dt><dd>十四堂独立练习可自由选课，练习十二道元素法术、潮桥与引渡。可以随时重练当堂。</dd><dt>拾星</dt><dd>展开航图（G）选择星位，按 Q 缓缓转向它。沿途可用潮桥渡河。靠近星盘，依次施法，点亮五颗星。</dd><dt>研习</dt><dd>在安全水域练习四种元素反应。靶子留在原地，可以反复尝试。</dd><dt>夜战</dt><dd>前两波结束后各选一道灯印强化自己。最后一波的潮王会蓄力袭灯，用冰牢或水雷命中它可以打断。</dd><dt>试炼</dt><dd>观察岸外雾核的元素提示，用两道法术驱散它。守住三轮雾潮后，可以再次挑战。</dd><dt>外湾</dt><dd>完成守灯并接回渡船后，从封面或港内的「出航外湾」前往三个新地点。外湾有独立航图和进度，可从手记返回雾湾。</dd><dt>触屏</dt><dd>左圆盘移动，拖动画面转向，按住右侧施法键。</dd></dl>');
  content.querySelector('dl').before(createComboGuide());
};
$('credits').onclick=()=>panel('制作名单','<p><strong>原作</strong>　Blendi / Patch · Small Magic v2.2.1（MIT）。草甸、法杖、九套法术及地形交互沿用自这一版。</p><p><strong>雾湾改编</strong>　Sueshin × Codex。新增港湾航标和归船任务、外湾三区、元素学堂、拾星远行、连招研习、雾潮试炼与守灯夜战。水涌、引雷、岩阶、潮桥、引渡及中文触屏操作均为本作改编内容。封面为本作生成的概念插画。</p><p class="sources"><a href="https://patch.gg/games/blendi/small-magic" target="_blank" rel="noreferrer">原作主页</a> · <a href="./LICENSE.txt" target="_blank">原作许可</a> · <a href="./CREDITS.md" target="_blank">素材署名</a></p>');
$('settings').onclick=()=>{panel('设置','<label for="quality">草甸画质</label><select id="quality"><option value="standard">标准 · 自适应清晰度</option><option value="high">精细 · 高密度草木</option></select><p>精细画质的建筑物理需要 WebGPU。两档画质都可完成守灯任务。</p><label for="sound-choice">游戏声音</label><select id="sound-choice"><option value="on">开启</option><option value="off">关闭</option></select>');appendLookSetting(content);appendFpsSetting(content);appendComfortSetting(content);const q=$('quality'),s=$('sound-choice');q.value=getChoice('mist-quality','standard')||'standard';s.value=getChoice('mist-sound','on')||'on';q.onchange=()=>saveChoice('mist-quality',q.value);s.onchange=()=>saveChoice('mist-sound',s.value);};
$('dismiss').onclick=()=>journal.close();$('retry').onclick=()=>location.reload();
window.harbourLoad=(label,p)=>{$('loading').textContent=label+'…';$('load-progress').style.width=(p*100)+'%';};
let starting=false;
async function launch(mode){
  if(starting||!modes.includes(mode)||(mode==='outer'&&readStage()!==4))return;
  starting=true;window.harbourMode=mode;document.body.dataset.mode=mode;
  document.body.dataset.screen='loading';$('load-block').hidden=false;
  try { await import('./main.js'); }
  catch(error){console.error(error);$('loading').textContent='场景启动失败。请开启浏览器图形加速，或用新版 Chrome、Edge、Safari 再试。';$('retry').hidden=false;}
}
for(const mode of modes)$(mode).onclick=()=>launch(mode);

// A one-shot route survives the local document reload used to release the 3D scene.
const routeKey='stormward-next-mode';
window.harbourTravel = mode => {
  if(!modes.includes(mode)||(mode==='outer'&&readStage()!==4))return;
  try { sessionStorage.setItem(routeKey,mode); }
  catch {
    const target=new URL(location.href);
    target.hash='mode='+mode;
    location.replace(target.href);
  }
  location.reload();
};
let next=null;
try {
  next=sessionStorage.getItem(routeKey);
  sessionStorage.removeItem(routeKey);
} catch {}
if(location.hash.startsWith('#mode=')){
  next=new URLSearchParams(location.hash.slice(1)).get('mode');
  const target=new URL(location.href);target.hash='';
  history.replaceState(null,'',target.href);
}
if(next)launch(next);
