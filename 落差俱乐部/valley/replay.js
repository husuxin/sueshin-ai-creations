// A bounded in-memory film of actual animated joints. No simulation is run
// when seeking, so replay cannot earn points or advance a challenge clock.
(() => {
  'use strict';
  const capacity=361,interval=1/30;
  const names={ski:'双板',snowboard:'单板',bike:'山地车',skate:'滑板',horse:'骑马',surf:'冲浪',climb:'攀岩',wingsuit:'翼装'};
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  function recorder(T,models){
    const joints={};
    for(const [gear,rig] of Object.entries(models)){
      const nodes=[];
      rig.root.traverse(node=>{if(node===rig.root||node.isBone)nodes.push(node)});
      joints[gear]=nodes;
    }
    const stride=Math.max(...Object.values(joints).map(nodes=>nodes.length))*10;
    const frames=Array.from({length:capacity},()=>({values:new Float32Array(stride),position:new T.Vector3(),velocity:new T.Vector3()}));
    const out={position:new T.Vector3(),velocity:new T.Vector3()};
    const rotation=new T.Quaternion(),temp=new T.Vector3();
    let next=0,count=0,time=0,due=0,highlight=-Infinity;
    function frame(index){return frames[(next-count+index+capacity)%capacity]}
    function clear(){next=count=time=due=0;highlight=-Infinity}
    function record(s,dt){
      time+=dt;
      if(count&&time<due&&frame(count-1).gear===s.gear)return;
      const sample=frames[next];
      sample.gear=s.gear;sample.time=time;sample.surfTime=s.surfTime;
      sample.position.copy(s.position);sample.velocity.copy(s.velocity);sample.speed=s.speed;
      sample.heading=s.heading;sample.grounded=s.grounded;sample.airFlip=s.airFlip;
      sample.trickId=s.trickPose>.1?s.trickId:0;sample.grinding=s.grinding;sample.proximity=s.proximity;
      if(sample.trickId||Math.abs(sample.airFlip)>.3||s.grinding||s.proximity)highlight=time;
      let offset=0;
      for(const node of joints[s.gear]){
        node.position.toArray(sample.values,offset);
        node.quaternion.toArray(sample.values,offset+3);
        node.scale.toArray(sample.values,offset+7);offset+=10;
      }
      next=(next+1)%capacity;count=Math.min(count+1,capacity);
      due=(Math.floor((time+1e-6)/interval)+1)*interval-1e-6;
      while(count>1&&time-frame(0).time>12.00001)count--;
    }
    function read(t){
      if(!count)return null;
      const at=frame(0).time+clamp(t,0,frame(count-1).time-frame(0).time);
      let lo=0,hi=count-1;
      while(hi-lo>1){
        const mid=(lo+hi)>>1;
        if(frame(mid).time<=at)lo=mid;else hi=mid;
      }
      const a=frame(lo),b=frame(hi);
      const mix=clamp((at-a.time)/Math.max(.00001,b.time-a.time),0,1);
      const sample=mix<1-1e-7?a:b;
      const first=sample.values,last=b.values;
      const u=a.gear===b.gear?mix:0;
      const nodes=joints[sample.gear];
      let offset=0;
      for(const node of nodes){
        node.position.fromArray(first,offset).lerp(temp.fromArray(last,offset),u);
        node.quaternion.fromArray(first,offset+3).slerp(rotation.fromArray(last,offset+3),u);
        node.scale.fromArray(first,offset+7).lerp(temp.fromArray(last,offset+7),u);offset+=10;
      }
      out.position.lerpVectors(a.position,b.position,mix);out.velocity.lerpVectors(a.velocity,b.velocity,mix);
      out.speed=a.speed+(b.speed-a.speed)*mix;
      for(const field of ['gear','surfTime','heading','grounded','airFlip','trickId','grinding','proximity'])out[field]=sample[field];
      return out;
    }
    return {clear,record,read,get duration(){return count?frame(count-1).time-frame(0).time:0},
      get highlight(){return count?highlight-frame(0).time:-Infinity}};
  }
  function create(canvas,view,actions){
    const byId=id=>document.getElementById(id);
    const panel=byId('replay-panel'),scrub=byId('replay-time'),toggle=byId('replay-play'),label=byId('replay-label');
    const rate=byId('replay-rate'),time=byId('replay-elapsed'),film=view.film;
    let cursor=0,playing=false,lens=null,angle=0,radius=4.4,elevation=.23,sample;
    function play(value){
      playing=value;
      if(playing&&cursor>=film.duration)cursor=0;
      toggle.textContent=playing?'暂停':'播放';
    }
    function draw(dt){
      if(!lens)return;
      if(playing){
        cursor=Math.min(film.duration,cursor+dt*Number(rate.value));
        if(cursor>=film.duration)play(false);
      }
      sample=film.read(cursor);
      const p=sample.position,height=sample.gear==='wingsuit'?0:sample.gear==='horse'?1.35:.85;
      if(sample.gear==='climb')angle=Math.PI+clamp(Math.atan2(Math.sin(angle-Math.PI),Math.cos(angle-Math.PI)),-1.32,1.32);
      const d=radius*Math.cos(elevation);
      lens.position.set(p.x+d*Math.sin(angle),p.y+height+radius*Math.sin(elevation),p.z+d*Math.cos(angle));
      lens.position.y=Math.max(lens.position.y,view.photoFloor(lens.position.x,lens.position.z)+.22);
      lens.aspect=canvas.clientWidth/canvas.clientHeight;lens.updateProjectionMatrix();
      lens.lookAt(p.x,p.y+height,p.z);
      view.drawReplay(sample,lens);
      const move=ValleyTricks.names[sample.trickId]||(sample.grinding?'磨杆':sample.proximity?'贴地掠飞':'');
      const text=names[sample.gear]+(move?' · '+move:'')+'　'+Math.round(sample.speed*3.6)+' km/h';
      if(label.textContent!==text)label.textContent=text;
      scrub.value=cursor;time.textContent=cursor.toFixed(1)+' / '+film.duration.toFixed(1)+' s';
    }
    function open(){
      if(film.duration<.15)return false;
      actions.suspend();
      lens=view.photoLens();lens.fov=46;
      // Allow for the full ski length when vertical FOV leaves a narrow phone crop.
      radius=Math.max(4.4,3.2*canvas.clientHeight/canvas.clientWidth);elevation=.23;
      cursor=Math.max(0,film.highlight>0?film.highlight-1.45:film.duration-4);
      sample=film.read(cursor);angle=sample.gear==='climb'?Math.PI+.45:(sample.gear==='ski'?-1.78:1.28)-Math.atan2(sample.velocity.x,-sample.velocity.z);
      scrub.max=film.duration;panel.hidden=false;play(true);draw(0);canvas.focus({preventScroll:true});return true;
    }
    function close(){
      lens=null;clearOrbit();panel.hidden=true;view.endReplay();actions.resume();
    }
    function photo(){play(false);clearOrbit();panel.hidden=true;actions.photo(sample,lens)}
    function key(e){
      if(!lens)return false;
      if(e.target.matches('select,input')&&!['KeyQ','Escape','KeyP'].includes(e.code))return true;
      if(e.code==='Space'&&e.target.matches('button'))return true;
      if(['Escape','KeyQ','KeyP','Space','ArrowLeft','ArrowRight'].includes(e.code)){
        e.preventDefault();
        if(e.code.startsWith('Arrow')){
          play(false);cursor=clamp(cursor+(e.code==='ArrowRight'?interval:-interval),0,film.duration);
        }else if(!e.repeat){
          if(e.code==='Space')play(!playing);
          else if(e.code==='KeyP')photo();
          else close();
        }
      }
      return true;
    }
    toggle.onclick=()=>play(!playing);
    scrub.oninput=()=>{play(false);cursor=Number(scrub.value)};
    byId('replay-close').onclick=close;
    byId('replay-photo').onclick=photo;
    const clearOrbit=ValleyPhoto.orbitInput(canvas,()=>lens&&!panel.hidden,(dx,dy)=>{
      angle-=dx*.007;elevation=clamp(elevation+dy*.006,-.85,1.4);
    },ratio=>{radius=clamp(radius*ratio,1.6,25)});
    return {open,draw,key,back(){panel.hidden=false},get active(){return !!lens}};
  }
  globalThis.ValleyReplay={create,recorder};
})();
