/* Insets use the competition coordinates. The coral dot always marks the athlete. */
(() => {
  'use strict';
  const tau=2*Math.PI;
  const C={background:'#15383f',grid:'#45666a',ink:'#f4f0db',soft:'#bed3cb',route:'#afc4b5',
    target:'#f7d178',live:'#ff8761',passed:'#81d1ba'};
  const tracks=new WeakMap(), previousLabels=new WeakMap();
  const descriptions={
    skydive:'落靶俯视图。前方朝上，右方朝右。同心圆为落靶，橙点为当前位置，小箭头显示当前水平漂移。',
    bungee:'桥下正视图。左右为横向位置，从桥面向下为深度。方形标记为三跳目标，亮色标记为本跳目标。橙点连接弹绳，显示下落和反弹。',
    climb:'岩壁正视图。向上为攀登高度，左右为横移位置，连线穿过各抓点。亮色环为下一抓点，橙点为当前位置。',
    dive:'潜水深度剖面。横向从左至右为航程，从水面向下为深度。环为声标，亮环为下一声标，橙点为当前深度与进度。'
  };
  const finite=(n,v=0)=>Number.isFinite(n)?n:v;
  function line(c,points,color,width=1){
    if(points.length<2)return;
    c.beginPath();c.moveTo(...points[0]);for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function circle(c,x,y,r,fill,stroke,width=1){
    c.beginPath();c.arc(x,y,r,0,tau);
    if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function player(c,x,y,r){circle(c,x,y,r+1.05,C.background);circle(c,x,y,r,C.live,'#ffdfbd',.7)}
  function label(c,str,x,y,size,color,weight=600){
    c.font=weight+' '+size+'px system-ui,"PingFang SC","Microsoft YaHei",sans-serif';
    c.fillStyle=color;c.textBaseline='middle';c.fillText(str,x,y);
  }
  function legend(c,v,title,number,axis){
    const {h,small}=v,fs=small?7.6:9.2,offset=small?2:3;
    label(c,title,offset,h*.22,fs,C.ink,700);
    circle(c,offset+2.25,h*.52,1.9,C.live);
    label(c,number,offset+6.2,h*.525,fs,C.ink);
    label(c,axis,offset,h*.82,fs-.4,C.soft);
  }
  function drift(c,x,y,dx,dy){
    const length=Math.hypot(dx,dy);if(length<1.85)return;
    const max=15,scale=Math.min(1,max/length),ex=x+dx*scale,ey=y+dy*scale;
    const nx=dx/length,ny=dy/length;
    line(c,[[x,y],[ex,ey]],C.live,1.25);
    line(c,[[ex-nx*2.7-ny*1.55,ey-ny*2.7+nx*1.55],[ex,ey],
      [ex-nx*2.7+ny*1.55,ey-ny*2.7-nx*1.55]],C.live,1.05);
  }
  function sky(c,v,s){
    const a=s.airGame,px=finite(s.x),pz=finite(a.z);
    const extent=Math.max(23,Math.abs(pz)*1.19,Math.abs(px)*1.19);
    const {x,y,w,h,r}=v.plot,cx=x+w/2,cy=y+h/2,unit=Math.min(w,h)/(2*extent);
    legend(c,v,'落靶俯视','偏'+Math.round(Math.hypot(px,pz))+'m','前↑ 右→');
    line(c,[[x,cy],[x+w,cy]],C.grid,.6);line(c,[[cx,y],[cx,y+h]],C.grid,.6);
    [18,10,4].forEach((m,i)=>circle(c,cx,cy,m*unit,i===2?'#957e46':null,i===1?C.target:C.route,.82));
    const ux=cx+px*unit,uy=cy+pz*unit;
    drift(c,ux,uy,finite(a.vx)*unit*1.65,finite(a.vz)*unit*1.65);player(c,ux,uy,r);
  }
  function bungee(c,v,s,route){
    const a=s.airGame,targets=route.targets;if(!targets?.length)return false;
    const n=Math.min(targets.length-1,Math.max(0,a.round)),depth=finite(a.drop),upward=a.phase==='rebound'||a.phase==='winch';
    const {x,y,w,h,r}=v.plot,bridge=y+2,col=xx=>x+w*(.5+xx/12);
    const maxDepth=Math.max(81,depth+4),row=d=>bridge+(h-3)*d/maxDepth;
    legend(c,v,'桥下正视',a.phase==='platform'||a.phase==='complete'?'桥面':Math.round(depth)+'m '+(upward?'↑':'↓'),(n+1)+'跳 '+targets[n].depth+'m');
    line(c,[[x,bridge],[x+w,bridge]],C.ink,1.15);
    for(const q of [.04,.13,.86,.95])line(c,[[x+w*q,bridge],[x+w*q,bridge+3.5]],C.route,.8);
    const target=targets[n];
    c.setLineDash([1.5,2.2]);line(c,[[x,row(target.depth)],[x+w,row(target.depth)]],C.grid,.8);c.setLineDash([]);
    for(let i=0;i<targets.length;i++){
      const t=targets[i],xx=col(t.x),yy=row(t.depth),k=i===n?r+1:r*.67;
      c.beginPath();c.moveTo(xx,yy-k);c.lineTo(xx+k,yy);c.lineTo(xx,yy+k);c.lineTo(xx-k,yy);c.closePath();
      c.fillStyle=i===n?C.target:C.grid;c.fill();c.strokeStyle=i===n?C.target:C.route;c.lineWidth=.7;c.stroke();
    }
    const xx=col(finite(s.x)),yy=row(depth),anchor=col(0);
    // A relaxed rope bows; the same endpoints pull into a line once the athlete extends it.
    const slack=Math.max(0,finite(a.rest)-depth);
    c.beginPath();c.moveTo(anchor,bridge);
    c.quadraticCurveTo((anchor+xx)*.5+Math.min(w*.14,slack*.17),bridge+(yy-bridge)*.60,xx,yy);
    c.lineWidth=1.1;c.strokeStyle=upward?'#a3dcc7':'#ebd89f';c.stroke();
    if(Math.abs(a.velocity)>1.2)drift(c,xx,yy,0,Math.sign(a.velocity)*Math.min(13,Math.abs(a.velocity)*.35));
    player(c,xx,yy,r);return true;
  }
  function climb(c,v,s,route){
    const {x,y,w,h,r}=v.plot,col=xx=>x+w*(.50+xx/7.4);
    const row=d=>y+h-h*d/route.length,features=s.features||[],now=finite(s.distance);
    legend(c,v,'岩壁正视',now.toFixed(1)+'m','高度 ↑');
    for(const d of [0,route.length/2,route.length])line(c,[[x,row(d)],[x+w,row(d)]],C.grid,.65);
    const path=[[col(0),row(0)],...features.map(f=>[col(f.x),row(f.d)])];
    line(c,path,C.route,.9);line(c,path.slice(0,s.next+1),C.passed,1.35);
    for(let i=0;i<features.length;i++){
      const f=features[i],cx=col(f.x),cy=row(f.d);
      if(i===s.next)circle(c,cx,cy,r+1.25,C.background,C.target,1.3);
      else circle(c,cx,cy,r*.53,i<s.next?C.passed:C.route);
    }
    player(c,col(finite(s.x)),row(now),r);
  }
  function addDivePosition(s){
    let points=tracks.get(s);const distance=finite(s.distance),depth=finite(s.coast.depth);
    if(!points||distance<points[points.length-1][0]-.2){points=[[distance,depth]];tracks.set(s,points)}
    const last=points[points.length-1];
    if(Math.abs(last[0]-distance)>1.1||Math.abs(last[1]-depth)>.40)points.push([distance,depth]);
    return points;
  }
  function dive(c,v,s,route){
    const {x,y,w,h,r}=v.plot,features=s.features||[];
    const depth=finite(s.coast.depth),col=d=>x+w*d/route.length,row=d=>y+h*d/12;
    legend(c,v,'航程剖面',depth.toFixed(1)+'m','深↓ 距→');
    line(c,[[x,y],[x+w,y]],'#99ccbc',1.15);line(c,[[x,row(6)],[x+w,row(6)]],C.grid,.65);
    const positions=features.filter(f=>Number.isFinite(f.depth)).map(f=>[col(f.d),row(f.depth)]);
    c.setLineDash([2,2]);line(c,positions,C.route,.8);c.setLineDash([]);
    const track=addDivePosition(s).map(([d,z])=>[col(d),row(z)]);track.push([col(s.distance),row(depth)]);
    line(c,track,C.passed,1.15);
    features.forEach((f,i)=>{
      if(!Number.isFinite(f.depth))return;
      const xx=col(f.d),yy=row(f.depth),next=i===s.next;
      circle(c,xx,yy,next?r+1.2:r*.76,C.background,next?C.target:f.outcome==='hit'?C.passed:f.outcome==='miss'?C.grid:C.route,next?1.3:.85);
    });
    player(c,col(finite(s.distance)),row(depth),r);
  }
  const drawers={skydive:sky,bungee,climb,dive};
  function draw(canvas,s,route){
    const render=drawers[s?.sport];
    if(!render||!route||(!s.airGame&&!s.coast)||(s.sport==='bungee'&&!route.targets?.length)){
      if(previousLabels.has(canvas)){
        const original=previousLabels.get(canvas);
        if(original===null)canvas.removeAttribute('aria-label');else canvas.setAttribute('aria-label',original);
        previousLabels.delete(canvas);delete canvas.dataset.profile;
      }
      return false;
    }
    const w=canvas.clientWidth||canvas.width/2,h=canvas.clientHeight||canvas.height/2,c=canvas.getContext('2d');
    if(!c||!w||!h)return false;
    const small=w<113,x=small?Math.min(37,w*.43):Math.min(53,w*.37),inset=small?3.4:5;
    const plot={x:x+inset,y:inset,w:w-x-2*inset,h:h-2*inset,r:small?1.75:2.3};
    c.save();c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    c.fillStyle=C.background;c.fillRect(0,0,w,h);c.lineJoin='round';c.lineCap='round';
    line(c,[[x-1.2,2],[x-1.2,h-2]],C.grid,.65);
    render(c,{w,h,small,plot},s,route);c.restore();
    if(canvas.dataset.profile!==s.sport){
      if(!previousLabels.has(canvas))previousLabels.set(canvas,canvas.getAttribute('aria-label'));
      canvas.dataset.profile=s.sport;canvas.setAttribute('aria-label',descriptions[s.sport]);
    }
    return true;
  }
  window.ParkProfiles={draw};
})();
