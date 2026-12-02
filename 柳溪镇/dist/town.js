'use strict';
const $ = id => document.getElementById(id);
const spots = [
  ['溪畔咖啡馆',92,131,'喝一杯手冲咖啡'],['松叶书屋',220,120,'翻阅窗边的新书'],
  ['陶艺工坊',397,129,'看看刚烧好的陶器'],['溪桥',256,291,'听桥下的水声'],
  ['花圃',158,250,'照看新开的花'],['柳荫广场',313,179,'在长椅旁歇脚']
];
const people = [
  ['阿禾','咖啡师','#e6bd9a',[0,0,5,0,3,0]],['林舟','书店店主','#c4d9db',[1,0,1,5,1,3]],
  ['小满','园丁','#d0dcb2',[4,3,4,0,5,4]],['许婆婆','退休教师','#d8cce2',[1,4,0,1,3,5]],
  ['陈陶','陶艺师','#ebd1a2',[2,5,2,3,0,2]],['阿澄','插画师','#bcd9c6',[5,2,3,4,2,1]]
];
const nodes=spots.map(s=>s.slice(1,3)).concat([[92,155],[147,155],[198,179],[220,179],[365,156],[397,156],[92,212],[111,250],[256,250],[365,217],[365,202],[220,203],[256,228]]);
const edges=[[0,6],[6,7],[7,8],[8,9],[1,9],[9,5],[5,10],[10,11],[11,2],[6,12],[12,13],[13,4],[4,14],[14,3],[14,15],[15,16],[16,11],[9,17],[17,18],[18,14]];
function route(start,end){
  const queue=[[start]],seen=new Set([start]);
  while(queue.length){const path=queue.shift(),tail=path[path.length-1];if(tail===end)return path.slice(1);
    for(const [a,b] of edges){const n=a===tail?b:b===tail?a:null;if(n!==null&&!seen.has(n)){seen.add(n);queue.push([...path,n]);}}}
  return [];
}
const start=8*60, residents=people.map(([name,job,color,plan],i)=>({name,job,color,plan,node:plan[0],x:nodes[plan[0]][0],y:nodes[plan[0]][1],i,memory:[],news:new Set(),path:[],goal:plan[0]}));
let minute=start,index=0,playing=true,speed=1,timer,stories=[],bulletins=[],lastPair=new Map();
const stamp=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
function add(text,who=[]){const event={time:minute,text};stories.unshift(event);stories.length=Math.min(stories.length,80);for(const r of who){r.memory.unshift(event);r.memory.length=Math.min(r.memory.length,12);}}
function publish(r,msg){const id=bulletins.length;bulletins.push(msg);r.news.add(id);add(r.name+' 记下了一条消息：“'+msg+'”',[r]);}
function interact(){
  for(const a of residents)for(const b of residents.slice(a.i+1)){
    if(a.path.length||b.path.length||a.node!==b.node)continue;
    const key=a.i+'-'+b.i;if(minute-(lastPair.get(key)??-999)<25)continue;
    let from=a,to=b,id=[...a.news].reverse().find(k=>!b.news.has(k));
    if(id===undefined){from=b;to=a;id=[...b.news].reverse().find(k=>!a.news.has(k));}
    lastPair.set(key,minute);
    if(id!==undefined){to.news.add(id);add(from.name+' 在'+spots[a.node][0]+'告诉'+to.name+'：“'+bulletins[id]+'”',[from,to]);}
    else add(a.name+' 和'+b.name+' 在'+spots[a.node][0]+'碰面，聊了几句。',[a,b]);
  }
}
function move(r){
  const slot=Math.floor((minute-start)/90)%6,goal=r.plan[slot];
  if(goal!==r.goal&&!r.path.length){r.goal=goal;r.path=route(r.node,goal);}
  let budget=28;
  while(budget>0&&r.path.length){
    const node=r.path[0],[x,y]=nodes[node],dx=x-r.x,dy=y-r.y,d=Math.hypot(dx,dy);
    if(d>budget){r.x+=dx/d*budget;r.y+=dy/d*budget;break;}
    r.x=x;r.y=y;r.node=node;r.path.shift();budget-=d;
    if(!r.path.length)add(r.name+' 到了'+spots[r.goal][0]+'。',[r]);
  }
}
function tick(){minute+=5;residents.forEach(move);interact();render();}
function schedule(){clearInterval(timer);if(playing&&!$('modal').open)timer=setInterval(tick,2100/speed);}
function face(r){return '<span class="face" style="background:'+r.color+'"><img alt="" src="p'+r.i+'.png"></span>';}
function observe(i){index=i;render();}
function setup(){
  spots.forEach(([name,x,y],i)=>{if(i>2)return;const t=document.createElement('span');t.className='tag';t.textContent=name;t.style.left=x/540*100+'%';t.style.top=(y-57)/350*100+'%';$('labels').append(t);});
  for(const r of residents){
    const p=document.createElement('button');p.className='person';p.innerHTML=face(r)+'<span class="who"><b>'+r.name+'</b><small>'+r.job+'</small></span><span class="place"></span>';p.onclick=()=>observe(r.i);$('people').append(p);
    const s=document.createElement('button');s.className='sprite';s.setAttribute('aria-label','观察'+r.name);s.innerHTML='<img src="p'+r.i+'.png" alt=""><span class="tip">'+r.name+'</span>';s.onclick=()=>observe(r.i);$('sprites').append(s);
    add(r.name+' 在'+spots[r.node][0]+'开始了一天。',[r]);
  }
  publish(residents[0],'傍晚来溪桥画一张小镇速写吧。');interact();render();schedule();
}
function render(){
  $('time').textContent=stamp(minute);$('day').textContent='小镇第 '+(Math.floor(minute/1440)+1)+' 天';
  $('play').textContent=playing?'Ⅱ 暂停':'▷ 继续';$('speed').textContent=speed+'×';
  for(const r of residents){
    const p=$('people').children[r.i],s=$('sprites').children[r.i],chosen=r.i===index;
    p.classList.toggle('on',chosen);p.setAttribute('aria-pressed',chosen);p.querySelector('.place').textContent=r.path.length?'步行中':spots[r.node][0];
    s.classList.toggle('on',chosen);s.querySelector('.tip').hidden=!chosen;
    const group=residents.filter(k=>!k.path.length&&!r.path.length&&k.node===r.node);
    const offset=group.length>1?(group.indexOf(r)-(group.length-1)/2)*15:0;
    s.style.left=(r.x+offset)/540*100+'%';s.style.top=r.y/350*100+'%';s.style.zIndex=chosen?4:2;
  }
  const r=residents[index],detail=$('detail');detail.innerHTML='<div class="detailtop">'+face(r)+'<div><small>正在观察</small><h3>'+r.name+'</h3></div></div><p></p><h4>最近的记忆</h4>';
  detail.querySelector('p').textContent=r.path.length?'正在前往'+spots[r.goal][0]+'。':'在'+spots[r.node][0]+spots[r.node][3]+'。';
  for(const e of r.memory.slice(0,3)){const div=document.createElement('div');div.className='memory';div.textContent=stamp(e.time)+' · '+e.text;detail.append(div);}
  const fragment=document.createDocumentFragment();
  for(const e of stories.slice(0,24)){const row=document.createElement('div');row.className='feedrow';const time=document.createElement('time');time.textContent=stamp(e.time);const line=document.createElement('span');line.textContent=e.text;row.append(time,line);fragment.append(row);}
  $('feed').replaceChildren(fragment);
}
function show(html){$('dialogbody').innerHTML=html;$('modal').showModal();schedule();}
$('play').onclick=()=>{playing=!playing;render();schedule();};
$('speed').onclick=()=>{speed=speed===1?2:speed===2?4:1;render();schedule();};
$('about').onclick=()=>show('<h2>关于柳溪镇</h2><p>灵感来自 Smallville。2023 年的 Generative Agents 研究让 25 位虚拟居民通过记忆、反思和规划生活在同一座小镇。</p><p>柳溪镇是一个独立的规则模拟。六位居民按日程移动，相遇时会交流各自听到的消息。你可以把一句话交给一个人，再追踪它的去向。</p><p>模拟在当前页面运行，刷新后重新开始。</p><a href="https://arxiv.org/abs/2304.03442" target="_blank" rel="noopener">阅读研究论文</a>');
$('rumor').onclick=()=>{
  show('<h2>投放一条消息</h2><form id="compose"><label for="recipient">先告诉谁</label><select id="recipient"></select><label for="message">想让居民听到什么？</label><input id="message" maxlength="60" placeholder="例如，溪桥边的花开了。" required><button class="primary">告诉居民</button></form>');
  for(const r of residents){$('recipient').add(new Option(r.name,r.i));}$('recipient').value=index;
  $('compose').onsubmit=e=>{e.preventDefault();const msg=$('message').value.trim();if(!msg){$('message').focus();return;}index=Number($('recipient').value);publish(residents[index],msg);$('modal').close();render();};
};$('modal').addEventListener('close',schedule);setup();
