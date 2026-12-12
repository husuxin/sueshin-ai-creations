// 声音序列和字幕共用同一事件表，不读麦克风，也不使用系统拨号。
let signalTasks=[],playing=false;
function stopSignal(){
  signalTasks.forEach(clearTimeout);signalTasks=[];playing=false;fx.clear()
}
const phone=(()=>{
  const steps=[
    {title:'敲墙的人',who:'一个女孩　·　来电日期 2001.11.21',speech:'“我把分机号敲在墙上了。三组，慢慢数。”',rule:'每组敲击的次数，连起来就是分机号。',tip:'两组之间会停顿。每听见一声笃，就算一下。'},
    {title:'倒着走的钟',who:'唐晴',speech:'“我走过桥七次了。每走一次，妹妹就小一岁。这里的钟在往回走。你得倒着拨。”',rule:'1 低音　 2 中音　 3 高音　 ·　从最后一声往前拨。',tip:'先记下三声音调对应的数字，再把顺序反过来。'},
    {title:'哪一道门',who:'值班员老周',speech:'“三个门牌，只有一扇门后面没回声。里面有个小姑娘，一遍遍问她姐回不回家吃饭。”',rule:'依次听 4、6、8 号门，按下没有回声的门牌号。',tip:'有回声时，第一声之后紧跟着一声较轻的敲击。'},
    {title:'请勿转接',who:'两个一模一样的声音',speech:'“小满睡了。帮忙转到她家吧。你只要找她，我就知道她住哪儿了。”',rule:'按 0 结束通话　　按 9 转接到小满家',tip:'还记得接班时的那张便条吗？主动替人找路，雾也会跟过去。'}
  ];
  const initial=()=>{
    const roll=n=>1+Math.floor(Math.random()*n);
    let tones=[1,2,3];for(let i=2;i>0;i--){const j=roll(i+1)-1;[tones[i],tones[j]]=[tones[j],tones[i]]}
    return {step:-1,entered:'',subs:false,knocks:[roll(3)+1,roll(4),roll(3)],tones,door:[4,6,8][roll(3)-1],played:false,miss:0};
  };
  const answer=()=>[run.knocks.join(''),[...run.tones].reverse().join(''),String(run.door),'0'][run.step];
  function later(delay,fn){signalTasks.push(setTimeout(fn,delay))}
  function sync(){
    if(!$('#signal'))return;
    $('#phonePanel').classList.toggle('withSubs',data.mute||run.subs);
    $('#sub').textContent=data.mute?'字幕已开 · 静音':run.subs?'关闭声音字幕':'显示声音字幕';
    $('#sub').disabled=data.mute;
  }
  function show(){
    const len=answer().length;
    $('#digits').textContent=run.entered.padEnd(len,'_').split('').join(' ');
  }
  function hear(){
    stopSignal();
    if(run.step<0){fx.effect('ring');return}
    const out=$('#signal'),wave=$('#bars'),cc=$('#soundWords');
    playing=true;
    out.classList.add('active');$('#againSound').textContent='重新听';
    cc.textContent='';let t=280;
    const hit=(delay,text,emit)=>later(delay,()=>{
      emit();cc.textContent+=text;
      wave.classList.remove('hit');void wave.offsetWidth;wave.classList.add('hit');
    });
    if(run.step===0){
      run.knocks.forEach((n,i)=>{
        for(let j=0;j<n;j++){
          hit(t,(j===0&&i?'　/　':'')+'笃',()=>fx.knock());t+=330
        }t+=820
      });
    }
    if(run.step===1)for(const n of run.tones){
      hit(t,['','低　','中　','高　'][n],()=>fx.note([0,280,520,880][n],.5,.235));t+=760
    }
    if(run.step===2)for(const d of [4,6,8]){
      hit(t,`${d} 号${d===run.door?' · 笃':' · 笃…嗒'}　`,()=>fx.knock(0,d!==run.door));t+=1340
    }
    if(run.step===3){for(let i=0;i<2;i++){hit(t,'嘟　',()=>fx.note(425,.4,.16));t+=650}}
    later(t,()=>{run.played=true;playing=false;record();out.classList.remove('active');$('#againSound').textContent='再听一次'});
  }
  function render(){
    stopSignal();refreshBody('phone');background('room');fx.mix(.047);
    const s=steps[run.step];
    game.innerHTML=`<section class="tele"><div class="handsetPhoto"><img src="${pathTo('room')}" alt="雨夜窗边的老座机和一只红纸鹤"><i></i></div>
      <div id="phonePanel">${tag('城关镇　／　电话交换台　' + (s?'0'+(run.step+1)+' / 04':'23:58'))}
      ${!s?`<h2>听筒那头</h2><p>你是今晚的接线员。全镇的号码都成了空号，只有河堤的公用电话打了进来。</p><div class="slip">交班便条<br>可以接电话，别替雾里的人找人。<br>你拨到谁家，它就跟到谁家。</div><div class="row">${btn('pick',icon('phone')+' 接起电话','lit')}</div><small>有声音提示，可随时显示字幕。</small>`:
      `<h2>${s.title}</h2><p class="speaker">${s.who}</p><p>${s.speech}</p>
      <div id="signal"><div id="bars">${Array.from({length:55},(_,i)=>`<i style="--h:${4+Math.abs(Math.sin(i*1.49)*Math.cos(i*.22))*24}px"></i>`).join('')}</div><div id="soundWords" aria-live="polite"></div></div>
      <div class="audioBtns"><button data-act="listen" id="againSound">再听一次</button><button data-act="subtitles" id="sub"></button></div>
      <p class="dialrule">${s.rule}</p>
      <div class="inputLine"><output id="digits"></output>${btn('erase',icon('del')+' 退格')}</div>
      <div class="keypad">${[1,2,3,4,5,6,7,8,9,0].map(n=>`<button data-act="key" data-digit="${n}" aria-label="拨 ${n}">${n}</button>`).join('')}</div><small>点击号码键或用键盘输入，输满自动拨出。</small>`}</div></section>`;
    if(s){show();sync()}
    if(run.step===3&&!data.soft)cue(1060,()=>{
      background('glass');$('.handsetPhoto img').src=pathTo('glass');
      $('.handsetPhoto').classList.add('visitorHere');fx.knock(0);fx.knock(.21);fx.knock(.42)
    });
    hear()
  }
  function digit(d){
    if(run.step<0)return;
    if(run.step===3&&!['0','9'].includes(d))return notice('交换台只能挂机（0）或转接（9）。');
    fx.start();fx.key(d);run.entered+=d;show();
    if(run.entered.length<answer().length)return;
    if(run.step===3)return finish(d==='0'?'dawn':'echo');
    if(run.entered!==answer()){
      run.miss++;run.entered='';show();notice('空号。'+(run.miss<2?'再听一遍，线路还在。':'可以打开声音字幕，或查看右上角的线索。'));return
    }
    stopSignal();fx.effect('clear');
    run.step++;run.miss=0;run.played=false;run.entered='';render();
  }
  function act(a,b){
    if(a==='pick'){run.step=0;render()}
    if(a==='listen')hear();
    if(a==='subtitles'){run.subs=!run.subs;sync()}
    if(a==='erase'){run.entered=run.entered.slice(0,-1);show()}
    if(a==='key')digit(b.dataset.digit)
  }
  function key(e){
    if(e.repeat||run.step<0)return false;
    if(/^[0-9]$/.test(e.key)){digit(e.key);return true}
    if(e.key==='Backspace'){act('erase');return true}
    return false
  }
  function hint(){
    const s=steps[run.step];
    modal(names[2],`<p>摘机后用数字键作答，输满自动拨出。可以无限重听。静音时声音会同步转成文字。</p><p>交班便条　可以接电话，别替雾里的人找人。</p>${s?`<details><summary>这通电话的提示</summary><p>${s.tip}</p></details>`:''}`)
  }
  return {initial,act,key,render,hint,sync}
})();
