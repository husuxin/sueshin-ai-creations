(() => {
  "use strict";
  const NS="http://www.w3.org/2000/svg";
  const center={x:164,y:113},grid=7;
  const pins=[{x:92,y:64},{x:236,y:151}];
  const designs={
    bridge:{name:"河西桥",mail:"寄自河西桥头",caption:"石拱下第一道水纹开了。桥上的人停下一会儿，等水面晃回一个完整的灯影。",start:[-2,1,1],retry:[1,-2,3]},
    skate:{name:"旧旱冰鞋",mail:"寄自旱冰场边",caption:"鞋尖的红带有点松。出发前有人弯腰系过一次，等两个人都站稳，才松开扶栏的手。",start:[1,-2,3],retry:[-2,1,2]},
    projector:{name:"小放映机",mail:"寄自礼堂后排",caption:"屋灯亮起前，从放映窗斜斜落下一束光。幕布上只剩片尾，回家的人还在商量下次坐哪排。",start:[2,1,2],retry:[-1,2,1]}
  };
  const order=Object.keys(designs);
  const known=values=>new Set(Array.isArray(values)?values.filter(id=>Object.hasOwn(designs,id)):[]);
  const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
  function btn(text,action,fn,cls="wp-btn"){
    const b=node("button",cls,text);b.type="button";b.dataset.printAction=action;b.addEventListener("click",fn);return b;
  }
  const svg=(tag,attrs={})=>{const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e;};
  const outline=(d,w=2)=>svg("path",{d,fill:"none",stroke:"currentColor","stroke-width":w,"stroke-linejoin":"round","stroke-linecap":"round"});
  const solid=d=>svg("path",{d,fill:"currentColor","fill-rule":"evenodd"});
  function circle(cx,cy,r,fill,stroke="none",w=0){return svg("circle",{cx,cy,r,fill,stroke,"stroke-width":w});}
  function textSvg(x,y,text,size,anchor="start"){
    const t=svg("text",{x,y,"font-size":size,"text-anchor":anchor,fill:"currentColor","font-family":"Songti SC, SimSun, serif","font-weight":650,"letter-spacing":1});t.textContent=text;return t;
  }
  const paper="#fbf2dc";
  function bridge(base,red){
    base.append(solid("M67 107 Q155 96 253 106 L253 139 L240 139 Q224 106 208 139 L195 139 Q164 91 134 139 L120 139 Q103 111 86 140 L67 142 Z"));
    base.append(outline("M64 106 Q161 94 255 105 M68 103 Q161 91 252 102 M73 150 q14 -5 29 -1 m8 1 q9 -4 21 -2 m13 4 q18 -7 33 -2 m12 -2 q10 -4 23 -2 m7 -3 21 -3",2));
    base.append(outline("M75 98 V88 m12 9 v-9 m12 7 v-8 m12 7 v-9 m12 7 v-8 m12 7 v-8 m12 6 v-8 m12 7 v-9 m12 8 v-8 m12 8 v-8 m12 9 v-8 m12 9 v-8 m12 10 v-8 m12 10 v-8 M74 88 Q163 76 244 88",1.7));
    base.append(outline("M78 154 q9 -4 16 -2 m11 5 10 -2 m42 3 q16 -5 30 -1 m30 -5 13 -3 M62 130 l7 -9 m-4 12 -2 -9",1.4));
    red.append(outline("M82 143 Q104 108 124 140 M131 140 Q162 88 198 139 M206 140 Q222 107 243 138 M102 112 l2 7 m12 -10 3 5 m32 -11 1 6 m28 -6 -2 5 m32 4 2 4 m15 -7 1 5",2));
    red.append(outline("M103 86 V66 M100 76 h6 M97 65 q6 -9 12 0 l-2 8 h-8 z M219 86 V66 M213 65 q6 -9 12 0 l-2 8 h-8 z",1.7));
    red.append(circle(150,73,3.3,"currentColor"),solid("M147 78 q3 -3 6 0 l3 9 -10 1 z"),outline("M148 87 l-3 5 m8 -6 4 5 m-1 -11 5 3",2));
    red.append(outline("M98 159 q15 -5 27 -2 m9 5 q14 -7 26 -2 m14 -3 q7 -2 14 -2",1.6));
  }
  function skate(base,red){
    base.append(solid("M113 66 Q127 62 143 69 L149 85 Q156 91 173 98 L193 104 Q208 108 214 118 Q215 124 205 127 L174 130 Q147 128 121 124 L103 122 Q98 117 102 108 L109 92 Z"));
    base.append(outline("M100 126 Q157 138 209 130 M106 128 l-3 7 93 6 7 -10 M119 137 l-4 7 m63 -4 2 7",3));
    for(const [x,y] of [[115,145],[182,150]])base.append(circle(x,y,11,"currentColor"),circle(x,y,6,paper),circle(x,y,2.3,"currentColor"));
    base.append(outline("M117 70 q10 -3 21 0 M115 76 q10 -3 21 0 M109 110 q18 1 30 9",1.7));
    base.append(outline("M77 132 l15 2 m-22 5 20 2 m-12 5 17 1 M207 151 l16 1",1.6));
    red.append(solid("M139 72 l7 -3 7 18 12 8 -5 7 -16 -10 z"),outline("M142 76 l8 -4 m-6 9 8 -4 m-4 9 8 -4 m-2 9 9 -4 m-3 9 10 -4",2.6));
    red.append(outline("M106 115 Q128 124 154 123 Q187 125 210 119 M117 100 q12 -5 19 2 -7 1 -17 4 m17 -4 7 -2",2.4));
    red.append(circle(115,145,3.9,"currentColor"),circle(182,150,3.9,"currentColor"),outline("M154 67 q-9 -13 -16 -9 0 7 12 9 -7 -12 1 -14 5 4 1 13",1.8));
    red.append(outline("M96 154 q20 4 32 3 m10 1 q15 3 25 2 m39 -3 16 1",1.4));
  }
  function projector(base,red){
    for(const [x,y,r] of [[128,77,19],[179,74,22]]){
      base.append(circle(x,y,r,"currentColor"),circle(x,y,r-3,paper),circle(x,y,3.3,"currentColor"));
      for(let i=0;i<5;i++){const a=i*2*Math.PI/5-.8;base.append(circle(x+Math.cos(a)*r*.58,y+Math.sin(a)*r*.58,r*.19,"currentColor"));}
    }
    base.append(outline("M119 95 l5 8 54 1 10 -10 M167 96 l-2 7 M117 102 h78 q6 0 6 6 v29 q0 4 -6 4 h-77 q-6 0 -6 -6 v-24 q0 -7 5 -8 z",3));
    base.append(solid("M200 113 l10 -3 9 -6 5 2 v24 l-5 2 -9 -6 -11 -1 z M145 141 h12 v7 l20 13 -4 3 -23 -11 -24 11 -5 -3 24 -13 z"));
    base.append(outline("M120 113 h16 m-16 5 h16 m-16 5 h16 m-16 5 h16 M220 108 v20",1.7));
    red.append(outline("M112 74 q5 -18 20 -14 M160 69 q7 -18 22 -15 M147 79 Q159 113 184 101 L192 114",2.3));
    red.append(svg("rect",{x:146,y:109,width:39,height:22,rx:2,fill:"none",stroke:"currentColor","stroke-width":2.5}),circle(156,120,4.2,"currentColor"),circle(174,120,4.2,"currentColor"));
    red.append(outline("M192 128 v6 m-5 -3 h9 M227 108 l22 -9 m-22 17 25 -2 m-25 9 23 7",1.7));
    red.append(outline("M100 151 l19 2 m61 5 20 -2 m-9 -8 12 -2",1.5));
  }
  const paint={bridge,skate,projector};
  function registerMarks(parent,top){
    const g=svg("g",{class:"wp-register",fill:"none",stroke:"currentColor","stroke-width":top?1.6:3.7,"stroke-linecap":"round","stroke-linejoin":"round"});
    g.append(svg("path",{d:"M83 66 h9 v-10 l7 4 -7 3"}),svg("path",{d:"M228 147 q1 12 11 8 l3 -6 m-6 9 2 3"}));
    parent.append(g);
  }
  function stamp(id,withPins=true){
    const def=designs[id],art=svg("svg",{viewBox:"0 0 328 224",class:"wp-stamp",role:"img","aria-label":def.name+"双色套印图"});
    const ground=svg("g",{color:"#345b62"}), moving=svg("g",{color:"#b54639"});
    art.append(svg("rect",{x:3,y:3,width:322,height:218,rx:8,fill:paper,stroke:"#c6b99b","stroke-width":1}));
    art.append(svg("rect",{x:27,y:18,width:274,height:183,rx:12,fill:"none",stroke:"#93a59a","stroke-width":1.1,"stroke-dasharray":"2 3"}));
    ground.append(textSvg(43,42,"寒假邮局",9),textSvg(282,42,"套色印",8,"end"),outline("M48 182 q107 -2 232 0",.8),textSvg(164,195,def.mail,9,"middle"));
    paint[id](ground,moving);
    if(withPins){registerMarks(ground,false);registerMarks(moving,true);}
    art.append(ground,moving);return {art,moving};
  }
  function transform(pin,pose){
    const [dx,dy,r]=pose,quarter=((r%4)+4)%4,cos=[1,0,-1,0][quarter],sin=[0,1,0,-1][quarter];
    return {x:center.x+(pin.x-center.x)*cos-(pin.y-center.y)*sin+dx*grid,y:center.y+(pin.x-center.x)*sin+(pin.y-center.y)*cos+dy*grid};
  }
  function errors(pose){return pins.map(p=>{const t=transform(p,pose);return Math.hypot(t.x-p.x,t.y-p.y);});}
  function aligned(pose){return errors(pose).every(d=>d<1);}
  function transformAttr(p){return "translate("+p[0]*grid+" "+p[1]*grid+") rotate("+p[2]*90+" "+center.x+" "+center.y+")";}
  function reward(container,received,back){
    const owned=known(received);container.replaceChildren();
    const article=node("section","wp-wrap wp-reward");article.setAttribute("aria-label","集印纪念封");container.append(article);
    if(owned.size<order.length){
      article.append(node("h3","","三站同邮"),node("p","wp-note","还需 "+(3-owned.size)+" 枚邮戳，才能启封这封寒假来信。"));
      if(back)article.append(btn("回到套印台","back",back));return;
    }
    const top=node("div","wp-reward-head");top.append(node("div","wp-kicker","寒假邮局 · 集印纪念封"),node("h3","","三站同邮"));
    const letter=node("div","wp-letter"),controls=node("div","wp-controls");let reverse=false;
    function draw(){
      letter.replaceChildren();
      if(reverse){
        letter.append(node("p","wp-address","寄给开学后第一个早到的人"),node("p","","桥上的风还冷，溜冰场已经有人试着把两只脚抬起来。我们沿路盖了三枚印，最晚的那枚是在礼堂门口等灯熄了才盖的。"));
        for(const id of order){const item=node("p","wp-station");item.append(node("strong","",designs[id].name+"　"),document.createTextNode(designs[id].caption));letter.append(item);}
        letter.append(node("p","wp-sign","校报地图小组　寒假最后一个周日"));
      }else{
        const strip=node("div","wp-triptych");for(const id of order)strip.append(stamp(id,false).art);
        letter.append(strip,node("p","wp-address","收件：高二理科班　靠窗那张长桌"),node("p","","把三枚印放进同一只信封，假期走过的三站就能一块儿寄回教室。"));
      }
      controls.replaceChildren(btn(reverse?"看邮戳正面":"翻到信纸背面","flip-reward",()=>{reverse=!reverse;draw();}));
      if(back)controls.append(btn("回到套印台","back",back));
    }
    article.append(top,letter,controls);draw();
  }
  window.mountWinterPrintReward=(container,completedArray)=>reward(container,completedArray);
  window.mountWinterPrint=function(container,completedArray,onWin){
    if(!container)return;
    const owned=known(completedArray),poses={},won={},replays={};for(const id of order){poses[id]=[...designs[id].start];won[id]=owned.has(id);if(won[id])poses[id]=[0,0,0];replays[id]=0;}
    let current=order.find(id=>!owned.has(id))||order[0];
    function render(){
      container.replaceChildren();const wrap=node("section","wp-wrap");wrap.setAttribute("aria-label","寒假邮局双色套印台");
      const intro=node("p","wp-intro","靛青底版已经印好。移动、旋转朱红版，让左侧的小旗尖和右侧的弯月钩都重合，再压下手柄。");
      const tabs=node("div","wp-tabs");for(const id of order){
        const b=btn((owned.has(id)?"✓ ":"")+designs[id].name,"style-"+id,()=>{current=id;render();tabsFocus(id);});
        b.setAttribute("aria-pressed",String(id===current));tabs.append(b);
      }
      const layout=node("div","wp-layout"),board=node("div","wp-board"),controls=node("div","wp-controls");
      board.tabIndex=0;board.setAttribute("role","group");board.setAttribute("aria-label","套印工作台，方向键平移，Q 和 E 旋转，回车压印");
      const {art,moving}=stamp(current);board.append(art);
      const legend=node("div","wp-legend");legend.append(node("span","","● 靛青底版"),node("span","","● 朱红上版"));
      const readout=node("p","wp-readout");readout.setAttribute("aria-live","polite");
      const directions=node("div","wp-moves"),rot=node("div","wp-rotation"),actions=node("div","wp-actions");
      const result=node("p","wp-result");result.setAttribute("role","status");const collection=node("div","wp-collection");
      const adjustments=[];
      function update(){
        moving.setAttribute("transform",transformAttr(poses[current]));
        const [x,y,r]=poses[current];const horizontal=x===0?"横向居中":(x<0?"左":"右")+Math.abs(x)+"格",vertical=y===0?"纵向居中":(y<0?"上":"下")+Math.abs(y)+"格";
        readout.textContent=horizontal+" · "+vertical+" · 朱版转角 "+(r*90)+"°";
        for(const [b,dx,dy] of adjustments)b.disabled=won[current]||Math.abs(x+dx)>3||Math.abs(y+dy)>3;
        rot.querySelectorAll("button").forEach(b=>b.disabled=won[current]);press.disabled=won[current];help.disabled=won[current];
        collection.replaceChildren(node("span","","已集印 "+owned.size+" / 3"));
        if(owned.size===3)collection.append(btn("拆开集印纪念封","reward",()=>reward(container,[...owned],render),"wp-btn wp-reward-link"));
        if(won[current]){result.textContent=designs[current].name+"已压印。"+designs[current].caption;wrap.dataset.won="true";}
        else delete wrap.dataset.won;
      }
      function adjust(dx,dy,turn){
        if(won[current])return;const p=poses[current];const col=p[0]+dx,line=p[1]+dy;
        if(Math.abs(col)>3||Math.abs(line)>3){result.textContent="已经碰到滑轨边缘。";return;}
        poses[current]=[col,line,(p[2]+turn+4)%4];result.textContent=aligned(poses[current])?"两枚定位记号都已重合，可以试印。":"";
        update();
      }
      for(const [label,id,dx,dy] of [["← 左移","left",-1,0],["↑ 上移","up",0,-1],["↓ 下移","down",0,1],["→ 右移","right",1,0]]){
        const b=btn(label,id,()=>adjust(dx,dy,0));adjustments.push([b,dx,dy]);directions.append(b);
      }
      rot.append(btn("↶ 左转 90°","ccw",()=>adjust(0,0,-1)),btn("↷ 右转 90°","cw",()=>adjust(0,0,1)));
      function pressInk(){
        if(won[current])return;if(!aligned(poses[current])){
          const [a,b]=errors(poses[current]);result.textContent=poses[current][2]!==0?"旗尖和弯钩的朝向还不同。先旋转朱版，观察两枚记号。":(a>=1&&b>=1?"两枚记号都往同一个方向偏着。沿滑轨把朱版挪回来。":"还有一枚记号露在外边，再看一眼。");return;
        }
        won[current]=true;const fresh=!owned.has(current);owned.add(current);update();
        const tab=tabs.querySelector('[data-print-action="style-'+current+'"]');if(tab)tab.textContent="✓ "+designs[current].name;
        if(fresh&&typeof onWin==="function")onWin(current);
      }
      const press=btn("压下手柄","press",pressInk,"wp-btn wp-press");
      const help=btn("看定位提示","hint",()=>{
        const [x,y,r]=poses[current];result.textContent=r!==0?"先把小旗的竖杆朝上、旗尖朝右，弯月的开口应朝上。":x!==0?"两道旗杆之间还有 "+Math.abs(x)+" 格横向距离。朱版要往"+(x<0?"右":"左")+"移。":y!==0?"横向已经对上。沿滑轨往"+(y<0?"下":"上")+"挪 "+Math.abs(y)+" 格。":"两处都对齐了，按下手柄即可。";
      });
      const reset=btn("重新架版","reset",()=>{
        replays[current]++;poses[current]=[...(replays[current]%2?designs[current].retry:designs[current].start)];won[current]=false;result.textContent="已重新架版。";update();
      });
      actions.append(press,help,reset);
      board.addEventListener("keydown",e=>{
        if(e.altKey||e.ctrlKey||e.metaKey)return;
        const key=e.key.toLowerCase();const keys={arrowleft:[-1,0,0],arrowright:[1,0,0],arrowup:[0,-1,0],arrowdown:[0,1,0],q:[0,0,-1],e:[0,0,1]};
        if(Object.hasOwn(keys,key)){e.preventDefault();e.stopPropagation();adjust(...keys[key]);}
        else if(key==="enter"||key===" "){e.preventDefault();e.stopPropagation();pressInk();}
      });
      controls.append(directions,rot,actions);layout.append(board,controls);wrap.append(intro,tabs,layout,legend,readout,result,collection);container.append(wrap);update();
    }
    function tabsFocus(id){container.querySelector('[data-print-action="style-'+id+'"]')?.focus({preventScroll:true});}
    render();
  };
})();
