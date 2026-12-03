// 手账里的小道具可以反复摆弄，玩家仍需亲自提交对谜题的判断。
(() => {
  const el=(tag,cls,value) => {
    const node=document.createElement(tag);
    if(cls) node.className=cls;
    if(value!==undefined) node.textContent=value;
    return node;
  };
  function action(label,run) {
    const node=el('button','toy-btn',label);
    node.type='button'; node.addEventListener('click',run); return node;
  }
  function notice(host) {
    const node=el('p','toy-note');
    node.setAttribute('aria-live','polite');host.append(node);return node;
  }
  function reorder(host,items,check) {
    const tray=el('div','toy-tray'), slots=el('div','toy-line'), picked=[];
    host.append(slots,tray);const note=notice(host);
    function draw(){
      slots.replaceChildren();tray.replaceChildren();
      for(let i=0;i<items.length;i++){
        const box=action(picked[i]??'空',()=>{picked.splice(i,1);draw()});
        box.disabled=i>=picked.length;
        box.setAttribute('aria-label','第'+(i+1)+'格 '+(picked[i]??'空')+(box.disabled?'':'，按下取回'));
        slots.append(box);
      }
      for(const v of items){
        const b=action(v,()=>{picked.push(v);draw()});
        b.disabled=picked.includes(v);tray.append(b);
      }
      note.textContent = picked.length===items.length?check(picked):'按顺序从下排摆入。点上排已经摆好的物件可以取回。';
    }
    draw();
  }
  function rhythm(host){
    const steps=[0,0,0,0],names=['休止','单敲','双敲'],row=el('div','toy-line'),cells=[];
    host.append(row);
    const note=notice(host);
    let playback=0,ctx=null;
    const refresh=()=>cells.forEach((b,i)=>{b.textContent=(i+1)+' · '+names[steps[i]];b.dataset.ink=String(steps[i]);b.setAttribute('aria-label','第'+(i+1)+'拍 '+names[steps[i]]+'，点击更换')});
    for(let i=0;i<steps.length;i++){const b=action('',()=>{steps[i]=(steps[i]+1)%3;refresh()});cells.push(b);row.append(b)}
    refresh();note.textContent='点拍子依次切换休止、单敲、双敲。播放时可以看闪动的四格。';
    function releaseAudio(){
      const old=ctx;ctx=null;
      if(old&&old.state!=='closed')old.close().catch(()=>{});
    }
    const play=action('试听我的四拍',async()=>{
      const run=++playback;
      try{const AC=window.AudioContext||window.webkitAudioContext;if(AC){ctx=ctx||new AC();if(ctx.state!=='running')await ctx.resume()}}catch{}
      const line=steps.slice();
      function beat(i){
        if(run!==playback)return;
        if(!host.isConnected){releaseAudio();return}
        cells.forEach(b=>b.classList.remove('toy-pulse'));
        if(i===4){note.textContent='刚才敲的是 '+line.map(s=>names[s]).join(' · ')+'。';releaseAudio();return}
        cells[i].classList.add('toy-pulse');
        if(ctx?.state==='running')for(let j=0;j<line[i];j++){
          const os=ctx.createOscillator(), amp=ctx.createGain(),t=ctx.currentTime+j*.155;
          os.type='sine';os.frequency.setValueAtTime(785,t);os.frequency.exponentialRampToValueAtTime(466,t+.12);
          amp.gain.setValueAtTime(.0001,t);amp.gain.exponentialRampToValueAtTime(.1,t+.005);amp.gain.exponentialRampToValueAtTime(.0001,t+.14);
          os.connect(amp);amp.connect(ctx.destination);os.start(t);os.stop(t+.16);
        }
        window.setTimeout(()=>beat(i+1),440);
      }
      beat(0);
    });
    host.append(play);
  }
  function envelopes(host) {
    const row=el('div','toy-tray'),legend=el('div','toy-truth'),out=notice(host);
    host.insertBefore(row,out);host.insertBefore(legend,out);
    const claims=['绿封写「券在红封里」','红封写「券不在红封里」','蓝封写「券不在绿封里」'];
    const buttons=[];
    ['绿','红','蓝'].forEach((v,i)=>{
      const b=action('假设在'+v+'封',()=>{
        const truth=[i===1,i!==1,i!==0];
        legend.replaceChildren(...claims.map((s,j)=>el('div','toy-statement',s+'　'+(truth[j]?'真':'假'))));
        buttons.forEach((x,j)=>x.setAttribute('aria-pressed',String(j===i)));
        out.textContent='这个假设里，共有 '+truth.filter(Boolean).length+' 句真话。';
      });buttons.push(b);row.append(b);
    });
    out.textContent='将兑奖券假放进一个信封，检查三句话能否同时满足规则。';
  }
  function timetable(host){
    const row=el('div','toy-tray'),display=el('div','toy-truth');
    const fmt=min=>Math.floor(min/60)+':'+String(min%60).padStart(2,'0');
    host.append(el('p','toy-rule','17:45 开火　＋ 4 分煮面　＋ 12 分吃面　＋ 4 分走路'),row,display);
    const buttons=[],out=notice(host);
    [1080,1088,1100].forEach((t,i)=>{
      const b=action('搭 '+fmt(t),()=>{
        buttons.forEach((v,j)=>v.setAttribute('aria-pressed',String(i===j)));
        display.replaceChildren(el('div','toy-statement','到面馆站　18:05'),el('div','toy-statement','公交到校　'+fmt(t+12)),el('div','toy-statement','走进教室　'+fmt(t+17)));
        out.textContent=t<1085?'到站时车已经开走 '+(1085-t)+' 分钟。':t+17>1110?'点名后 '+(t+17-1110)+' 分钟才进教室。':'吃完再出发，还能提前 '+(1110-t-17)+' 分钟进教室。';
      });buttons.push(b);row.append(b);
    });out.textContent='试搭一班车，看从面馆走进教室的时间。';
  }
  function mirror(host){
    let frame=0,flip=false;const row=el('div','toy-line'),controls=el('div','toy-tray');
    host.append(row,controls);const out=notice(host);
    const back=action('上一格',()=>{frame--;paint()}),next=action('下一格',()=>{frame++;paint()}),reflect=action('切换镜面',()=>{flip=!flip;paint()});
    controls.append(back,next,reflect);
    function paint(){
      const current=['杯底','左手','右手'][frame],labels=flip?['右手','杯底','左手']:['左手','杯底','右手'];
      row.replaceChildren(...labels.map(v=>el('span','toy-object',(v==='左手'?'系绳手':v==='右手'?'空腕手':'浅杯')+(v===current?'　●':'　○'))));
      back.disabled=frame===0;next.disabled=frame===2;reflect.setAttribute('aria-pressed',String(flip));
      out.textContent=(flip?'镜中画面':'正面慢放')+' · '+['开场亮杯','系绳手取币','两手之间交接一次'][frame]+'。● 表示硬币。';
    }paint();
  }
  const instruments={
    zeng:['冲印店的排序台',h=>reorder(h,['河西桥','旧灯厂','榆树口'],a=>a[2]!=='旧灯厂'?'最后那格的三根烟囱还没对齐。':a[0]!=='榆树口'?'红伞到桥头之前，在哪儿借出来的？':'三格对上了，红伞和烟囱都在该在的位置。')],
    yi:['敲一遍水瓶',rhythm],
    peng:['给四个队友排座位',h=>reorder(h,['盾熊','海豹','缺胡子猫','长枪河马'],a=>a[3]!=='海豹'?'海豹回来时，要从最右一格入镜。':a[2]!=='长枪河马'?'长枪河马想挨着海豹，方便讲解。':a[0]!=='缺胡子猫'?'河马的长枪挡到了猫，中间还差一个队友。':'相机里四张脸都看得见，可以准备合照了。')],
    kang:['信封假设台',envelopes],xin:['排一张回校时刻表',timetable],yan:['翻一翻近景魔术的慢动作',mirror]
  };
  window.mountPocketToy=(who,host)=>{
    const item=instruments[who];if(!item||!host)return;
    const details=el('details','toy-panel'),summary=el('summary','toy-summary',item[0]),body=el('div','toy-body');
    details.append(summary,body);host.append(details);
    item[1](body);
  };
})();
