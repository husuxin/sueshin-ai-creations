(() => {
  'use strict';
  const china = [
    {name:'玫瑰', mark:'❀'}, {name:'白兔', mark:'♧'}, {name:'月牙', mark:'☾'}, {name:'钥匙', mark:'⚿'}
  ];
  const teatime = [
    {label:'头一轮茶', ranks:[2,3,0,1], clues:['白兔坐在玫瑰紧右边。','月牙坐在钥匙紧左边。','钥匙够不到桌子最右端的糖罐。']},
    {label:'午夜那杯', ranks:[1,3,2,0], clues:['玫瑰独占最右边的位子。','月牙左边紧挨着钥匙。','白兔的座签在钥匙左边。']}
  ];
  const notes = ['低音','中低','中高','高音'];
  const tunes = [[0,2,1],[1,3,0,2],[3,1,2,0,1]];
  const starButtons = ['左上','上方','右上','左侧','中心','右侧','左下','下方','右下'];
  const starMasks = Array.from({length:9},(_,i) => [i,...(i%3>0?[i-1]:[]),...(i%3<2?[i+1]:[]),...(i>2?[i-3]:[]),...(i<6?[i+3]:[])].reduce((acc,n)=>acc|(1<<n),0));
  const goal = [0,2,4,6,8].reduce((n,i)=>n|(1<<i),0);
  const starStarts = [[4,2,7],[1,3,4,7,8]].map(seq=>seq.reduce((bits,i)=>bits^starMasks[i],goal));
  const esc = s => s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
  const titles={rose:'给空席上茶',moon:'把摇篮曲弹完',star:'点亮天花板的星图'};
  let history = {};
  const fresh = () => ({round:0,selected:[],bits:starStarts[0],text:'',hint:-1,complete:false});
  function snapshot() {
    const result = {};
    for (const [id, state] of Object.entries(history)) {
      result[id] = {round:state.round, selected:[...state.selected], bits:state.bits};
    }
    return result;
  }
  function restore(saved) {
    history = {};
    for (const id of Object.keys(titles)) {
      const entry = saved?.[id];
      const rounds = id === 'moon' ? tunes.length : 2;
      if (!entry || !Number.isInteger(entry.round) || entry.round < 0 || entry.round > rounds) continue;
      const state = fresh();
      state.round = entry.round;
      state.complete = entry.round === rounds;
      if (!state.complete) {
        const chosen = Array.isArray(entry.selected) ? entry.selected : [];
        if (id === 'star') {
          state.bits = Number.isInteger(entry.bits) && entry.bits >= 0 && entry.bits < 512 && entry.bits !== goal ? entry.bits : starStarts[entry.round];
        } else if (id === 'rose' && chosen.length < 4 && new Set(chosen).size === chosen.length && chosen.every(i => Number.isInteger(i) && i >= 0 && i < 4)) {
          state.selected = [...chosen];
        } else if (id === 'moon' && chosen.length < tunes[entry.round].length && chosen.every((v, i) => v === tunes[entry.round][i])) {
          state.selected = [...chosen];
        }
      }
      history[id] = state;
    }
  }
  function mount(id,root,finish,onChange = () => {}) {
    const state = history[id] ||= fresh();
    let timers=[], listening=false, lit=-1;
    const sound = window.MelodyAudio;
    const clear = () => {timers.forEach(clearTimeout);timers=[];listening=false;lit=-1};
    const later = (fn,ms) => timers.push(setTimeout(fn,ms));
    function render(focusAction) {
      const n=state.round;
      let body='';
      if(state.complete) {
        body='<p class="puzzle-note">咔哒。松开的发条从机芯里缓缓升起。</p><div class="actions"><button class="primary" data-action="take">取走发条</button></div>';
      } else if(id==='rose'){
        const r=teatime[n];
        body='<div class="puzzle-count">茶席 '+(n+1)+' / 2 · '+r.label+'</div><p>照茶巾上的留言，从左到右摆好四只杯子。可点击，或按数字 1–4。</p><div class="puzzle-note">'+r.clues.join('<br>')+'</div><div class="slots">'+Array.from({length:4},(_,i)=>'<span>'+(china[state.selected[i]]?.name||'·')+'</span>').join('')+'</div><div class="pads">'+china.map((c,i)=>'<button class="pad-button" data-choice="'+i+'" '+(state.selected.includes(i)?'disabled':'')+'><b>'+c.mark+'</b>'+c.name+'</button>').join('')+'</div><button class="minor" data-action="undo">退回一只</button>';
      } else if(id==='moon'){
        const seq=tunes[n];
        body='<div class="puzzle-count">乐句 '+(n+1)+' / 3</div><p>听一遍机芯里的乐句，再按原顺序敲击簧片。亮起的编号也代表音高，可以用数字 1–4 回奏。</p><button class="minor" data-action="listen" '+(listening?'disabled':'')+'>'+(listening?'正在播放…':'▷ 播放乐句')+'</button><div class="pads">'+notes.map((c,i)=>'<button data-choice="'+i+'" class="pad-button '+(lit===i?'flash':'')+'" '+(listening?'disabled':'')+'><b>'+['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][i]+'</b>'+c+'</button>').join('')+'</div><div class="puzzle-count">已弹 '+state.selected.length+' / '+seq.length+'</div>';
      } else {
        body='<div class="puzzle-count">灯片 '+(n+1)+' / 2</div><p>她睡前只留<strong>四个角和正中心</strong>亮着。按一颗星，它和上下左右紧挨着的星都会反转。数字 1–9 对应九个位置。</p><div class="puzzle-grid">'+starButtons.map((label,i)=>'<button data-choice="'+i+'" aria-label="'+label+'，'+(state.bits & 1<<i?'亮':'灭')+'" class="puzzle-cell '+(state.bits & 1<<i?'lit ':'')+(state.hint===i?' hinted':'')+'">'+(state.bits & 1<<i?'✦':'·')+'</button>').join('')+'</div><div class="test-buttons"><button class="minor" data-action="hint">找一颗该按的星</button><button class="minor" data-action="reset">复位灯片</button></div>';
      }
      root.innerHTML=body+'<p class="puzzle-feedback" role="status">'+esc(state.text)+'</p>'+(!state.complete?'<button class="text-link" data-action="leave">暂时放下</button>':'');
      if (!state.complete && id === 'moon') {
        const strip = document.createElement('div');
        strip.className='note-strip';strip.setAttribute('aria-label','刚才敲出的音');
        strip.innerHTML=tunes[n].map((_,i)=>'<span>'+(state.selected[i] === undefined ? '·' : ['Ⅰ','Ⅱ','Ⅲ','Ⅳ'][state.selected[i]])+'</span>').join('');
        root.querySelector('.pads').after(strip);
      }
      if (!state.complete && id === 'star') {
        const chart = document.createElement('div');chart.className='star-reference';
        chart.innerHTML='<span>目标灯片</span><span class="ref-grid" aria-hidden="true">'+Array.from({length:9},(_,i)=>'<i class="'+(goal & 1<<i?'on':'')+'"></i>').join('')+'</span>';
        root.querySelector('.puzzle-grid').before(chart);
      }
      if(focusAction)root.querySelector(focusAction)?.focus({preventScroll:true});
    }
    function advance() {
      state.round++;state.selected=[];state.hint=-1;
      if(state.round>=(id==='moon'?3:2)){state.complete=true;state.text='';}
      else {state.text=id==='rose'?'第一桌对了。翻过茶巾，还有一桌。':id==='moon'?'齿轮接上了。可以听下一句。':'第一张灯片亮了，第二张已滑进灯箱。';if(id==='star')state.bits=starStarts[state.round];}
      sound?.cue('light');
    }
    function playTune() {
      clear();listening=true;state.selected=[];state.text='听簧片，也可以看亮起的编号。';onChange();render();
      tunes[state.round].forEach((v,i)=>{
        later(()=>{lit=v;sound?.note(v);render()},200+i*610);
        later(()=>{lit=-1;render()},600+i*610);
      });
      later(()=>{listening=false;state.text='轮到你了。';render('[data-choice="0"]')},200+tunes[state.round].length*610);
    }
    function starHint(){
      let best=null;
      for(let mask=1;mask<512;mask++){
        let out=state.bits;const path=[];
        for(let i=0;i<9;i++)if(mask & 1<<i){out^=starMasks[i];path.push(i)}
        if(out===goal&&(!best||path.length<best.length))best=path;
      }
      state.hint=best?.[0]??-1;
      state.text=best?'灯罩背面的刻痕指向'+starButtons[best[0]]+'。':'灯片已经对齐。';
    }
    function clicked(event) {
      const b=event.target.closest('button');if(!b||!root.contains(b))return;
      const a=b.dataset.action;
      if(a==='take'){clear();finish(true);return}
      if(a==='leave'){clear();finish(false);return}
      if(a==='listen'){playTune();return}
      if(a==='undo'){state.selected.pop();state.text='';onChange();render('[data-action="undo"]');return}
      if(a==='reset'){state.bits=starStarts[state.round];state.hint=-1;state.text='已回到这张灯片的初始位置。';onChange();render('[data-action="reset"]');return}
      if(a==='hint'){starHint();render('[data-action="hint"]');return}
      if(b.dataset.choice===undefined || state.complete || listening)return;
      const i=Number(b.dataset.choice);
      if(id==='rose'){
        sound?.cue('light');state.selected.push(i);state.text='';
        if(state.selected.length===4){
          if(state.selected.join()===teatime[state.round].ranks.join())advance();
          else {state.selected=[];state.text='有一把椅子自己退了出来。再核对一次座次。';sound?.cue('knock',-.5)}
        }
      } else if(id==='moon'){
        sound?.note(i);
        if(i!==tunes[state.round][state.selected.length]){state.selected=[];state.text='这个音没有咬合。可以重新听一遍。'}
        else{state.selected.push(i);state.text='';if(state.selected.length===tunes[state.round].length)advance()}
      } else {sound?.note(i%4);state.bits^=starMasks[i];state.hint=-1;state.text='';if(state.bits===goal)advance()}
      onChange();
      render(state.complete?'[data-action="take"]':id==='rose'?'[data-choice]:not([disabled])':'[data-choice="'+i+'"]');
    }
    function keyChoice(e) {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || !/^[1-9]$/.test(e.key)) return;
      const button = root.querySelector('[data-choice="'+(Number(e.key)-1)+'"]:not(:disabled)');
      if (button) { e.preventDefault(); button.click(); }
    }
    root.addEventListener('click',clicked);render();
    document.addEventListener('keydown',keyChoice);
    return ()=>{clear();root.removeEventListener('click',clicked);document.removeEventListener('keydown',keyChoice)};
  }
  window.MelodyPuzzles={mount,titles,snapshot,restore,reset(){restore(null)}};
})();
