import {readStage} from './voyage-data.js';
const $=id=>document.getElementById(id), journal=$('front-panel'), content=$('front-content');
const progress=readStage();if(progress>0)$('story').textContent=progress===4?'重访雾湾':'继续守灯';
function panel(title,body){content.innerHTML='<h2>'+title+'</h2>'+body;journal.showModal();}
$('guide').onclick=()=>panel('守灯手册','<p>渡口在燃烧，藤架已折断，石岬的风铃也偏了方向。找到三座灯台，解开它们各自的难题。</p><dl><dt>探索</dt><dd>WASD 移动，空格跳跃，Shift 疾行。鼠标或 J / L 转向，I / K 俯仰。</dd><dt>施法</dt><dd>数字 1–9 或屏幕纹章换法，按住左键或 E 施法。斩切先点一次，再按住划线。</dd><dt>寻路</dt><dd>B 向面前铺出一座能行走的潮桥，持续 16 秒。Q 带你来到当前灯台前，F 在三灯亮起后召回渡船。P 暂停，R 可重开。</dd><dt>触屏</dt><dd>左圆盘移动，拖动画面转向，按住右侧施法键。</dd></dl>');
$('credits').onclick=()=>panel('制作名单','<p><strong>原作</strong>　Blendi / Patch · Small Magic v2.2.1（MIT）。草甸、法杖、九套法术及地形交互沿用自这一版。</p><p><strong>雾湾改编</strong>　Sueshin × Codex。三座航标、潮桥术、引渡术、渡船、守灯任务、中文界面及触屏操作为本作新增。封面为本作生成的概念插画。</p><p class="sources"><a href="https://patch.gg/games/blendi/small-magic" target="_blank" rel="noreferrer">原作主页</a> · <a href="./LICENSE.txt" target="_blank">原作许可</a> · <a href="./CREDITS.md" target="_blank">素材署名</a></p>');
$('settings').onclick=()=>{panel('设置','<label for="quality">草甸画质</label><select id="quality"><option value="standard">标准 · 适合大多数设备</option><option value="high">高 · 加密草叶，启用建筑物理</option></select><p>高画质的建筑物理需要 WebGPU。两档画质都可完成守灯任务。</p><label for="sound-choice">游戏声音</label><select id="sound-choice"><option value="on">开启</option><option value="off">关闭</option></select>');const q=$('quality'),s=$('sound-choice');q.value=sessionStorage.getItem('mist-quality')||'standard';s.value=sessionStorage.getItem('mist-sound')||'on';q.onchange=()=>sessionStorage.setItem('mist-quality',q.value);s.onchange=()=>sessionStorage.setItem('mist-sound',s.value);};
$('dismiss').onclick=()=>journal.close();$('retry').onclick=()=>location.reload();
window.harbourLoad=(label,p)=>{$('loading').textContent=label+'…';$('load-progress').style.width=(p*100)+'%';};
let starting=false;
async function launch(mode){
  if(starting)return;starting=true;window.harbourMode=mode;
  document.body.dataset.screen='loading';$('load-block').hidden=false;
  try { await import('./main.js'); }
  catch(error){console.error(error);$('loading').textContent='场景启动失败。请开启浏览器图形加速，或用新版 Chrome、Edge、Safari 再试。';$('retry').hidden=false;}
}
$('story').onclick=()=>launch('story');$('free').onclick=()=>launch('free');
