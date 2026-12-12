(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const medal=['未达标','铜牌','银牌','金牌'];
  const gearName={ski:'双板',bike:'山地车',skate:'滑板',snowboard:'单板',wingsuit:'翼装'};
  const text=(el,str)=>{if(el.textContent!==str)el.textContent=str};
  function create(t,season,actions){
    const book=$('tour-book'),list=$('tour-list'),banner=$('tour-banner'),report=$('tour-report'),clock=$('tour-clock');
    const entries=season.events;
    let selected=0,last=null;
    function tally(){
      const completed=Object.keys(season.records).length;
      text($('tour-total'),completed+' / '+entries.length);
      text($('tour-track'),completed+' 站完赛　'+Object.values(season.records).filter(r=>r.rank===3).length+' 金');
    }
    function drawProfile(event){
      const canvas=$('tour-elevation'),c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
      c.clearRect(0,0,w,h);
      const points=event.points.length?[event.spawn,...event.points]:[event.spawn,{x:185,z:-794},t.park.secondBowl,{x:212,z:-883}];
      const heightAt=(i,u)=>{
        const a=points[i],b=points[i+1];return t.getHeight(a.x+(b.x-a.x)*u,a.z+(b.z-a.z)*u);
      };
      const ys=Array.from({length:201},(_,k)=>{
        const j=k/200*(points.length-1),i=Math.min(points.length-2,Math.floor(j));
        return heightAt(i,j-i);
      });
      const max=Math.max(...ys),min=Math.min(...ys);
      const yAt=k=>10+((max-ys[k])/(max-min||1))*(h-27);
      for(let d=0;d<5;d++){
        c.beginPath();for(let i=0;i<=200;i++)c.lineTo(i*w/200,yAt(i)+d*10);
        c.lineWidth=d===0?3:1;c.strokeStyle=d===0?'#f7dfa6':'#b7dbcb59';c.stroke();
      }
      for(let i=0;i<points.length;i++){
        const k=Math.round(i*200/(points.length-1));c.beginPath();c.arc(5+(w-10)*k/200,yAt(k),5,0,2*Math.PI);c.fillStyle='#ffecc3';c.fill();
      }
    }
    function select(index){
      selected=index;
      const item=entries[index],best=season.records[item.id];
      for(const [i,button] of Array.from(list.children).entries()){
        const rank=season.records[entries[i].id]?.rank;
        button.setAttribute('aria-pressed',String(i===index));
        button.lastChild.textContent=rank?medal[rank]:'↗';
      }
      text($('tour-title'),item.name);text($('tour-region'),item.place);
      text($('tour-rule'),item.objective);text($('tour-medals'),item.medals);
      const terrain=item.length>0?Math.round(item.length)+' m':'自由场地';
      text($('tour-spec'),gearName[item.gear]+'　/　'+terrain+'　/　'+item.limit+' 秒');
      text($('tour-best'),best?'个人最佳　'+medal[best.rank]+'　'+best.label:'首次挑战');
      drawProfile(item);
    }
    entries.forEach((item,index)=>{
      const button=document.createElement('button'),no=document.createElement('i'),name=document.createElement('span'),small=document.createElement('small');
      no.textContent=String(index+1).padStart(2,'0');
      name.textContent=item.name;button.append(no,name,small);list.append(button);
      button.onclick=()=>select(index);
    });
    $('tour-start').onclick=()=>{book.close();actions.start(entries[selected])};
    $('tour-close').onclick=()=>book.close();
    function open(){
      if($('summit-start').disabled)return;
      tally();select(selected);book.showModal();
    }
    $('open-tour').onclick=open;
    $('tour-exit').onclick=actions.leave;
    $('tour-retry').onclick=actions.retry;
    $('tour-next').onclick=()=>{selected=(selected+1)%entries.length;actions.start(entries[selected])};
    function reset(){
      banner.hidden=true;report.hidden=true;clock.hidden=true;last=null;tally();
      if(season.run)selected=entries.indexOf(season.run.route);
    }
    function update(s){
      const r=season.run,res=season.result;
      banner.hidden=!r;report.hidden=!res;
      clock.hidden=!(r?.countdown>0);
      if(res&&res!==last){
        last=res;
        text($('tour-verdict'),res.route.name+'　·　'+medal[res.rank]+(res.improved?'　个人最佳':''));
        text($('tour-result'),res.label+'　'+res.reason);
        text($('tour-next'),'下一站 · '+entries[(selected+1)%entries.length].name+' ↗');
        tally();
      }
      if(!r)return;
      if(r.countdown>0)text(clock,String(Math.ceil(r.countdown)));
      const {id,name,limit,points}=r.route;
      let tip=r.route.objective;
      if(r.countdown<=0){
        if(id==='pursuit'){
          const gap=Math.round(r.rival.position.z-s.position.z);
          tip=r.rivalTime?'阿岚已冲线　'+r.rivalTime.toFixed(2)+' 秒':Math.abs(gap)<1?'与阿岚并排':(gap>0?'领先阿岚 ':'距阿岚 ')+Math.abs(gap)+' m';
          if(r.gate>r.hits)tip+='　罚时 +'+(r.gate-r.hits)*3+' 秒';
        }
        if(id==='express')tip='胶片完好度　'+r.integrity+'%';
        if(id==='slalom')tip='穿门　'+r.hits+' / '+points.length;
        if(id==='session')tip=r.outside?'请返回东埠广场　'+Math.ceil(3-r.outside)+' 秒':r.tricks.size+' 种动作　'+r.style+' 分';
        if(id==='glide'){
          const g=points[r.gate],height=Math.round(s.position.y-t.getHeight(s.position.x,s.position.z));
          tip='穿环 '+r.hits+' / 8　离地 '+height+' m　目标 '+g.alt+' m';
        }
        if(id==='cross'){
          const z=s.position.z;
          tip=z> -115?'雪道段　前方 '+Math.ceil(z+115)+' m 换车':z> -260&&s.gear!=='bike'?'现在换山地车 · 2':
            z> -640?'林道段　前方 '+Math.ceil(z+640)+' m 换板':s.gear!=='skate'?'现在换滑板 · 3':'街区段　穿过橙旗冲线';
        }
        if(r.tipLeft>0&&id!=='cross')tip=r.feedback+'　'+tip;
      }
      text($('tour-caption'),name+'　'+Math.ceil(limit-r.elapsed)+' s');
      text($('tour-tip'),tip);
      $('tour-fill').style.transform='scaleX('+Math.min(1,r.progress).toFixed(3)+')';
    }
    tally();
    return {update,reset,open,get browsing(){return book.open}};
  }
  globalThis.ValleyTourUI={create};
})();
