(() => {
  'use strict';
  function thumbnail(canvas, sport) {
    const c = canvas.getContext('2d');
    c.save(); c.scale(canvas.width / 100, canvas.height / 80);
    const p = (color, pts) => {c.beginPath(); c.moveTo(...pts[0]); pts.slice(1).forEach(q=>c.lineTo(...q)); c.closePath(); c.fillStyle=color; c.fill();};
    const line = (color,w,pts) => {c.beginPath(); c.moveTo(...pts[0]); pts.slice(1).forEach(q=>c.lineTo(...q)); c.strokeStyle=color; c.lineWidth=w; c.lineJoin='round'; c.lineCap='round'; c.stroke();};
    const circle = (x,y,r,color) => {c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();};
    const tree = (x,y,h,color) => p(color,[[x,y-h],[x+h*.28,y-h*.37],[x+h*.17,y-h*.39],[x+h*.35,y],[x-h*.34,y],[x-h*.16,y-h*.4],[x-h*.27,y-h*.38]]);
    if (sport === 'ski') {
      c.fillStyle='#8abac9';c.fillRect(0,0,100,80);circle(72,17,10,'#ffda87');
      p('#3b7189',[[0,57],[22,30],[29,33],[46,9],[65,38],[76,23],[100,56],[100,80],[0,80]]);
      p('#f6f6e6',[[25,37],[46,9],[59,28],[50,24],[47,28],[43,21],[37,32],[34,30]]);
      p('#c5e3df',[[0,48],[21,56],[59,40],[100,45],[100,80],[0,80]]);
      p('#699aa8',[[0,65],[26,54],[58,49],[29,59],[27,63],[59,62],[63,66],[51,80],[37,80],[52,69],[13,69]]);
      tree(8,61,26,'#244c5a');tree(87,58,29,'#254e5a');tree(97,58,17,'#35636e');
      line('#9d4833',1.5,[[68,46],[68,60]]);p('#ed764c',[[68,45],[77,45],[75,49],[68,49]]);
    } else if (sport === 'mtb') {
      c.fillStyle='#c7d5a3';c.fillRect(0,0,100,80);circle(35,17,10,'#ffe29a');
      p('#809e78',[[0,40],[20,29],[38,38],[67,11],[100,36],[100,80],[0,80]]);
      p('#4f765a',[[0,30],[31,45],[62,32],[100,22],[100,80],[0,80]]);
      p('#789061',[[0,57],[44,37],[84,44],[100,36],[100,80],[0,80]]);
      p('#d3aa72',[[65,34],[70,35],[47,48],[48,51],[76,56],[69,63],[37,80],[14,80],[60,59],[36,55],[33,49]]);
      for(const [x,y,h] of [[4,60,37],[17,48,24],[29,39,17],[89,55,34],[99,64,49],[72,39,14]])tree(x,y,h,'#2e594b');
      line('#584735',2,[[50,62],[64,57],[65,58],[51,65]]);line('#725a3e',1.2,[[54,64],[54,67]]);
    } else {
      c.fillStyle='#e6ae94';c.fillRect(0,0,100,80);circle(72,17,10,'#ffdf92');
      p('#bd8d82',[[0,40],[0,26],[8,26],[8,19],[18,19],[18,37],[24,37],[24,22],[38,22],[38,33],[50,33],[50,21],[65,21],[65,40],[78,40],[78,25],[95,25],[95,37],[100,37],[100,80],[0,80]]);
      p('#8d797b',[[0,44],[0,30],[16,30],[16,45],[65,39],[86,30],[100,33],[100,80],[0,80]]);
      p('#e8ceb1',[[0,49],[86,38],[100,40],[100,80],[0,80]]);
      p('#92969a',[[0,76],[47,52],[69,51],[20,80],[0,80]]);p('#b0aaa4',[[23,80],[70,53],[83,57],[52,80]]);
      line('#a94f3a',2.2,[[37,61],[37,52],[72,44],[72,50]]);line('#ffd684',1.1,[[37,51],[72,43]]);
      line('#9d806d',1,[[70,76],[100,62]]);line('#9d806d',1,[[2,54],[9,57]]);
    }
    c.restore();
  }
  // A survey of the playable surface. The lateral scale is exaggerated to keep the bends legible.
  const plates=new Map();
  function survey(route,sport,night,w,h){
    const surface=document.createElement('canvas');surface.width=w;surface.height=h;
    const ctx=surface.getContext('2d'),steps=48,offsets=[-54,-36,-22,-13,-6,0,6,13,22,36,54];
    const sample=window.RidgeWorld?.sample || ((_,d,x=0)=>({x:x+10*Math.sin(d/73),y:-d*.12+Math.max(0,Math.abs(x)-8)*.23}));
    const origin=sample(sport,0),drop=Math.max(1,origin.y-sample(sport,route.length).y);
    const raw=(d,lateral)=>{
      const ground=sample(sport,d,lateral),u=d/route.length;
      return [u+(ground.x-origin.x)*.0054, .2*u+.68*(origin.y-ground.y)/drop - lateral*.0054];
    };
    const grid=Array.from({length:steps+1},(_,i)=>offsets.map(x=>raw(i*route.length/steps,x)));
    const pts=grid.flat(),minX=Math.min(...pts.map(p=>p[0])),maxX=Math.max(...pts.map(p=>p[0]));
    const minY=Math.min(...pts.map(p=>p[1])),maxY=Math.max(...pts.map(p=>p[1]));
    const project=p=>[(.035+.93*(p[0]-minX)/(maxX-minX))*w,(.06+.86*(p[1]-minY)/(maxY-minY))*h];
    const toMap=(d,x=0)=>project(raw(d,x));
    const colors=sport==='ski'?(night?[54,88,116]:[87,120,135]):sport==='mtb'?[78,107,81]:[125,105,109];
    const paint=(points,delta)=>{
      ctx.beginPath();ctx.moveTo(...points[0]);for(let k=1;k<points.length;k++)ctx.lineTo(...points[k]);ctx.closePath();
      ctx.fillStyle='rgb('+colors.map(c=>Math.min(255,Math.round(c*delta))).join(',')+')';ctx.fill();
    };
    for(let i=0;i<steps;i++)for(let j=0;j<offsets.length-1;j++){
      const [a,b,c,d]=[grid[i][j],grid[i+1][j],grid[i+1][j+1],grid[i][j+1]].map(project);
      const relief=.85+Math.abs(j-4.5)*.035+.07*Math.sin(i*.57+j*.8)+.04*Math.cos(i*1.4+j);
      paint([a,b,c],relief);paint([a,c,d],relief*.96);
    }
    ctx.lineWidth=.8;ctx.strokeStyle='#d1e4e337';
    for(let j=0;j<offsets.length;j+=2){
      ctx.beginPath();for(let i=0;i<=steps;i++){const v=project(grid[i][j]);if(!i)ctx.moveTo(...v);else ctx.lineTo(...v)}ctx.stroke();
    }
    ctx.beginPath();
    for(let i=0;i<=120;i++){const v=toMap(i*route.length/120);if(!i)ctx.moveTo(...v);else ctx.lineTo(...v)}
    ctx.lineJoin='round';ctx.lineCap='round';ctx.strokeStyle='#152c39';ctx.lineWidth=w*.019;ctx.stroke();
    ctx.strokeStyle=night?'#8bebe4':'#ffcf75';ctx.lineWidth=w*.010;ctx.stroke();
    for(const f of route.layout.filter(f=>f[0]===route.feature)){
      const [x,y]=toMap(f[1],f[2]);ctx.fillStyle='#ffecb3';ctx.beginPath();ctx.arc(x,y,w*.0055,0,2*Math.PI);ctx.fill();
    }
    for(const [d,word] of [[0,'起'],[route.length,'终']]){
      const [x,y]=toMap(d);ctx.beginPath();ctx.arc(x,y,w*.014,0,2*Math.PI);ctx.fillStyle='#f5f2dc';ctx.fill();
      const size=Math.round(h*.124);ctx.font='700 '+size+'px "PingFang SC",sans-serif';
      ctx.fillStyle='#f8f7eb';ctx.textAlign='center';ctx.textBaseline=d?'bottom':'top';ctx.fillText(word,x,y+(d?-1:1)*w*.02);
    }
    return {surface,toMap};
  }
  function map(canvas,route,sport,distance=null,x=0,night=false){
    const w=canvas.width,h=canvas.height,key=[sport,night,w,h].join('/');
    if(!plates.has(key))plates.set(key,survey(route,sport,night,w,h));
    const {surface,toMap}=plates.get(key),ctx=canvas.getContext('2d');
    ctx.clearRect(0,0,w,h);ctx.drawImage(surface,0,0);
    if(distance==null)return;
    const pos=toMap(distance,x);
    ctx.beginPath();ctx.arc(...pos,w*.025,0,Math.PI*2);ctx.fillStyle='#fdad47';ctx.fill();
    ctx.lineWidth=w*.007;ctx.strokeStyle='white';ctx.stroke();
  }
  window.RidgeArt={thumbnail,map};
})();
