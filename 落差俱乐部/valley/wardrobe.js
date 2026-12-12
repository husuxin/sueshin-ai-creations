// The wardrobe listens to the race judge. Browsing a finish, replay or fitting never advances a milestone.
(() => {
  'use strict';
  const storageKey='sueshin.valley.wardrobe.v1';
  const defaults=Object.freeze({outfit:'altai',ski:'pine',bike:'copper',skate:'sawmill',snowboard:'ibex',accessory:true});
  function item(id,name,detail,colors,goal=null){return Object.freeze({id,name,detail,colors:colors.split(' '),goal})}
  const catalog={
    outfit:[
      item('altai','阿勒泰山系硬壳','陶土棕与深松绿拼接硬壳，磨砂白盔搭配冰蓝电镀雪镜。','#92583f #263e35 #e9e9dd #84bdcd'),
      item('street','街头工装叠穿','卡其工装马甲罩在灰绿卫衣外，针织帽配运动镜和防风围脖。','#a79772 #657469 #414940'),
      item('retro','复古 90s 雪场撞色','靛蓝、暖杏与酒红沿宽版衣身交错，雪镜泛出琥珀金。','#41466e #e2ad7d #853d53','descent3000'),
      item('obsidian','黑曜石夜滑职业服','黑色碳纤软壳，青金滚边在暗处微微发光。','#1a2025 #31383c #70bcb1 #b49c6b','midnight'),
      item('club','山顶俱乐部限定款','象牙白机能雪服配复古护耳，头盔两侧的护耳可独立收起。','#e8e4d6 #a9a48e #405550','flipGrab')
    ],
    ski:[
      item('pine','经典松绿金边','深松绿板面沿板刃压入一圈暖金细线。','#263e33 #c5ac70'),
      item('walnut','胡桃木山峰线','胡桃木纵纹上叠着细山峰线，保留自然木色。','#523724 #976e49 #d6ba83','descent1000'),
      item('glacier','冰川青竞技板','冰青色板面覆有低粗糙度冰壳光泽。','#89cad3 #d7efed #377783','air600'),
      item('carbon','黑金编织双翘板','黑色碳纤交错编织，金色线条勾勒双翘轮廓。','#232628 #464749 #c8a966','flipGrab')
    ],
    bike:[
      item('copper','工业赤铜','温暖赤铜色车架配深色胎面与接头。','#aa6247 #543a31 #292e2c'),
      item('alloy','生铝拉丝与黄边胎','拉丝银铝车架配复古黄边外胎。','#bcc3c4 #bb935f #393b39','forestOne'),
      item('carbon','黑碳金叉','哑光碳纤车架配金色前叉内管。','#24282b #494b49 #d1ac62','forestTwo'),
      item('tundra','苔原林道','苔原军绿与深橄榄色分区涂装。','#667158 #899071 #39493c','descent1000')
    ],
    skate:[
      item('sawmill','锯木场绿底橙纹','森林绿板底叠着木场橙纹，砂纸裁口露出板芯。','#315746 #db8549 #d4be8d'),
      item('contour','等高线版画滑板','单色等高线版画环绕板底，配奶油白轮。','#26474b #dbd9c8 #efe5c8','park600'),
      item('checker','复古棋盘滑板','复古棋盘与拼色色块切开板底，配琥珀轮。','#d29370 #445b79 #dfb066','air600'),
      item('sticker','俱乐部贴纸滑板','俱乐部徽章与山地贴纸层叠，配薄荷绿轮。','#d7d1b9 #47675c #a2d9b9 #ba654e','streetFour')
    ],
    snowboard:[
      item('ibex','赭岩 · 北山羊','赤砂色版画与一对弯曲的山羊角。','#ac583c #eee0b9 #263936'),
      item('tide','潮线 · 冰川蓝','海蓝田野上流过层层雪浪。','#295365 #90d7d6 #e3e7cc','descent1000'),
      item('eclipse','蚀日 · 黑金','圆形金箔日轮横跨墨黑板腰。','#252e35 #dab979 #aa6750','air600'),
      item('birch','白桦 · 林地','白桦林的剪影沿象牙白板面延伸。','#ddd9bb #365b55 #8e513e','midnight')
    ]
  };
  const goals={
    descent1000:{stat:'descent',target:1000,title:'自由滑行累计下降 1,000 米',caption:'累计落差',unit:' m'},
    descent3000:{stat:'descent',target:3000,title:'自由滑行累计下降 3,000 米',caption:'累计落差',unit:' m'},
    air600:{stat:'airBest',target:601,title:'单次空中花式落地得分超过 600',caption:'单跳最高',unit:' 分'},
    flipGrab:{stat:'flipGrab',target:1,title:'双板完成一次空翻抓板并干净落地',caption:'空翻抓板',unit:' 次'},
    midnight:{stat:'midnight',target:1,title:'在极光午夜冲过任一挑战终点',caption:'午夜完赛',unit:' 次'},
    forestOne:{stat:'forestCount',target:1,title:'完成栈桥长林线或林道至镇口计时赛',caption:'森林线路',unit:' 条'},
    forestTwo:{stat:'forestCount',target:2,title:'分别完成栈桥长林线和林道至镇口',caption:'不同森林线路',unit:' 条'},
    park600:{stat:'parkBest',target:600,title:'在雪脊双台或站前街式线取得 600 分',caption:'技巧线最高',unit:' 分'},
    streetFour:{stat:'streetChain',target:4,title:'滑板在同一连击中完成 Manual 和磨杆，达到 ×4',caption:'组合最高倍率',unit:''}
  };
  const categories=Object.keys(catalog);
  const allGoals=Object.keys(goals);
  const forestBits={timber:1,longwood:2};
  function freshStats(){return {descent:0,airBest:0,flipGrab:0,midnight:0,forestMask:0,parkBest:0,streetChain:0}}
  function find(category,id){return Object.hasOwn(catalog,category)?catalog[category].find(x=>x.id===id):null}
  function value(stats,goal){
    if(goal.stat==='forestCount')return Number(!!(stats.forestMask&1))+Number(!!(stats.forestMask&2));
    return stats[goal.stat];
  }
  function unlocked(stats,entry){return !!entry&&(!entry.goal||value(stats,goals[entry.goal])>=goals[entry.goal].target)}
  function read(store){
    try{
      const data=JSON.parse(store?.getItem(storageKey)||'null');
      return data?.version===1&&data.stats&&typeof data.stats==='object'?data:null;
    }catch{return null}
  }
  function mergeStats(stats,other){
    if(!other)return;
    for(const k of Object.keys(stats)){
      const n=other[k];
      if(k==='descent'||!Number.isSafeInteger(n)||n<0)continue;
      if(k==='forestMask')stats[k]|=n&3;
      else stats[k]=Math.max(stats[k],n);
    }
  }
  function descentOf(data){
    const n=data?.stats?.descent;
    return Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER?n:0;
  }
  function create({game,storage,liveTime=()=>'',onUnlock=()=>{}}={}){
    let store=storage;
    if(storage===undefined){try{store=globalThis.localStorage}catch{}}
    const stats=freshStats(),equipped={...defaults},openGoals=new Set();
    let pendingSelection=null;
    let savedDescent=0,unsavedDescent=0,elapsed=0,lowestY=null,chainKinds=0,dirty=false;
    function sync(data,selection){
      if(!data)return;
      savedDescent=Math.max(savedDescent,descentOf(data));stats.descent=savedDescent+unsavedDescent;
      mergeStats(stats,data.stats);
      if(!selection||!data.equipped)return;
      for(const category of categories){
        const candidate=data.equipped[category];
        if(unlocked(stats,find(category,candidate)))equipped[category]=candidate;
      }
      if(typeof data.equipped.accessory==='boolean')equipped.accessory=data.equipped.accessory;
    }
    function flush(selection){
      if(selection)pendingSelection={...pendingSelection,...selection};
      if(!dirty&&!pendingSelection)return;
      sync(read(store),true);
      if(pendingSelection)Object.assign(equipped,pendingSelection);
      try{
        if(!store)return;
        store.setItem(storageKey,JSON.stringify({version:1,stats,equipped}));
        savedDescent=stats.descent;unsavedDescent=0;dirty=false;pendingSelection=null;
      }catch{/* Earned progress and equipped gear stay available in this session. */}
    }
    function notify(announce){
      const opened=[];
      for(const id of allGoals){
        if(!openGoals.has(id)&&value(stats,goals[id])>=goals[id].target){openGoals.add(id);opened.push(id)}
      }
      if(!opened.length||!announce)return;
      flush();
      for(const category of categories){
        for(const entry of catalog[category])if(opened.includes(entry.goal))onUnlock(entry,category);
      }
    }
    function improve(stat,n){
      if(Number.isFinite(n)&&n>stats[stat]){stats[stat]=n;dirty=true;return true}
      return false;
    }
    function creditRoute(route,points){
      const bit=Object.hasOwn(forestBits,route.id)?forestBits[route.id]:0;
      if(bit&&!(stats.forestMask&bit)){stats.forestMask|=bit;dirty=true}
      if(route.kind==='tricks')improve('parkBest',points);
    }
    sync(read(store),true);
    // A validated old ghost certifies its finish and route score. It does not store
    // free-roam drop, the weather at its finish, or its banked single-jump scores.
    for(const route of game?.routes||[]){
      const best=game.best(route.id);
      if(best)creditRoute(route,best.points);
    }
    notify(false);flush();
    function reset(s){lowestY=s.grounded?s.position.y:null;chainKinds=0}
    function breakChain(){chainKinds=0}
    function finish(route,points){
      creditRoute(route,points);
      if(liveTime()==='aurora')improve('midnight',1);
      notify(true);flush();
    }
    function award(s,kind,combo,airPoints,cleanAirEvent){
      let changed=improve('airBest',airPoints);
      if(cleanAirEvent&&s.gear==='ski'&&s.lastFlipTurns>=1&&s.lastGrabId>=1&&s.lastGrabId<=5){
        changed=improve('flipGrab',1)||changed;
      }
      if(s.gear==='skate'&&combo>0){
        if(kind==='manual')chainKinds|=1;
        if(kind==='grind')chainKinds|=2;
        if(chainKinds===3)changed=improve('streetChain',combo)||changed;
      }else breakChain();
      if(changed){notify(true);flush()}
    }
    function travel(s,dt,free){
      if(s.gear!=='skate')chainKinds=0;
      const y=s.position.y;
      if(!free)lowestY=null;
      else if((s.grounded||s.grinding)&&Number.isFinite(y)){
        // Only new low points on this uninterrupted free ride count. A flatground
        // jump or an oscillating manual cannot manufacture cumulative elevation.
        if(lowestY!==null&&y<lowestY){
          const before=stats.descent;
          unsavedDescent+=lowestY-y;stats.descent=savedDescent+unsavedDescent;dirty=true;
          if((before<1000&&stats.descent>=1000)||(before<3000&&stats.descent>=3000))notify(true);
        }
        lowestY=lowestY===null?y:Math.min(lowestY,y);
      }
      elapsed+=dt;if(elapsed>=8){elapsed=0;flush()}
    }
    game?.observeProgress({reset,breakChain,finish,award,travel});
    function status(category,id){
      const entry=find(category,id),goal=entry&&goals[entry.goal];
      if(!goal)return {unlocked:!!entry,condition:entry?'默认开放':'',current:entry?1:0,target:1,progress:entry?1:0,label:entry?'默认开放':''};
      const current=Math.min(goal.target,Math.floor(value(stats,goal))),target=goal.target;
      const ratio=current.toLocaleString('zh-CN')+' / '+target.toLocaleString('zh-CN')+goal.unit;
      return {unlocked:current>=target,condition:goal.title,current,target,progress:current/target,label:goal.caption+' '+ratio};
    }
    function preview(category,id){return find(category,id)?{...equipped,[category]:id}:{...equipped}}
    function equip(category,id){
      if(!unlocked(stats,find(category,id)))return false;
      flush({[category]:id});return true;
    }
    function setAccessory(on){
      if(!unlocked(stats,find('outfit','club')))return false;
      flush({accessory:!!on});return true;
    }
    return {get equipped(){return {...equipped}},status,preview,equip,setAccessory,flush:()=>flush()};
  }
  globalThis.ValleyWardrobe={catalog,defaults,storageKey,create};
})();
