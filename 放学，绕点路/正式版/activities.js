(() => {
  "use strict";
  const titles = {
    common_3:"给三位路人指路", common_11:"把四折地图接起来", zeng_3:"取景框里的水位线",
    yi_3:"听清交棒的两下", peng_3:"板凳巷的手绘迷宫", kang_3:"两手走到河边",
    xin_3:"徐家的两张面单", yan_3:"三个杯子，一枚旧币"
  };
  const active = new WeakMap();
  function make(tag,text="",className="") {
    const node=document.createElement(tag);node.className=className;
    if (text) node.textContent=text;
    return node;
  }
  function button(text,fn,key) {
    const b=make("button",text,"ra-button");b.type="button";if(key)b.dataset.act=key;b.addEventListener("click",fn);return b;
  }
  function row(parent,className="ra-row") {const node=make("div","",className);parent.append(node);return node;}
  function group(parent,title) {const box=make("fieldset","","ra-group");box.append(make("legend",title));parent.append(box);return box;}
  function select(parent,label,choices) {
    const wrapper=make("label","","ra-select");wrapper.append(make("span",label));
    const input=make("select");input.append(new Option("选一条路",""));
    choices.forEach((item,i)=>input.append(new Option(item,String(i))));wrapper.append(input);parent.append(wrapper);return input;
  }
  function routes(api) {
    const {area,intro,say,win}=api;
    intro("值班桌上有三种纸路条。看清路况，在每位路人的行程卡上夹好一张。");
    const routes=["有顶连廊","河堤缓坡","操场水房"];
    const list=row(area,"ra-road-list");
    ["有顶连廊｜挡雨，入口有三级台阶。","河堤缓坡｜露天，全段平整，推车可过。","操场水房｜地上是碎石，沿路能给水壶装水。"].forEach(text=>list.append(make("p",text)));
    const people=["抱着刚印的校报，外面下起雨。","推着饭盒车，最怕汤洒在台阶上。","刚跑完八百米，想先给空水壶续满。"];
    const choices=people.map(label=>select(area,label,routes));
    area.append(button("夹好路条",()=>{
      const missing=choices.findIndex(c=>c.value==="");
      if(missing>=0){say("第"+(missing+1)+"张行程卡还空着。");choices[missing].focus();return;}
      const wrong=choices.findIndex((c,i)=>Number(c.value)!==i);
      if(wrong>=0){say(["校报油墨还没干，先找有顶的那条。","饭盒车的轮子得避开台阶和碎石。","想一想在哪条路能打开水龙头。"][wrong]);return;}
      win("三张路条都夹好了。校报没湿，半碗汤没泼出来，最后一个水壶也装满了。");
    },"submit"));
  }
  function folds({area,intro,say,win}) {
    intro("印样摊平后，四格沿纸面从左向右读。转动倒印的两格，让前一格的终点接住后一格的起点。");
    const path=["校门","报栏","小桥","栾树","末站"], flipped=[false,true,true,false];
    const strip=row(area,"ra-folds"),cells=[];
    function draw(){cells.forEach((cell,i)=>{
      const a=path[i],b=path[i+1];cell.replaceChildren(make("small","折面 "+(i+1)),make("strong",flipped[i]?b:a),make("span","↓"),make("strong",flipped[i]?a:b),make("small","旋转半圈"));
      cell.dataset.flipped=String(flipped[i]);cell.setAttribute("aria-label","折面"+(i+1)+"，"+(flipped[i]?b+"到"+a:a+"到"+b)+"，点击旋转半圈");
    });}
    flipped.forEach((_,i)=>{const cell=button("",()=>{flipped[i]=!flipped[i];draw();},"fold-"+i);cells.push(cell);strip.append(cell);});draw();
    area.append(button("沿折痕试读",()=>{
      const ends=flipped.map((f,i)=>f?[path[i+1],path[i]]:[path[i],path[i+1]]);
      if(ends[0][0]!=="校门"){say("读者该从校门拿到图。请看第一格。");return;}
      for(let i=1;i<ends.length;i++)if(ends[i-1][1]!==ends[i][0]){say("折面 "+i+" 接 "+(i+1)+" 时，"+ends[i-1][1]+" 遇见了 "+ends[i][0]+"。再转一格试试。");return;}
      win("校门、报栏、小桥、栾树、末站连成了一条路。油墨干透以后，这张就可以拿在手里出门。");
    },"submit"));
  }
  function framing({area,intro,say,win}) {
    intro("把三格宽、两格高的取景框移到合适的位置。曾欣想同时留下等车的人和水位刻度，右下角的广告不进照片。");
    const width=5,height=3,objects={"1,1":"等车的人","3,2":"水位刻度","4,2":"广告牌","0,0":"树梢","4,0":"屋檐","2,1":"河面"};
    let x=0,y=0;const grid=row(area,"ra-viewfinder");grid.setAttribute("role","img");
    const buttons=[];
    function inside(col,ln){return col>=x&&col<x+3&&ln>=y&&ln<y+2;}
    function draw(){
      grid.replaceChildren();const visible=[];
      for(let ln=0;ln<height;ln++)for(let col=0;col<width;col++){
        const label=objects[col+","+ln],included=inside(col,ln);
        const tile=make("div",label||"·","ra-photo-cell");tile.dataset.inside=String(included);
        if(included&&label)visible.push(label);grid.append(tile);
      }
      grid.setAttribute("aria-label","框内有"+visible.join("、"));
      buttons.forEach(([b,dx,dy])=>{b.disabled=x+dx<0||x+dx>2||y+dy<0||y+dy>1;});
    }
    const controls=row(area);for(const [label,dx,dy,key] of [["向左",-1,0,"left"],["向右",1,0,"right"],["向上",0,-1,"up"],["向下",0,1,"down"]]){
      const b=button(label,()=>{x+=dx;y+=dy;draw();},key);buttons.push([b,dx,dy]);controls.append(b);
    }draw();
    area.append(button("按下快门",()=>{
      if(inside(4,2)){say("广告挤到照片里了。往靠河的那一侧移一格。");return;}
      if(!inside(1,1)||!inside(3,2)){say(!inside(1,1)?"等车的人还在框外。":"水位尺最下面的刻度还没照全。");return;}
      win("咔哒。站棚里的人和水位刻度留在同一张底片，河面从两者之间穿过。");
    },"submit"));
  }
  function mixer({area,intro,say,win,onDispose}) {
    intro("易黛想留一点看台底声，听清鞋步，还要让交棒的双击更响。每轨有静音到三档，三种声音都要保留。");
    const tracks=["看台底声","跑鞋脚步","交棒双击"],levels=[3,1,0];let ctx=null,timer=null;
    const inputs=tracks.map((text,i)=>{
      const lab=make("label","","ra-fader"),caption=make("span",text),slider=make("input"),value=make("output");
      slider.type="range";slider.min="0";slider.max="3";slider.step="1";slider.value=String(levels[i]);slider.setAttribute("aria-label",text);
      function change(){levels[i]=Number(slider.value);value.textContent=["静音","一档","二档","三档"][levels[i]];slider.setAttribute("aria-valuetext",value.textContent);}
      slider.addEventListener("input",change);change();lab.append(caption,slider,value);area.append(lab);return slider;
    });
    const meter=make("p","试听时会显示三个声部的响度。","ra-meter");area.append(meter);
    function stop(){clearTimeout(timer);if(ctx&&ctx.state!=="closed")ctx.close().catch(()=>{});ctx=null;}
    onDispose(stop);
    area.append(button("试听四拍",async()=>{
      stop();meter.textContent=tracks.map((t,i)=>t+" "+("▮".repeat(levels[i])||"—")).join("　");meter.classList.add("playing");
      timer=setTimeout(()=>meter.classList.remove("playing"),1100);
      const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;
      try{
        const own=ctx=new AudioContext();await own.resume();if(ctx!==own)return;
        function tap(freq,start,duration,gain,type){
          if(!gain)return;const tone=own.createOscillator(),amp=own.createGain();
          tone.type=type;tone.frequency.value=freq;amp.gain.setValueAtTime(.001,start);amp.gain.exponentialRampToValueAtTime(gain,start+.012);amp.gain.exponentialRampToValueAtTime(.001,start+duration);
          tone.connect(amp);amp.connect(own.destination);tone.start(start);tone.stop(start+duration+.01);
        }
        const t=own.currentTime+.025;
        for(let i=0;i<4;i++){tap(183+i*7,t+i*.23,.2,levels[0]*.009,"triangle");tap(85,t+i*.23,.08,levels[1]*.035,"sine");}
        tap(830,t+.46,.07,levels[2]*.036,"sine");tap(830,t+.57,.07,levels[2]*.036,"sine");
        setTimeout(()=>{if(ctx===own)stop();},1150);
      }catch{ /* The three visible meters also expose the selected mix. */ }
    },"listen"));
    area.append(button("把混音交给易黛",()=>{
      if(levels[0]!==1){say("看台底声要剩一档，保留现场又让出前景。");inputs[0].focus();return;}
      if(levels[1]<=levels[0]||levels[2]<=levels[1]){say("请让跑鞋高于底声，交棒双击再高过跑鞋。");return;}
      stop();win("一档看台、二档跑鞋、三档双击。易黛听见第二下，恰好伸手接住了棒。");
    },"submit"));
  }
  function maze({area,intro,say,win}) {
    intro("从校门出发，先捡回铅笔，再到板凳交稿。按方向键或小路下方的按钮，每次走一个格子。");
    const map=["S..#B",".#.#.","..P..","##.#.","....."];let x=0,y=0,got=false,steps=0;
    const board=row(area,"ra-board ra-maze");board.tabIndex=0;board.setAttribute("role","group");board.setAttribute("aria-label","五行五列的迷宫，方向键移动");
    const note=make("p","","ra-meter");area.append(note);
    function draw(){board.replaceChildren();map.forEach((line,j)=>Array.from(line).forEach((tile,i)=>{
      const here=x===i&&y===j;const current=here?"你":tile==="#"?"墙":tile==="S"?"门":tile==="P"&&!got?"笔":tile==="B"?"凳":"·";
      const cell=make("span",current,"ra-cell");cell.dataset.tile=here?"you":tile;board.append(cell);
    }));note.textContent="第 "+(y+1)+" 行，第 "+(x+1)+" 列 · "+(got?"铅笔已收好":"还没捡到铅笔")+" · "+steps+" 步";}
    const moves={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
    function move(key){
      const [dx,dy]=moves[key],next=map[y+dy]?.[x+dx];
      if(!next||next==="#"){say("这边有墙，再试一条街。");return;}
      x+=dx;y+=dy;steps++;if(next==="P")got=true;draw();
      if(next==="B"){if(got)win("铅笔带到了板凳。彭慧珺在地图边沿描下你刚走过的第 "+steps+" 步。");else say("找到板凳了，作者的铅笔还留在巷子里。");}
      else say(next==="P"?"铅笔找到，去右上角的板凳。":"");
    }
    board.addEventListener("keydown",e=>{if(moves[e.key]&&!area.disabled){e.preventDefault();e.stopPropagation();move(e.key);}});
    const controls=row(area);for(const [key,label] of Object.entries({ArrowUp:"向上",ArrowLeft:"向左",ArrowDown:"向下",ArrowRight:"向右"}))controls.append(button(label,()=>move(key),key));draw();
  }
  function horse({area,intro,say,win}) {
    intro("把马从左上角送到蓝色河岸，正好两手。先直一格再向斜边跳一格；如果直走的马腿被木桩占住，这手就不能走。");
    let x=0,y=0,count=0;const marked=[[0,0]],labels=["甲","乙","丙","丁","戊"];
    const board=row(area,"ra-board ra-chess"),meter=make("p","","ra-meter");area.append(meter);
    function coordinate(i,j){return labels[i]+(j+1);}
    function tryMove(i,j){
      if(count===2){say("两手都用完了。点重新摆盘，从起点再走一局。");return;}
      const dx=i-x,dy=j-y;
      if(Math.abs(dx)*Math.abs(dy)!==2){say("马走日字，应当横二纵一，或横一纵二。");return;}
      const legX=x+(Math.abs(dx)===2?Math.sign(dx):0),legY=y+(Math.abs(dy)===2?Math.sign(dy):0);
      if((legX===1&&legY===0)||(i===1&&j===0)){say("乙1的木桩挡住了这一手，换个起步方向。");return;}
      x=i;y=j;count++;marked.push([x,y]);draw();
      if(count===2&&x===3&&y===3)win("甲1、乙3、丁4。两个人都看清了起手的位置，河岸留给了下一盘。");
      else if(count===2)say("第二手停在"+coordinate(x,y)+"，离河岸还有距离。可以重新摆盘。");
      else say("第一手在"+coordinate(x,y)+"。下一手要落在丁4。");
    }
    function draw(){board.replaceChildren();for(let j=0;j<5;j++)for(let i=0;i<5;i++){
      const text=x===i&&y===j?"马":i===1&&j===0?"桩":i===3&&j===3?"岸":"·";
      const b=button("",()=>tryMove(i,j),"square-"+i+"-"+j);
      b.classList.add("ra-chess-square");b.append(make("small",coordinate(i,j)),make("strong",text));b.dataset.tile=text;
      b.setAttribute("aria-label",coordinate(i,j)+"，"+(text==="·"?"空格":text));board.append(b);
    }meter.textContent="已用 "+count+" / 2 手 · "+marked.map(p=>coordinate(...p)).join(" → ");}
    area.append(button("重新摆盘",()=>{x=0;y=0;count=0;marked.splice(1);draw();say("");},"reset-board"));draw();
  }
  function noodles({area,intro,say,win}) {
    intro("看两位客人亲口写下的面单，再替徐昕把两碗面一碗一碗端出去。每碗的汤底、配菜和小料都能单独改。");
    const orders=[{name:"收摊的阿姨",note:"我想喝点热汤，卧个蛋；今天围巾是白的，辣油先别放。",right:[0,0,0]},
      {name:"晚自习前的学生",note:"我要拌面，添绿叶菜，吃完回学校；一点辣油就行。",right:[1,1,1]}];
    const options=[["清汤","干拌"],["荷包蛋","烫青菜"],["不放辣","一点辣油"]],labels=["汤底","配菜","小料"];
    const selections=[[-1,-1,-1],[-1,-1,-1]],served=[false,false];let index=0;
    const tabs=row(area),note=make("p","","ra-order"),prep=row(area,"ra-prep");
    area.append(note,prep);
    function draw(){
      tabs.replaceChildren();orders.forEach((order,i)=>{const b=button(order.name+(served[i]?" · 已上桌":""),()=>{index=i;draw();say("");},"order-"+i);b.setAttribute("aria-pressed",String(i===index));tabs.append(b);});
      note.textContent=orders[index].note;prep.replaceChildren();
      options.forEach((pair,j)=>{const g=group(prep,labels[j]);pair.forEach((item,i)=>{
        const b=button(item,()=>{selections[index][j]=i;draw();prep.querySelector('[data-act="ingredient-'+j+'-'+i+'"]')?.focus({preventScroll:true});},"ingredient-"+j+"-"+i);
        b.disabled=served[index];b.setAttribute("aria-pressed",String(selections[index][j]===i));g.append(b);
      });});
    }
    area.append(button("端出这碗面",()=>{
      if(served[index]){say("这碗已经端上桌了。看看另一张面单。");return;}
      const wrong=selections[index].findIndex((v,i)=>v!==orders[index].right[i]);
      if(wrong>=0){say("请再看一眼"+orders[index].name+"对"+labels[wrong]+"的要求。");return;}
      served[index]=true;
      if(served.every(Boolean)){draw();win("清汤荷包蛋和微辣青菜拌面都上桌。徐昕用指节敲了一下你的围裙兜：两张面单，收好。");return;}
      index=1-index;draw();say("第一碗上桌了，接着看另一张面单。");
    },"submit"));draw();
  }
  function cups({area,intro,say,win}) {
    intro("旧币放在左杯。按「看下一手」逐次看徐焱交换两个杯子；同样的动作也会用文字写出来。三手结束，再指一只杯。");
    const labels=["左","中","右"],swaps=[[0,1],[1,2],[0,1]];let turn=0,coin=0;
    const stage=row(area,"ra-cups"),description=make("p","","ra-cup-note"),controls=row(area),picks=row(area);
    description.setAttribute("aria-live","polite");
    area.append(description,controls,picks);
    const cards=labels.map((label,i)=>{const cup=make("div","","ra-cup-wrap");cup.append(make("span","","ra-cup-shape"),make("strong",label+"杯"));stage.append(cup);return cup;});
    function draw(){
      next.disabled=turn===swaps.length;
      picks.replaceChildren();
      if(turn===swaps.length)labels.forEach((label,i)=>picks.append(button("指"+label+"杯",()=>{
        if(i===coin)win("右杯一抬，那枚旧币在桌布上转了半圈。徐焱朝你眨了一下眼。");
        else say(label+"杯底是空的。可以再指一次，也可以从开场重放。");
      },"pick-"+i)));
    }
    function reset(){turn=0;coin=0;description.textContent="开场：左杯盖住旧币。三只杯口都向下。";cards.forEach(c=>c.classList.remove("ra-swap"));draw();say("");}
    const next=button("看下一手",()=>{
      const [a,b]=swaps[turn];if(coin===a)coin=b;else if(coin===b)coin=a;turn++;
      cards.forEach(c=>c.classList.remove("ra-swap"));void stage.offsetWidth;
      const travel=cards[b].getBoundingClientRect().left-cards[a].getBoundingClientRect().left;
      cards[a].style.setProperty("--ra-travel",travel+"px");cards[b].style.setProperty("--ra-travel",-travel+"px");
      cards[a].classList.add("ra-swap");cards[b].classList.add("ra-swap");
      description.textContent="第 "+turn+" 手："+labels[a]+"杯与"+labels[b]+"杯互换。"+(turn===3?"现在可以指认旧币。":"其余一杯停在原位。");draw();say("");
    },"next-swap");
    controls.append(next,button("从开场重放",reset,"replay"));reset();
  }
  const games={common_3:routes,common_11:folds,zeng_3:framing,yi_3:mixer,peng_3:maze,kang_3:horse,xin_3:noodles,yan_3:cups};
  window.RELEASE_ACTIVITIES=Object.freeze(titles);
  window.mountReleaseActivity=function(sceneGroup,host,onWin){
    if(!Object.hasOwn(games,sceneGroup)||!host)return;
    active.get(host)?.();
    const panel=host.closest("dialog");let cleanups=[],completed=false,dispose,watch;
    function cleanup(){for(const fn of cleanups.splice(0))fn();}
    function render(){
      cleanup();completed=false;
      const shell=make("section","","release-activity");
      shell.setAttribute("aria-label",titles[sceneGroup]);
      const caption=make("p","","ra-intro"),area=make("fieldset","","ra-field");
      area.setAttribute("aria-label",titles[sceneGroup]);
      const status=make("p","","ra-status");status.setAttribute("role","status");
      const restart=button("重新体验",render,"restart");restart.hidden=true;
      shell.append(caption,area,status,restart);host.replaceChildren(shell);
      games[sceneGroup]({area,intro:text=>{caption.textContent=text;},say:text=>{status.textContent=text;},onDispose:fn=>cleanups.push(fn),win:text=>{
        if(completed)return;completed=true;area.disabled=true;cleanup();shell.dataset.won="true";status.textContent=text;restart.hidden=false;
        if(typeof onWin==="function")onWin(sceneGroup);
      }});
    }
    dispose=()=>{cleanup();watch?.disconnect();panel?.removeEventListener("close",dispose);if(active.get(host)===dispose)active.delete(host);};
    if(panel){watch=new MutationObserver(()=>{if(!host.isConnected)dispose();});watch.observe(panel,{childList:true,subtree:true});}
    active.set(host,dispose);panel?.addEventListener("close",dispose,{once:true});render();
    return dispose;
  };
})();
