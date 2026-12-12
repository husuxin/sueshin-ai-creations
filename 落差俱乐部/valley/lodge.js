(() => {
  'use strict';
  const byId=id=>document.getElementById(id);
  const times={noon:'正午蓝天',sunset:'黄金日落',alpenglow:'蓝调粉霞',aurora:'极光午夜'};
  const weathers={clear:'晴朗',flurries:'轻雪微风',storm:'大雪浓雾',inversion:'山谷云海'};
  const gearNames={ski:'双板滑雪',bike:'山地车',skate:'街式滑板',snowboard:'单板滑雪',wingsuit:'高山翼装'};
  const recommended={free:'ski',park:'ski',speed:'ski',timber:'bike',street:'skate',flight:'wingsuit'};
  const techniques={
    wingsuit:[
      [['5'],'从峰顶、陡崖或离地 3 米以上展翼。'],
      [['W','S'],'W 俯冲积攒空速，S 拉起，用速度换高度。'],
      [['A','D'],'倾翼转向。高速在离坡、岩壁或树冠 2–8 米内掠过可连续得分。'],
      [['1–4'],'空中收翼换装，保留当前飞行速度着陆。']
    ],
    snowboard:[
      [['A','D'],'切换脚尖刃、脚跟刃。深粉雪上逐渐压刃，让板尾漂移。'],
      [['W','Shift'],'按 W 在缓坡移重提速，Shift 横板制动。'],
      [['空格'],'蓄力后在雪槽唇或跳台松开。W / S 控制空翻。'],
      [['X'],'腾空后按 X 抓板。单按做 Indy，后手抓脚尖刃。配 W / S 抓板头或尾，配 A 做 Melon，配 D 做 Method。'],
      [['A','D'],'落在雪箱或铁杆顶面可横磨，左右微调平衡。']
    ],
    ski:[
      [['A','D'],'左右压刃转向，快速换刃时内侧点杖。'],
      [['W','S'],'调整前后重心。按住 W，低速撑杖、高速收身。'],
      [['Shift'],'横板搓雪制动。'],
      [['空格'],'长按预压，在坡唇松开起跳。'],
      [['X'],'只按 X 做 Indy，后手抓脚边板刃，松开收手。配 W / S 抓板头、板尾，配 A / D 做 Mute、Method。'],
      [['A','D'],'空中转体 180° 可反脚着陆。反脚起跳并收稳享 ×1.5。侧板落上雪杆或箱子可磨行。']
    ],
    bike:[
      [['A','D'],'左右压弯，转向时留出出弯空间。'],
      [['W'],'踩踏加速，松开后沿当前惯性滑行。'],
      [['Shift'],'减速，前叉随制动受力下沉。'],
      [['空格'],'进坡前压车，坡唇松开，用避震回弹提速。'],
      [['X'],'单按或配 D 甩尾。配 W 转把、S 做 Superman、A 做 Toboggan。'],
      [['S'],'干净落地后按住，抬前轮做 Manual。A / D 微调平衡。']
    ],
    skate:[
      [['A','D'],'倾斜板面转向，磨杆时左右微调平衡。'],
      [['W'],'反复蹬地，积攒进碗池或上杆所需的速度。'],
      [['Shift'],'降速调整进杆角度。'],
      [['空格'],'按住蓄力，松开做 Ollie；对准杆头起跳可接磨杆。'],
      [['X'],'单按或配 D 做 Kickflip。配 A 做 Heelflip，W 做 360 Flip，S 做 Pop Shuvit。'],
      [['S'],'落地瞬间轻点，翘起板头做 Manual。左右纠平，再接下一根杆。']
    ]
  };

  function choice(title,options,field){
    const label=document.createElement('label'),name=document.createElement('span'),select=document.createElement('select');
    label.className='summit-choice';name.textContent=title;select.dataset.field=field;
    for(const [value,text] of Object.entries(options))select.add(new Option(text,value));
    label.append(name,select);return label;
  }
  function conditionsForm(root){
    const time=choice('时段',times,'time'),weather=choice('天气',weathers,'weather');
    const automatic=document.createElement('label'),input=document.createElement('input');
    input.type='checkbox';input.dataset.field='dynamic';automatic.className='day-auto';
    automatic.append(input,document.createTextNode('时间流逝'));root.append(time,weather,automatic);
    return {root,time:time.querySelector('select'),weather:weather.querySelector('select'),dynamic:input};
  }

  // Draw a small altitude profile using real points along the run. The street
  // line is level enough that a plan of its actual yard rail is more legible.
  function drawLine(canvas,points,active,colour,id){
    if(!points?.length)return;
    const w=124,h=60,ctx=canvas.getContext('2d');canvas.width=w;canvas.height=h;
    const terrain=globalThis.ValleyTerrain,height=terrain.getHeight;
    const ink=active?'#33565b':colour;
    if(id==='street'&&terrain.park){
      // The long axis of the yard runs across this compact plan.
      const project=p=>[6+(-706-p.z)*.62,55-(p.x-4)*.22];
      for(const bowl of [terrain.park.bowl,terrain.park.secondBowl]){
      const centre=project(bowl);
      ctx.strokeStyle=ink;ctx.lineWidth=1.5;ctx.beginPath();
      ctx.ellipse(centre[0],centre[1],bowl.rz*.62,bowl.rx*.22,-.10,0,Math.PI*2);ctx.stroke();}
      ctx.lineWidth=2;
      for(const rail of terrain.park.rails){
        ctx.beginPath();
        for(let i=0;i<=12;i++){
          const [x,y]=project(rail.sample(i/12));if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);
        }
        ctx.stroke();
      }
      return;
    }
    let distance=0;const samples=[];
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i],len=Math.hypot(b.x-a.x,b.z-a.z);
      const n=Math.max(1,Math.ceil(len/8));
      for(let j=0;j<=n;j++){
        if(i>1&&!j)continue;
        const t=j/n,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
        samples.push({d:distance+len*t,y:height(x,z)});
      }
      distance+=len;
    }
    if(samples.length<2||!distance)return;
    const heights=samples.map(p=>p.y),lo=Math.min(...heights),hi=Math.max(...heights);
    const line=samples.map(p=>[4+(w-8)*p.d/distance,8+(hi-p.y)/Math.max(hi-lo,2)*(h-18)]);
    ctx.beginPath();line.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
    ctx.strokeStyle=ink;ctx.lineWidth=2.6;ctx.stroke();
    ctx.lineTo(w-4,h-1);ctx.lineTo(4,h-1);ctx.closePath();
    ctx.fillStyle=active?'#34596218':'#c6e1d814';ctx.fill();
    const [ax,ay]=line[0];ctx.fillStyle=active?'#2e5859':colour;
    ctx.beginPath();ctx.arc(ax,ay,3.3,0,Math.PI*2);ctx.fill();
  }

  function create(actions){
    const lodge=byId('summit-lodge'),guide=byId('guide-book'),gearSelect=byId('summit-gear');
    const guideSports=guide.querySelector('.guide-sports'),tabs=guide.querySelector('.guide-tabs');
    const buttons=Array.from(lodge.querySelectorAll('[data-mode]'));
    const forms=Array.from(document.querySelectorAll('[data-conditions]'),conditionsForm);
    const startButton=byId('summit-start'),resumeButton=byId('summit-resume');
    let mode='free',gear='ski',guideGear='ski',returnFocus=null;
    const paths=new Map((actions.routes||[]).map(route=>[route.id,[route.spawn,...route.points]]));
    const terrain=globalThis.ValleyTerrain;
    paths.set('timber',paths.get('longwood'));
    if(terrain){
      const start=terrain.peaks[0],bowl=terrain.park.bowl;
      const free=[start,...terrain.trails[0].points.slice(1),...terrain.park.forestGuide,...terrain.park.guide,bowl];paths.set('free',free);
    }

    const brief=byId('summit-brief');
    const intros={
      free:'按住 W 出发，A / D 转向，空格蓄力跳跃',
      park:'在两座桌台上起跳，空中按 X，落地前松开',
      speed:'穿过全部旗门，挑战最快用时',
      timber:'沿栈桥过弯，连续越过两座木跳台',
      street:'过起点后蹬地加速，起跳翻板或磨杆',
      flight:'穿过峡谷风标，从索道下方冲线'
    };
    function paintModes(){
      brief.textContent=intros[mode];
      for(const button of buttons){
        const id=button.dataset.mode,active=id===mode;
        if(button.dataset.painted===String(active))continue;
        button.dataset.painted=String(active);button.setAttribute('aria-pressed',String(active));
        const canvas=button.querySelector('canvas');
        drawLine(canvas,paths.get(id),active,getComputedStyle(button).getPropertyValue('--route-ink').trim()||'#adcec5',id);
      }
    }
    function equipment(next){
      if(!Object.hasOwn(gearNames,next))return;
      gear=next;gearSelect.value=gear;
    }
    function chooseGear(next){
      equipment(next);
      if(gear==='wingsuit')mode='flight';
      else if(gear==='bike')mode='timber';
      else if(gear==='skate')mode='street';
      else if(!['park','speed'].includes(mode))mode='free';
      paintModes();actions.equip(gear);
    }
    function selectMode(next){
      mode=next;paintModes();
      if((gear==='ski'||gear==='snowboard')&&['free','park','speed'].includes(mode))return;
      if(gear!==recommended[mode]){
        equipment(recommended[mode]);actions.equip(gear);
      }
    }
    for(const button of buttons)button.addEventListener('click',()=>selectMode(button.dataset.mode));
    gearSelect.addEventListener('change',()=>chooseGear(gearSelect.value));
    const depart=()=>{if(!lodge.hidden&&!guide.open)actions.start(mode,gear)};
    startButton.onclick=depart;resumeButton.onclick=()=>actions.resume();
    byId('summit-home').onclick=()=>actions.home();
    function settings(time,weather,dynamic){
      for(const form of forms){
        if(form.time.value!==time)form.time.value=time;
        if(form.weather.value!==weather)form.weather.value=weather;
        form.dynamic.checked=!!dynamic;
      }
    }
    for(const form of forms)form.root.addEventListener('change',()=>{
      const t=form.time.value,w=form.weather.value,d=form.dynamic.checked;
      settings(t,w,d);actions.conditions(t,w,d);
    });

    const panels=new Map(),guideTabs=new Map();
    function selectGuide(next){
      guideGear=next;
      for(const [id,panel] of panels){
        const active=id===guideGear;panel.classList.toggle('chosen',active);
        guideTabs.get(id).setAttribute('aria-pressed',String(active));
      }
    }
    Object.entries(gearNames).forEach(([id,title],i)=>{
      const tab=document.createElement('button'),panel=document.createElement('article');
      tab.type='button';tab.textContent=title;tab.onclick=()=>selectGuide(id);tabs.append(tab);guideTabs.set(id,tab);
      panel.className='guide-sport';panels.set(id,panel);
      const photo=document.createElement('div'),heading=document.createElement('h3'),list=document.createElement('dl');
      photo.className='guide-photo';if(i<3)photo.style.backgroundPosition=(i*50)+'% 55%';
      else photo.classList.add('guide-'+id);photo.setAttribute('aria-hidden','true');
      heading.textContent=title;
      for(const [keys,description] of techniques[id]){
        const row=document.createElement('div'),keyGroup=document.createElement('dt'),action=document.createElement('dd');
        for(const key of keys){const k=document.createElement('kbd');k.textContent=key;keyGroup.append(k)}
        action.textContent=description;row.append(keyGroup,action);list.append(row);
      }
      panel.append(photo,heading,list);guideSports.append(panel);
    });
    function closeGuide(){
      if(!guide.open)return;
      guide.close();actions.guide(false);
      if(returnFocus?.isConnected&&returnFocus.getClientRects().length)returnFocus.focus({preventScroll:true});
      returnFocus=null;
    }
    function toggleGuide(event){
      if(guide.open){closeGuide();return}
      returnFocus=event?.detail>0&&event.currentTarget?.id==='guide-control'?byId('slope'):document.activeElement;
      selectGuide(gear);
      actions.guide(true);guide.showModal();byId('guide-close').focus({preventScroll:true});
    }
    guide.addEventListener('cancel',event=>{event.preventDefault();closeGuide()});
    guide.addEventListener('click',event=>{
      if(event.target!==guide)return;
      const rect=guide.getBoundingClientRect();
      if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)closeGuide();
    });
    byId('guide-close').onclick=closeGuide;
    for(const button of document.querySelectorAll('[data-open-guide]'))button.onclick=toggleGuide;
    function show(nextMode='free',nextGear='ski',canResume=false){
      mode=Object.hasOwn(recommended,nextMode)?nextMode:'free';
      equipment(nextGear);lodge.hidden=false;resumeButton.hidden=!canResume;
      startButton.querySelector('span').textContent=canResume?'重新出发':'出发';
      paintModes();
    }
    function hide(){closeGuide();lodge.hidden=true}
    settings('noon','clear',false);
    return {show,hide,settings,equipment,chooseGear,depart,toggleGuide,closeGuide,get guideOpen(){return guide.open}};
  }
  globalThis.ValleyLodge={create};
})();
