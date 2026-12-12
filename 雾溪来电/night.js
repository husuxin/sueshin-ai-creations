const cameras=[
  {place:0,area:[70,27,84,77],img:'ghost',desc:'河堤。空亭里多出一个短发女人。她没穿鞋。',tip:'河堤尽头，玻璃里有人吗？'},
  {place:1,area:[35,53,54,85],layer:'crt',desc:'十六号机亮了，屏幕里是河堤。那是唐晴每周五给妹妹留的机位。我低头一看，插头还在自己手里。',tip:'看网吧前排，谁的电脑还开着？'},
  {place:1,area:[46,32,64,76],img:'mud',desc:'从十六号机走出去一串赤脚印。刚才我明明擦过地。唐晴每个周五都开两台机，可门口的录像只拍到过她一个人。',tip:'网吧通道的地面好像湿了。'},
  {place:2,area:[11,1,30,50],layer:'pane',desc:'家属院。楼梯间的窗外映出了电话亭。小满家在六楼。',tip:'楼梯口的窗户，应该能看见对面楼才对。'},
  {place:0,area:[56,26,67,54],layer:'light',desc:'河堤。唐家两扇窗同时亮起红光。灯光里有一高一矮两个影子。小满说家里刚跳了闸。',tip:'电话亭左边，居民楼里有两盏灯。'},
  {place:2,area:[76,6,99,86],img:'open',desc:'家属院。门里有人在往外看。可小满刚刚才告诉我，她一直坐在电脑前。',tip:'看门框右边的缝。'}
];
const night=(()=>{
  const loc=['河堤公话','长桥网吧','家属院'],src=['booth','cafe','stairs'];
  function initial(){return {step:0,cam:0,reference:false,errors:0,found:false,order:[0,1,2,3,4,5]}}
  const ev=()=>cameras[run.order[run.step]];
  function feed(){
    const c=ev(),changed=!run.reference&&c.place===run.cam;
    const im=changed&&c.img||src[run.cam],layer=changed&&c.layer;
    const [x,y,x1,y1]=c.area;
    return `<div class="footage" id="footage"><img src="${pathTo(im)}" alt="${loc[run.cam]}监控" draggable="false">
      ${layer==='crt'?`<div class="crt"><img alt="" src="${pathTo('ghost')}"></div>`:layer==='light'?'<div class="glow g1"></div><div class="glow g2"></div>':layer==='pane'?`<div class="pane"><img src="${pathTo('ghost')}" alt=""></div>`:''}
      <div class="scan"></div>
      <div class="camCode">${run.reference?'基准带':`<b class="rec"></b> 回放`}　CAM ${pad(run.cam+1)}</div>
      <div class="clock">2008-11-28　${run.reference?'22:00:00':`23:${pad(42+run.step*3)}:14`}</div>
      ${run.found?`<div class="marker" style="left:${x}%;top:${y}%;width:${x1-x}%;height:${y1-y}%"></div>`:''}</div>`;
  }
  function hint(){
    modal(names[1],`<p>你是网管阿沅。对照值班时留下的基准带，找出每段录像里多出来或改变的东西。在回放画面里点它，误报三次就要重看。</p><p>数字 1 至 3 换镜头，空格切换基准画面。也可以直接点击下方按钮。</p><details><summary>本段线索</summary><p>${ev().tip}</p></details>`)
  }
  function render(){
    refreshBody('night');fx.mix(.1);
    const c=ev();
    game.innerHTML=`<section class="watch"><header><b>${icon('cam')} 长桥网吧</b><small>夜班录像室</small></header>
      <div class="watchInner">
      <div class="monitor">${feed()}</div>
      <div class="deck">
      <div class="deckTitle"><span>片段　${pad(run.step+1)} / 06</span><span>误报　${[0,1,2].map(i=>`<i class="${i<run.errors?'err':''}"></i>`).join('')}</span></div>
      <div class="strip">${loc.map((s,i)=>`<button data-act="cam${i}" ${run.found?'disabled':''} class="${run.cam===i?'active':''}"><span>0${i+1}</span>${s}</button>`).join('')}</div>
      <div class="report" role="status">${run.found?c.desc:run.reference?'正在看 22:00 的正常画面。切回录像后再点异常。':'三个镜头中有一处异常。切换镜头，点击画面里的异常位置。'}</div>
      <div class="switches">${run.found?btn('next',run.step===5?'处理录像 '+icon('right'):'下一段 '+icon('right'),'next'):btn('compare',icon('eye')+(run.reference?'切回录像':'对照基准带'),run.reference?'next':'')}${btn('journal',icon('file')+' 值班簿')}</div>
      </div></div></section>`;
    $('#footage').onclick=e=>{
      if(run.found)return;
      if(run.reference)return notice('这是基准画面。请先切回录像。');
      const box=e.currentTarget.getBoundingClientRect(),x=(e.clientX-box.left)/box.width*100,y=(e.clientY-box.top)/box.height*100,[l,t,r,b]=c.area;
      if(c.place===run.cam&&x>l&&x<r&&y>t&&y<b){
        run.found=true;fx.effect('clear');render();
        if(run.step===5){
          fx.knock(.31);fx.knock(.58);
          if(!data.soft){
            $('.camCode').textContent='● 实时画面　CAM 03';
            intrusion($('#footage'),880);
            cue(1850,()=>{if($('.camCode'))$('.camCode').textContent='回放　CAM 03'});
          }
        }
      }else{
        run.errors++;fx.effect('bad');
        if(run.errors>=3)return finish('lost');
        render();notice('这里与基准带一致。'+(run.errors===2?'再误报一次就会被替班。':'换个镜头看看。'))
      }
      record()
    };
  }
  function act(a){
    if(a==='journal')return modal('夜班值班簿',`<p>22:00　交班。所有机器断电。小满说，今晚千万别把录像传上去。昨天老周点了“协助寻人”，今天名单里就有他了。</p>`+
      run.order.slice(0,run.step+(run.found?1:0)).map((k,i)=>`<p>23:${pad(42+i*3)}　${cameras[k].desc}</p>`).join(''));
    if(a==='archive')return finish('preserved');
    if(a==='upload')return finish('lost');
    if(a==='next'&&run.found){
      if(run.step===5)return modal('资料已集齐','<p>六段录像排在一起，正好从电话亭走到小满家。一个自称老周的人发来文件请求。</p><p>“把它传上来吧。我们替你找。”</p>',btn('archive','本地刻盘','lit')+btn('upload','联网协助寻人'));
      run.step++;run.found=false;run.reference=false;
    }else if(!run.found&&/^cam[0-2]$/.test(a)){run.cam=+a[3]}
    else if(!run.found&&a==='compare'){run.reference=!run.reference}
    else return;
    fx.effect('static');render();
  }
  function key(e){
    if(e.repeat)return false;
    if(/^[1-3]$/.test(e.key)){act('cam'+(Number(e.key)-1));return true}
    if(e.code==='Space'&&!run.found){act('compare');return true}
    if(run.found&&e.key==='Enter'){act('next');return true}
    return false
  }
  return {initial,render,act,key,hint}
})();
