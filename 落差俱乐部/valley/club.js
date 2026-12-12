(() => {
  'use strict';
  const id=key=>document.getElementById(key);
  const lessons=ValleySchool.lessons;
  function clock(seconds){
    const cs=Math.round(seconds*100);
    return Math.floor(cs/6000)+'′ '+((cs%6000)/100).toFixed(2).padStart(5,'0')+'″';
  }
  function create(school,game,actions){
    const book=id('club-book'),pause=id('pause-sheet'),lessonHud=id('lesson-hud');
    const entries=id('club-entries'),tabs=book.querySelectorAll('[data-page]');
    const touch=matchMedia('(pointer:coarse)');
    const charge=id('charge-level'),ring=id('charge-ring');
    let distance=0,peak=0,air=0,oldCharge=-1,lastFeedback=null;
    function progress(){
      id('school-progress').textContent=school.completed.size+' / '+lessons.length;
    }
    function list(which){
      for(const tab of tabs)tab.setAttribute('aria-pressed',String(tab.dataset.page===which));
      entries.replaceChildren();
      const isLesson=which==='school';
      id('club-title').textContent=isLesson?'山谷训练营':'全山挑战';
      for(const row of isLesson?lessons:game.routes){
        const line=document.createElement('button'),name=document.createElement('strong');
        const description=document.createElement('span'),record=document.createElement('small');
        name.textContent=row.name;
        if(isLesson){
          description.textContent=row.detail;
          record.textContent=school.completed.has(row.gear)?'已完成 · 重练':'开始训练';
        }else{
          const best=game.best(row.id);
          const unit=row.kind==='time'?'计时':'技巧';
          description.textContent=unit+' · '+Math.round(row.length)+' m　'+row.description;
          record.textContent=best?(row.kind==='time'?clock(best.time):best.points+' 分'):'去挑战';
          line.style.setProperty('--course',row.color);
        }
        line.append(name,description,record);entries.append(line);
        line.onclick=()=>{book.close();if(isLesson)actions.lesson(row.gear);else actions.route(row)};
      }
      entries.scrollTop=0;
    }
    function open(which){
      if(id('summit-start').disabled)return;
      list(which);book.showModal();
    }
    id('open-school').onclick=()=>open('school');
    id('open-records').onclick=()=>open('records');
    id('club-close').onclick=()=>book.close();
    for(const tab of tabs)tab.onclick=()=>list(tab.dataset.page);
    function pauseRide(s){
      if(pause.open)return;
      const active=game.info.active||actions.tour();
      id('pause-route').textContent=school.active?.name||active?.name||id('trail-name').textContent;
      id('stat-length').textContent=distance>=1000?(distance/1000).toFixed(2)+' km':Math.round(distance)+' m';
      id('stat-top').textContent=Math.round(peak*3.6)+' km/h';
      id('stat-air').textContent=air.toFixed(2)+' s';
      id('pause-sound').firstChild.textContent=id('sound-control').getAttribute('aria-pressed')==='true'?'关闭声音 ':'开启声音 ';
      id('pause-replay').disabled=!actions.canReplay();
      id('pause-exit').hidden=!active&&!school.active;
      id('pause-exit').textContent=school.active?'结束训练':actions.tour()?'退出巡回赛':'退出挑战';
      actions.suspend();pause.showModal();id('pause-continue').focus();
    }
    function resume(){
      if(!pause.open)return;
      pause.close();actions.resume();
    }
    const options={close:resume,continue:resume,retry:actions.retry,replay:actions.replay,home:actions.home,map:actions.map,
      adventure:actions.adventure,guide:actions.guide,sound:actions.sound,exit:()=>{school.stop();game.cancel();actions.leaveTour()}};
    for(const [name,action] of Object.entries(options)){
      id('pause-'+name).onclick=()=>{resume();if(action!==resume)action()};
    }
    pause.addEventListener('cancel',event=>{event.preventDefault();resume()});
    function key(e){
      if(book.open)return true;
      if(!pause.open)return false;
      const button={Escape:'continue',KeyR:'retry',KeyQ:'replay',KeyN:'sound',KeyM:'map',KeyH:'guide'}[e.code];
      if(button){e.preventDefault();if(!e.repeat)id('pause-'+button).click()}
      return true;
    }
    function reset(){
      distance=peak=air=0;lastFeedback=null;lessonHud.hidden=ring.hidden=true;
    }
    function observe(s,input,dt){
      distance+=s.speed*dt;peak=Math.max(peak,s.speed);
      if(s.gear!=='wingsuit')air=Math.max(air,s.airtime);
      if(school.active)school.observe(s,input,dt);
    }
    function label(node,value){if(node.textContent!==value)node.textContent=value}
    function update(s,input){
      const active=school.active,result=school.feedback;
      const charging=s.gear!=='wingsuit'&&s.charge>0;
      const level=Math.round(s.charge*100);
      const showRing=charging&&!active;
      if(ring.hidden===showRing)ring.hidden=!showRing;
      if(showRing&&oldCharge!==level){oldCharge=level;ring.style.setProperty('--charge',level+'%')}
      if(lessonHud.hidden===!!active)lessonHud.hidden=!active;
      if(!active)return;
      if(result&&lastFeedback!==result){
        lastFeedback=result;progress();
        if(result.pass)actions.chime();
      }
      const phase=result?(result.pass?'完成':'再试一次'):school.rate<1?'慢动作':'训练';
      label(id('lesson-step'),active.name+'　/　'+phase);
      label(id('lesson-instruction'),result?result.reason:school.hint(s,input,touch.matches));
      charge.hidden=!charging||!!result;
      if(charging)charge.value=s.charge;
      id('lesson-result').hidden=!result;
      id('lesson-next').hidden=!result?.pass;
      label(id('lesson-next'),school.next?'下一课 ↗':'自由探索 ↗');
    }
    id('lesson-retry').onclick=actions.retry;
    id('lesson-watch').onclick=actions.replay;
    id('lesson-stop').onclick=()=>{school.stop();actions.focus()};
    id('lesson-next').onclick=()=>{
      if(school.next)actions.lesson(school.next.gear);
      else{school.stop();actions.focus()}
    };
    progress();
    return {pauseRide,reset,observe,update,key,open,get paused(){return pause.open},get browsing(){return book.open}};
  }
  globalThis.ValleyClub={create};
})();
