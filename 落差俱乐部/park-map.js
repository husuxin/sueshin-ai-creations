(() => {
  'use strict';
  const regions={
    sky:{name:'风峡空域',english:'Wind Gorge',color:'#c16f44',sports:['wingsuit','skydive','bungee']},
    alpine:{name:'雪岭林场',english:'Alpine Forest',color:'#558392',sports:['ski','snowmobile','mtb']},
    valley:{name:'旷野河谷',english:'Canyon Valley',color:'#958036',sports:['horse','offroad','skate']},
    coast:{name:'海岸岩湾',english:'Tidal Coast',color:'#247d79',sports:['dive','surf','climb']}
  };
  const pins={wingsuit:[.18,.26],skydive:[.33,.17],bungee:[.31,.43],ski:[.49,.14],snowmobile:[.64,.21],mtb:[.53,.40],horse:[.16,.65],offroad:[.35,.68],skate:[.45,.81],climb:[.69,.48],surf:[.75,.69],dive:[.86,.83]};
  const glyphs={
    wingsuit:'M2 12L9 7L11 3L13 3L15 7L22 12L15 11L14 17L17 21L12 18L7 21L10 16L9 11Z',
    skydive:'M2 10Q4 2 12 2Q20 2 22 10Q19 8 17 10Q14 8 12 10Q9 8 7 10Q5 8 2 10ZM3 11L11 17M7 11L11 17M21 11L13 17M17 11L13 17M12 16L12 22',
    bungee:'M2 3L8 3C20 3 6 13 14 14Q20 14 17 10M12 17L16 15L19 18L22 16M15 16L13 21M14 17L10 19',
    ski:'M5 3L15 20Q16 22 19 20M2 6L12 22M13 4L8 18M18 3L13 17',
    snowmobile:'M2 16L5 12L12 12L10 8L13 8L17 14L20 16M3 17L10 17Q13 20 10 20L5 20Q3 20 3 17ZM14 19L20 19Q22 19 23 17',
    mtb:'M2 16A4 4 0 1 0 10 16A4 4 0 1 0 2 16M14 16A4 4 0 1 0 22 16A4 4 0 1 0 14 16M6 16L10 8L14 16L6 16M14 16L17 7L19 16M15 6L18 6M8 7L11 7',
    horse:'M2 12L6 10L13 11L17 4L20 6L22 10L19 10L17 9L15 15L12 16L13 21M10 15L6 21M5 12L5 16L2 19M18 5L18 2',
    offroad:'M2 15L3 11L6 10L8 6L15 6L18 11L21 12L22 16L19 16M5 14A3 3 0 1 0 5.1 14M17 14A3 3 0 1 0 17.1 14M8 17L14 17M8 10L15 10',
    skate:'M2 11Q4 15 7 14L17 12Q20 12 22 8M6 17A1.6 1.6 0 1 0 6.1 17M17 15A1.6 1.6 0 1 0 17.1 15',
    climb:'M5 21L10 15L13 14L15 7L19 4M12 14L7 12L5 9M12 15L16 18L14 22M12 7A2 2 0 1 0 12.1 7',
    surf:'M2 17Q7 14 9 8Q13 1 20 6Q13 5 14 10Q15 15 22 16M5 20Q10 18 14 20Q19 22 22 19',
    dive:'M2 12L6 9L13 12L16 11M5 10L3 7M7 10L4 5M8 8L13 9M15 9A2.5 2.5 0 1 0 15.1 9M13 13L15 16L21 15M19 9L21 8L21 5'
  };
  function regionFor(id){return Object.keys(regions).find(k=>regions[k].sports.includes(id))}
  function icon(canvas,id,color,back){
    const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
    c.clearRect(0,0,w,h);if(back){c.fillStyle=back;c.fillRect(0,0,w,h)}
    c.save();const scale=Math.min(w,h)/29;c.translate((w-24*scale)/2,(h-24*scale)/2);c.scale(scale,scale);
    c.strokeStyle=color;c.lineWidth=1.55;c.lineCap='round';c.lineJoin='round';c.stroke(new Path2D(glyphs[id]));c.restore();
  }
  function setup({routes,choose,current,prepare,recordLine}){
    const modal=document.querySelector('#atlas'),list=document.querySelector('#atlas-list'),points=document.querySelector('#atlas-points'),tabs=document.querySelector('#atlas-tabs'),dock=document.querySelector('#regions');
    let filter='all',candidate=current(),restore=null,warmTimer=0,generation=0,pending=null;
    const go=document.querySelector('#atlas-choose');
    const names=id=>id==='ski'?'滑雪':routes[id].sportName;
    function warm(){
      if(pending)return pending;
      const id=candidate,ticket=generation;
      const valid=()=>modal.open&&generation===ticket&&candidate===id;
      pending=current()===id?Promise.resolve():Promise.resolve().then(()=>prepare(id,valid)).catch(e=>{console.info('线路将从出发页加载。',e.message)});
      return pending;
    }
    function select(id){candidate=id;show();}
    function show(){
      for(const tab of tabs.children)tab.setAttribute('aria-pressed',tab.dataset.region===filter);
      for(const el of list.children){el.hidden=filter!=='all'&&regionFor(el.dataset.pick)!==filter;el.setAttribute('aria-pressed',el.dataset.pick===candidate)}
      for(const el of points.children){el.classList.toggle('dim',filter!=='all'&&regionFor(el.dataset.pin)!==filter);el.setAttribute('aria-pressed',el.dataset.pin===candidate)}
      const r=routes[candidate];document.querySelector('#atlas-name').textContent=names(candidate)+' · '+r.title;
      document.querySelector('#atlas-detail').textContent=r.discipline+'　/　'+r.length+' m'+recordLine(candidate);
      clearTimeout(warmTimer);generation++;pending=null;
      go.disabled=false;go.textContent='进入线路 ↗';
      warmTimer=setTimeout(()=>{if(modal.open)warm()},80);
    }
    function open(group='all'){
      if(modal.open)return;filter=group;candidate=current();
      if(filter!=='all'&&regionFor(candidate)!==filter)candidate=regions[filter].sports[0];
      restore=document.activeElement;show();modal.showModal();

    }
    const groups=[['all','全部'],...Object.entries(regions).map(([key,g])=>[key,g.name])];
    for(const [id,name] of groups){
      const b=document.createElement('button');b.type='button';b.dataset.region=id;b.textContent=name;b.onclick=()=>{filter=id;if(id!=='all'&&regionFor(candidate)!==id)candidate=regions[id].sports[0];show()};tabs.append(b);
      if(id==='all')continue;
      const region=regions[id],btn=document.createElement('button'),strong=document.createElement('strong'),small=document.createElement('small'),span=document.createElement('span'),thumb=document.createElement('i');
      btn.type='button';btn.dataset.group=id;btn.style.setProperty('--region',region.color);btn.className='region-option';
      thumb.className='region-photo';thumb.style.backgroundPosition=Object.keys(regions).indexOf(id)*100/3+'% center';
      strong.textContent=name;small.textContent=region.sports.map(names).join(' / ');span.append(strong,small);btn.append(thumb,span);btn.onclick=()=>open(id);dock.append(btn);
      for(const sport of region.sports){
        const r=routes[sport],pin=document.createElement('button'),slot=document.createElement('button'),pic=document.createElement('canvas'),words=document.createElement('span'),title=document.createElement('b'),sub=document.createElement('small');
        pin.type=slot.type='button';pin.dataset.pin=slot.dataset.pick=sport;pin.setAttribute('aria-label',names(sport)+' · '+r.title);pin.title=pin.getAttribute('aria-label');pin.textContent=r.id;pin.style.left=(pins[sport][0]*100)+'%';pin.style.top=(pins[sport][1]*100)+'%';pin.style.setProperty('--region',region.color);
        pin.onclick=()=>{if(filter!==regionFor(sport))filter='all';select(sport)};points.append(pin);
        pic.width=pic.height=64;pic.setAttribute('aria-hidden','true');icon(pic,sport,region.color);
        title.textContent=names(sport);sub.textContent=r.title;words.append(title,sub);const number=document.createElement('i');number.textContent=r.id;slot.append(pic,words,number);slot.onclick=()=>select(sport);list.append(slot);
      }
    }
    document.querySelector('#atlas-open').onclick=()=>open();
    document.querySelector('#atlas-close').onclick=()=>modal.close();
    go.onclick=async()=>{
      clearTimeout(warmTimer);const id=candidate,ticket=generation;go.disabled=true;go.textContent='准备线路…';
      await warm();
      if(!modal.open||generation!==ticket)return;
      modal.close();choose(id);document.querySelector('#start').focus({preventScroll:true});
    };
    modal.addEventListener('close',()=>{generation++;clearTimeout(warmTimer);pending=null});
    modal.addEventListener('cancel',()=>{restore?.focus?.({preventScroll:true})});
    return {open,highlight(id){for(const btn of dock.children)btn.setAttribute('aria-pressed',btn.dataset.group===regionFor(id))}};
  }
  window.ParkMap={setup,regions,regionFor,icon,pins};
})();
