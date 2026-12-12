import {STATIONS} from './voyage-data.js';

// Use the same half-metre height samples as the terrain shader. The chart is
// built on demand while the world is paused, including new inlets dug by magic.
function chart(world,walker,pins) {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=720;
  canvas.setAttribute('aria-label','雾湾地形图，白色箭头标出当前位置和朝向');
  const c=canvas.getContext('2d');
  const x=v=>360+(v-world.home[0])*3.95,z=v=>360+(v-world.home[1])*3.95;
  c.fillStyle='#0c232f';c.fillRect(0,0,720,720);
  c.save();c.beginPath();c.arc(360,360,332,0,Math.PI*2);c.clip();
  const terrain=document.createElement('canvas');
  terrain.width=terrain.height=336;
  const ctx=terrain.getContext('2d'),pixels=ctx.createImageData(336,336);
  for(let j=0;j<336;j++)for(let i=0;i<336;i++){
    const k=4*(j*336+i);
    const h=world.chartHeight(i/2-84,j/2-88)-world.water;
    const contour=Math.floor(h*1.65);
    const grain=4*Math.sin(i*17.3+j*12.31);
    const shade=grain+Math.min(41,contour*3)+(h*1.65-contour<.072?10:0);
    const color=h<0?[14,59,80]:h<.12?[164,161,117]:[54,95,87];
    for(let n=0;n<3;n++)pixels.data[k+n]=color[n]+shade;
    pixels.data[k+3]=255;
  }
  ctx.putImageData(pixels,0,0);c.drawImage(terrain,28,28,664,664);
  c.fillStyle='#142f32aa';
  for(const t of world.trees){
    if(!t||t.down)continue;
    c.beginPath();c.arc(x(t.x),z(t.z),5.1,0,Math.PI*2);c.fill();
  }
  c.strokeStyle='#f7e4b015';c.lineWidth=1;
  for(let i=0;i<=720;i+=60){
    c.beginPath();c.moveTo(i,0);c.lineTo(i,720);c.moveTo(0,i);c.lineTo(720,i);c.stroke();
  }
  c.setLineDash([5,5]);c.strokeStyle='#f3deb788';c.lineWidth=2;c.beginPath();
  for(const [px,pz] of world.way)c.lineTo(x(px),z(pz));
  c.stroke();
  const to=pins.find(s=>s.active);
  if(to){
    c.strokeStyle='#ffdc85';c.beginPath();c.moveTo(x(walker.feet.x),z(walker.feet.z));c.lineTo(x(to.x),z(to.z));c.stroke();
  }
  c.restore();
  c.translate(360,360);
  c.strokeStyle='#c5aa73';c.lineWidth=1.5;
  for(const r of [333,343]){c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();}
  for(let n=0;n<120;n++){
    c.rotate(Math.PI/60);c.beginPath();c.moveTo(0,333);c.lineTo(0,n%5?337:342);c.stroke();
  }
  c.translate(-360,-360);
  c.font='bold 24px Georgia';c.fillStyle='#ffdd95';c.textAlign='center';c.fillText('N',360,60);
  for(const [i,p] of pins.entries()){
    c.save();c.translate(x(p.x),z(p.z));
    c.fillStyle=p.active?'#ffd590':p.lit?'#9ee4cd':'#14303b';
    c.strokeStyle='#f6dba4';c.lineWidth=2;c.beginPath();c.arc(0,0,p.active?16:13,0,Math.PI*2);c.fill();c.stroke();
    c.fillStyle=p.lit||p.active?'#122d38':'#ffedbe';c.font='bold 19px Georgia';c.fillText(i+1,0,6);c.restore();
  }
  c.save();c.translate(x(walker.feet.x),z(walker.feet.z));c.rotate(Math.PI-walker.yaw);
  c.fillStyle='#fffdf0';c.strokeStyle='#132737';c.lineWidth=3;
  c.beginPath();c.moveTo(0,-17);c.lineTo(10,12);c.lineTo(0,7);c.lineTo(-10,12);c.closePath();c.fill();c.stroke();c.restore();
  return canvas;
}
export function showSeaChart(container,{world,walker,stars,outer,stage,close}){
  const points=stars?stars.sites.map(s=>({...s,active:stars.selected===s})):
    outer?outer.chartPins():STATIONS.map((s,i)=>({...s,active:i===Math.min(2,stage)&&stage<4,lit:i<stage}));
  const grid=document.createElement('div');grid.className='chart-grid';
  const index=document.createElement('div');index.className='chart-index';
  const note=document.createElement('p');
  note.textContent=stars?'选择星位引路，沿金色虚线前往。':'白箭头是你的位置和朝向，金色虚线指向当前目标。';
  index.append(note);
  points.forEach((site,i)=>{
    const b=document.createElement(stars&&!site.lit?'button':'div');
    const d=Math.round(Math.hypot(site.x-walker.feet.x,site.z-walker.feet.z));
    const state=site.lit?'已点亮':site.active?'追踪中':stars?'引路':'';
    b.className='chart-key';
    b.classList.toggle('active',site.active);
    const name=document.createElement('strong');name.textContent=(i+1)+'　'+site.name;
    const caption=document.createElement('small');caption.textContent=state+'　'+d+' 步';
    b.append(name,caption);index.append(b);
    if(stars&&!site.lit)b.onclick=()=>{stars.track(stars.sites[i]);close();};
  });
  const back=document.createElement('button');back.className='primary';back.textContent='收起航图';back.onclick=close;
  index.append(back);
  grid.append(chart(world,walker,points),index);container.append(grid);
}
