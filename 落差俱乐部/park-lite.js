/* Canvas navigation view. Targets and the athlete use the same live race state as the 3D view. */
(() => {
  'use strict';
  const bound=(x,a,b)=>Math.max(a,Math.min(b,x));
  const maps=new Map(),icons=new Map();
  const skins={sky:['#9dc0c7','#dae2ce','#ae8068'],alpine:['#a1c7cd','#e4ede4','#78979a'],valley:['#c9ccaa','#e9dcb5','#ad9065'],coast:['#a4d3cd','#d6e4d5','#6b9e94']};
  function head(ctx,id,x,y,r,angle=0){
    if(!icons.has(id)){const c=document.createElement('canvas');c.width=c.height=96;ParkMap.icon(c,id,'#fff9df');icons.set(id,c)}
    ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.fillStyle='#173c44';ctx.strokeStyle='#f3d68d';ctx.lineWidth=2;
    ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.drawImage(icons.get(id),-r,-r,2*r,2*r);ctx.restore();
  }
  function line(ctx,points,color,width=2){
    if(!points.length)return;
    ctx.beginPath();ctx.moveTo(...points[0]);for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineJoin='round';ctx.stroke();
  }
  function ring(ctx,x,y,r,col){
    ctx.strokeStyle=col;ctx.lineWidth=Math.max(2,r*.09);ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.stroke();
  }
  function makeRoute(r,w,h){
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const c=canvas.getContext('2d');
    c.fillStyle='#173940';c.fillRect(0,0,w,h);const xScale=Math.max(2,...r.layout.map(f=>Math.abs(f[2]||0)));
    const track=[[0,0],...r.layout.map(f=>[f[1],f[2]]),[r.length,0]];
    function project(d,x){return [(.075+.85*d/r.length)*w,(.54-.37*(x||0)/xScale)*h]}
    for(let j=0;j<11;j++){
      c.beginPath();for(let i=0;i<=40;i++){const x=i*w/40,y=(j/10+.04*Math.sin(i/5+j*.19)+.05*Math.cos(i/8+j*.55))*h;if(i)c.lineTo(x,y);else c.moveTo(x,y)}c.strokeStyle='#abc1a82b';c.lineWidth=1;c.stroke();
    }
    const pts=track.map(f=>project(...f));line(c,pts,'#0c252a',w*.034);line(c,pts,'#edc47a',w*.013);
    for(const [x,y] of pts){c.fillStyle='#f8e2aa';c.beginPath();c.arc(x,y,Math.max(1.5,w*.008),0,Math.PI*2);c.fill()}
    return {canvas,project};
  }
  function routeMap(canvas,s,r){
    if(window.ParkProfiles?.draw(canvas,s,r))return;
    const key=s.sport+'/'+canvas.width+'/'+canvas.height;
    if(!maps.has(key))maps.set(key,makeRoute(r,canvas.width,canvas.height));
    const layer=maps.get(key),c=canvas.getContext('2d');c.drawImage(layer.canvas,0,0);
    if(s.mode==='preview')return;
    const [x,y]=layer.project(s.distance,s.x);c.fillStyle='#fb8157';c.beginPath();c.arc(x,bound(y,4,canvas.height-4),canvas.width*.016,0,Math.PI*2);c.fill();
  }
  function render(c,w,h,s){
    const r=FallLine.routes[s.sport],id=s.sport,region=ParkMap.regionFor(id),pal=skins[region],t=s.time;
    const sea=id==='dive'||id==='surf',night=s.light==='night',sunset=s.light==='sunset',dusk=s.light==='bluehour',storm=s.weather==='snowfall';
    const sky=c.createLinearGradient(0,0,0,h);
    sky.addColorStop(0,night?'#0c243b':dusk?'#58608b':sunset?'#8e8b9b':id==='dive'?'#70babb':pal[0]);
    sky.addColorStop(.38,night?'#506071':sunset?'#ecc29a':storm?'#bfd1d4':pal[1]);
    sky.addColorStop(1,night?'#122f3b':id==='dive'?'#185567':sea?'#397983':pal[2]);
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    const tilt=h*(s.lookPitch||0)*.18,pan=w*Math.sin(s.lookYaw||0)*-.28;
    c.save();c.translate(pan,tilt);
    const center=w*(s.mode==='preview'&&!s.inspectView?.68:s.cameraMode==='side'?.43:.5),wide=s.cameraMode==='wide',unit=Math.min(w*.026,h*.035)*(wide?.78:1);
    const yr=h*.71,zoom=wide?.75:1,progress=s.distance;
    for(let j=0;j<14;j++){
      const points=[];
      for(let i=-8;i<37;i++){const x=w*i/26;const y=h*(.21+j*.068)+Math.sin(i*.3+j*.32+progress*.009)*h*.048+Math.cos(i*.57-j*.17+progress*.003)*h*.029;points.push([x,y]);}
      line(c,points,sea?'rgba(211,243,232,.28)':'rgba(57,91,83,.21)',j%3===0?2:1);
    }
    const f=s.features[s.next];
    let hx=center,hy=yr;
    if(id==='skydive'){
      const a=s.airGame,k=Math.max(.8,unit*.65)*(1.4-a.alt/400),tx=center-s.x*k,ty=h*.53-a.z*k;
      for(let j=3;j>0;j--)ring(c,tx,ty,k*j*5,j%2?'#dd925e':'#fff1c6');
      hx=center;hy=h*.53;line(c,[[hx,hy],[tx,ty]],'#fff8d28c',1);
    }else if(id==='bungee'){
      const a=s.airGame,u=unit*1.8;
      hx=center+s.x*u;hy=h*.21+a.drop/85*h*.67;
      line(c,[[-w*.3,h*.19],[w*1.5,h*.19]],'#475953',8);
      line(c,[[center,h*.19],[hx,hy]],'#e7cea6',3);ring(c,center+[0,-1.7,2.2][a.round]*u,h*.21+[55,64,70][a.round]/85*h*.67,unit*.9,'#f1b451');
    }else if(id==='climb'){
      for(const point of s.features){const y=yr-(point.d-progress)*unit*2.9;if(y<0||y>h)continue;const x=center+.95*unit*(point.x-s.x)*2.5;
        c.fillStyle=point.done?'#7e866c':point===f?'#ffca64':'#b45f49';c.beginPath();c.ellipse(x,y,unit*.61,unit*.32,-.35,0,7);c.fill();
        if(point===f)ring(c,x,y,unit*.91,'#fff2ba');}
    }else{
      const reach=id==='dive'?43:id==='wingsuit'?180:110;
      const history=[[0,0],...r.layout.map(p=>[p[1],p[2]]),[r.length,0]];
      const project=(d,x)=>{
        const f=bound((d-progress)/reach,-.24,1.23),scale=(1-.78*Math.max(0,f))*zoom;
        return [center+(x-s.x)*unit*scale,yr-f*h*.54];
      };
      const corridor=history.filter(f=>f[0]>=progress-reach&&f[0]<progress+reach*1.5).map(f=>project(...f));
      if(corridor.length>1){line(c,corridor,'#42686955',unit*2.3);line(c,corridor,'#fff3c47b',2)}
      for(const p of s.features){const ahead=p.d-progress;if(ahead< -4||ahead>reach*1.12)continue;let [x,y]=project(p.d,p.x);
        const scale=Math.max(.18,1-ahead/reach*.73),radius=unit*scale*(id==='wingsuit'?1.8:1.2);
        const color=p===f?'#ffcb67':'#e6edce';if(id==='horse'||id==='offroad'||id==='snowmobile'){
          line(c,[[x-radius,y+radius*.45],[x-radius,y-radius*.55],[x+radius,y-radius*.55],[x+radius,y+radius*.45]],color,Math.max(2,scale*4));
        }else{ring(c,x,y,radius,color);if(id==='dive'&&p===f){c.fillStyle='#173e47';c.font='bold 13px sans-serif';c.fillText(p.depth+' m',x+radius+3,y+3)}}
      }
      if(id==='wingsuit')hy-=bound(s.airGame.offset,-12,12)*unit*.5;
      if(id==='dive')hy+=(s.coast.depth-6)*unit*.48;
      if(id==='horse'||id==='snowmobile')hy-=s.air*unit;
    }
    if(s.cameraMode==='helmet'&&s.mode!=='preview'){ring(c,hx,hy,unit*.66,'#fff7d5');line(c,[[hx-unit*1.15,hy],[hx-unit*.46,hy]],'#fff7d5',2);line(c,[[hx+unit*.46,hy],[hx+unit*1.15,hy]],'#fff7d5',2);}
    else head(c,id,hx,hy,Math.max(12,unit*(wide?1.1:1.5)),(s.lean||0)*.32);
    c.restore();
    if(storm||id==='dive'){const count=storm?67:19;c.strokeStyle='#d9eee888';c.lineWidth=1;
      c.beginPath();for(let i=0;i<count;i++){const x=((i*.618*w+t*12)%(w+12))-6,y=((i*.397*h+t*(id==='dive'?-13:113))%h+h)%h;c.moveTo(x,y);c.lineTo(x+(id==='dive'?2:-2),y+4)}c.stroke()}
    if(s.weather==='inversion'){c.fillStyle='#b8c9be44';c.fillRect(0,0,w,h*.63)}
  }
  window.ParkLite={render,routeMap};
})();
