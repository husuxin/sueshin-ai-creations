// This module is also embedded, unchanged, in the offline browser edition.
const WalkCard = (()=>{
const CARD = { w: 1140, h: 1000, img: { x: 44, y: 97, w: 1052, h: 584 } };
const DEFAULTS = [{u:.69,v:.2},{u:.13,v:.57},{u:.81,v:.7}];
function initialPoints(){return DEFAULTS.map(p=>({u:p.u,v:p.v}));}
function limit(x){return Math.max(0,Math.min(1,x));}
function toHex(rgb){return '#'+Array.from(rgb).slice(0,3).map(n=>Math.max(0,Math.min(255,n|0)).toString(16).padStart(2,'0')).join('').toUpperCase();}
function location(x,y,a=CARD.img){
  if(x<a.x||y<a.y||x>=a.x+a.w||y>=a.y+a.h)return null;
  return {u:limit((x-a.x)/a.w),v:limit((y-a.y)/a.h)};
}
function displayRect(w,h){
  const f=CARD.img, scale=Math.min(f.w/w, f.h/h);
  const dw=Math.max(1,Math.round(w*scale)), dh=Math.max(1,Math.round(h*scale));
  return {x:f.x+Math.floor((f.w-dw)/2),y:f.y+Math.floor((f.h-dh)/2),w:dw,h:dh};
}
function abbreviatedName(v){return Array.from(String(v||'').trim()).slice(0,22).join('')||'一张散步色票';}
function dateString(date=new Date()){
  return date.getFullYear()+'.'+String(date.getMonth()+1).padStart(2,'0')+'.'+String(date.getDate()).padStart(2,'0');
}
function write(ctx,txt,x,y,font,color,align='left'){
  ctx.font=font;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillStyle=color;ctx.fillText(txt,x,y);
}
function renderCard(node,img,points,title,date){
  const g=node.getContext('2d'),frame=CARD.img;
  const a=displayRect(img.naturalWidth||img.width,img.naturalHeight||img.height);
  g.fillStyle='#f9f6ee';g.fillRect(0,0,CARD.w,CARD.h);
  g.fillStyle='#e4e3d7';g.fillRect(frame.x,frame.y,frame.w,frame.h);
  g.drawImage(img,a.x,a.y,a.w,a.h);
  const coords=points.map(p=>({x:Math.min(a.x+a.w-1,Math.floor(a.x+a.w*limit(p.u))),y:Math.min(a.y+a.h-1,Math.floor(a.y+a.h*limit(p.v)))}));
  // Sample all swatches before drawing any marks, including when two points coincide.
  const colors=coords.map(p=>toHex(g.getImageData(p.x,p.y,1,1).data));
  const ink='#233029',red='#aa4a33';
  write(g,'散 步 采 色 局',44,65,'bold 28px sans-serif',ink);
  write(g,'CHROMA WALK   /   FIELD POSTCARD',1096,61,'20px monospace',ink,'right');
  coords.forEach((p,i)=>{
    g.beginPath();g.arc(p.x,p.y,13,0,2*Math.PI);g.strokeStyle='#191f23';g.lineWidth=6;g.stroke();
    g.strokeStyle='#fff9e6';g.lineWidth=3;g.stroke();
    const nextX=p.x+42<a.x+a.w?p.x+20:p.x-42;
    const nextY=Math.min(a.y+a.h-7,Math.max(a.y+25,p.y+8));
    g.fillStyle='#233029';g.fillRect(nextX-3,nextY-21,27,23);write(g,'0'+(i+1),nextX+10,nextY-3,'bold 15px monospace','#fff9e6','center');
  });
  const sw=(frame.w-16)/3;
  colors.forEach((col,i)=>{
    const x=frame.x+i*(sw+8);g.fillStyle=col;g.fillRect(x,697,sw,104);
    write(g,'0'+(i+1),x,835,'20px monospace',red);
    write(g,col,x+45,835,'21px monospace',ink);
  });
  g.fillStyle=ink;g.fillRect(44,866,frame.w,1.5);
  const text=abbreviatedName(title);let size=51;g.textAlign='left';
  do{g.font='bold '+size+'px sans-serif';if(g.measureText(text).width<830||size<=22)break;size-=1;}while(true);
  write(g,text,44,946,g.font,ink);
  write(g,date,1096,941,'21px monospace',red,'right');
  return colors;
}
return {CARD,initialPoints,toHex,location,displayRect,abbreviatedName,dateString,renderCard,limit};
})();
if(typeof module!=='undefined' && module.exports)module.exports=WalkCard;
