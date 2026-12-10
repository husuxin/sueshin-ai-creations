/* Race rules and deterministic tracks. Distances and horizontal offsets use metres. */
(() => {
  'use strict';
  const routes = {
    ski: {
      title: '北脊雪线', english: 'North Ridge', sportName: '双板滑雪', discipline: '高山绕旗',
      id: '01', length: 1080, color: '#bde9f1', keyColor: '#21667e',
      intro: '沿雪脊切出弧线，连续穿过两杆之间，把每一次换刃连成得分。',
      action: '收身', goal: '穿旗', feature: 'gate', cruise: 15, max: 25, steer: 10.7, grip: 3.5,
      jump: 5.2, medals: [550, 1150], detail: '入弯压板头，能更快切向旗门。松开方向时压板尾，能带走出弯速度。一直压着板头会损失速度。',
      layout: [
        ['gate',55,0],['gate',129,3.4],['rock',168,1],['gate',224,-3.7],['ramp',287,-1.2],['gate',353,3.9],
        ['rock',410,3.8],['gate',468,-2.6],['gate',542,4.2],['ramp',610,1.3],['gate',686,-3.8],
        ['rock',743,-2.7],['gate',802,3.7],['gate',890,-3.4],['ramp',944,-.6],['gate',1021,1.6]]
    },
    mtb: {
      title: '松针速降', english: 'Pine Run', sportName: '山地车', discipline: '林间飞坡',
      id: '02', length: 920, color: '#cedfaa', keyColor: '#4b7046',
      intro: '顺着林道找木跳台，带着速度冲出坡唇，在松针和碎石之间落稳。',
      action: '踩踏', goal: '飞坡落地', feature: 'ramp', cruise: 12, max: 22, steer: 10, grip: 5.5,
      jump: 5.6, medals: [520, 1150], detail: '对准木跳台即可飞坡，稳稳落地能提速。腾空后尽早按花式键。',
      layout: [
        ['ramp',53,0],['rock',106,1.7],['gate',151,-2],['ramp',221,3],['rock',277,-.7],['ramp',333,-3.8],
        ['gate',401,1.5],['rock',450,1.7],['ramp',510,-.5],['rock',577,-3],['gate',646,2.7],
        ['ramp',705,3.6],['rock',772,.8],['ramp',840,-2.8]]
    },
    skate: {
      title: '水泥浪场', english: 'Concrete Wave', sportName: '街式滑板', discipline: '街区磨杆',
      id: '03', length: 640, color: '#f6c2a3', keyColor: '#a34f3e',
      intro: '沿混凝土街区蹬板滑行，提前起跳，把板桥架上橙色栏杆，一路磨到末端。',
      action: '蹬地', goal: '磨杆', feature: 'rail', cruise: 8.2, max: 14, steer: 8.2, grip: 7.8,
      jump: 4.8, medals: [450, 900], detail: '正常速度在杆前约 2–5 米起跳，刹车时靠近到约 2 米。对准杆头，磨到末端得分。',
      layout: [
        ['rail',44,0],['ramp',95,2.5],['rock',139,-1.8],['rail',184,-3.2],['gate',239,1.6],
        ['rail',298,2.4],['ramp',354,.2],['rock',401,3.5],['rail',452,-2.4],['gate',509,1.5],
        ['rail',565,2.7],['ramp',609,-1.8]]
    }
  };
  const expeditions=window.ParkSports||{};
  for(const [sport,definition] of Object.entries(expeditions))routes[sport]=definition.route;
  const widths = {gate: 2.8, ramp: 1.6, rock: 1.0, rail: .72};
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  function create(sport) {
    const route = routes[sport];
    const state={sport, equipment:sport==='ski'?'skis':sport, lookYaw:0, lookPitch:0, skiLoad:0, recentCarve:0, mode:'preview', distance:0, speed:route.cruise * .7, time:0, x:0, vx:0, lean:0, air:0,
      vy:0, grounded:true, trick:0, spinTime:0, spinning:false, hit:0, busy:0,
      charging:false, charge:0, liftFrom:null, edgeTakeoff:false, airTime:0, peak:0, longestAir:0, landingImpact:0, lastLanding:null,
      score:0, goals:0, chain:0, maxChain:0, jumpSource:'', rail:null, next:0, length:route.length,
      features:route.layout.map(([type,d,x],i) => ({id:sport+i,type,d,x,w:widths[type]??2,done:false}))};
    expeditions[sport]?.init(state);return state;
  }
  function award(s, label, base, goal, emit) {
    s.chain = Math.min(5, s.chain + 1);
    s.maxChain = Math.max(s.maxChain, s.chain);
    const points = Math.round(base * (1 + (s.chain - 1) * .2));
    s.score += points;
    if (goal) s.goals++;
    emit('score', label, points);
  }
  function prepare(s) {
    if (s.mode==='running' && s.grounded && !s.rail && s.busy<=0 && !s.charging) {
      s.charge=0;s.charging=true;
    }
  }
  function release(s,emit) {
    if(!s.charging)return;
    const f=s.features[s.next],lead=f?f.d-s.distance:Infinity;
    const atLip=f?.type==='ramp'&&lead>=0&&lead<=1.8&&Math.abs(f.x-s.x)<=f.w;
    if(atLip)s.liftFrom=f.id;
    jump(s,atLip?'ramp':'manual',emit,atLip);
  }
  function jump(s, source, emit, atLip=false) {
    if (!s.grounded || s.busy > 0 || s.rail) return;
    const strength=s.charge;
    s.charging=false;s.charge=0;s.grounded=false;
    s.vy = source === 'ramp' ? (s.sport==='mtb'?8.6:7.4)+strength*(atLip?2.4:1.4) : routes[s.sport].jump+strength*2;
    s.jumpSource=source;s.edgeTakeoff=atLip&&strength>.45;
    s.air=Math.max(.025,s.air);s.peak=s.air;s.airTime=0;
    emit('jump',s.edgeTakeoff?'踩准坡唇':source==='ramp'?'飞出跳台':'',0);
  }
  function trick(s, emit) {
    if (s.grounded || s.spinning || s.rail || s.busy > 0) return;
    s.spinning = true;
    s.spinTime = 0;
    emit('spin', '', 0);
  }
  function land(s, emit) {
    const complete = s.spinning && s.spinTime >= .58;
    const ramp=s.jumpSource==='ramp', unsettled=s.spinning&&!complete;
    const crossSlope=Math.abs(s.vx)>routes[s.sport].steer*.76;
    s.landingImpact=clamp(Math.abs(s.vy)/11,.22,1);
    s.grounded=true;s.air=0;s.vy=0;
    if(s.jumpSource!=='drop'){
      s.longestAir=Math.max(s.longestAir,s.airTime);
      s.lastLanding={at:s.time,seconds:s.airTime,height:s.peak,ramp,grade:unsettled?'转体未收稳':crossSlope?'侧向落地':'顺坡落地'};
    }
    emit('touchdown','',0);
    if (unsettled) {
      s.speed *= .8; s.chain = 0; s.hit = .35;
      emit('miss', '转体未收稳', 0);
    } else if (ramp) {
      const rampGoal=s.sport==='mtb';
      const base=(complete?230:100)+(s.edgeTakeoff?45:0)+(s.airTime>1.9?20:0);
      const points=crossSlope?Math.round(base*.75):base;
      const label=(complete?'360° · ':'')+(crossSlope?'侧向着陆':s.edgeTakeoff?'精准飞坡':'飞坡落地');
      award(s,label,points,rampGoal,emit);
      if(rampGoal)s.speed+=crossSlope?.5:2.1;
    } else emit('land', complete?'平地 360°':'',0);
    s.liftFrom=null;s.edgeTakeoff=false;
    s.spinning = false; s.trick = 0; s.spinTime = 0; s.jumpSource = '';
  }
  function cross(s, f, emit) {
    f.done = true;
    if (f.id===s.liftFrom) return;
    const inside = Math.abs(s.x-f.x) <= f.w;
    const goal = routes[s.sport].feature === f.type;
    if (f.type === 'gate' && inside) award(s, '穿过旗门', 85, goal, emit);
    else if (f.type === 'ramp' && inside && s.grounded) jump(s, 'ramp', emit);
    else if (f.type === 'rock' && inside && s.air < .8) {
      s.speed = Math.max(4, s.speed * .45); s.chain = 0; s.hit = 1; s.busy = .5; s.charging=false; s.charge=0;
      emit('hit', s.sport === 'skate' ? '碰到路障' : '擦到岩石', 0);
    } else if (f.type === 'rail' && inside && !s.grounded && !s.spinning && s.air >= .12 && s.air <= 1.75) {
      s.rail = f; s.air = .65; s.vy = 0; s.x = f.x; s.vx = 0;
      emit('rail', '锁定栏杆', 0);
    } else if (goal) {
      s.chain = 0;
      emit('miss', f.type === 'gate' ? '错过旗门' : f.type === 'rail' ? '错过栏杆' : '错过跳台', 0);
    }
  }
  function step(s, input, dt, emit) {
    if (s.mode !== 'running') return;
    if(expeditions[s.sport]){expeditions[s.sport].step(s,input,dt,emit);return}
    const route = routes[s.sport], direction = Number(input.right) - Number(input.left);
    s.time += dt;
    s.landingImpact*=Math.exp(-9*dt);
    if(s.charging)s.charge=Math.min(1,s.charge+dt/.7);
    s.hit = Math.max(0, s.hit - 1.5 * dt);
    s.busy = Math.max(0, s.busy - dt);
    const steer = s.busy > 0 ? 0 : direction;
    const snowboard=s.sport==='ski' && s.equipment==='snowboard';
    s.lean += (steer - s.lean) * Math.min(1, (snowboard?5:7) * dt);
    let carvingLoad = 0;
    if (s.sport === 'ski' && !snowboard) {
      const contact = s.grounded && s.busy === 0;
      const intendedLoad = contact ? Number(!!input.tip) - Number(!!input.tail) : 0;
      s.skiLoad += (intendedLoad - s.skiLoad) * (1 - Math.exp(-8 * dt));
      carvingLoad = contact ? s.skiLoad : 0;
      const takingEdge = contact && steer !== 0 && Math.abs(s.x) < 7.6;
      const bend = takingEdge ? Math.abs(s.lean) : 0;
      s.recentCarve += (bend - s.recentCarve) * (1 - Math.exp(-(takingEdge ? 4 : 1.5) * dt));
    }
    let target = input.fast ? route.max : route.cruise;
    if (s.sport === 'mtb' && input.fast) target += 1.1 * Math.sin(s.time * 6.2);
    if (s.sport === 'skate' && input.fast) target += 1.6 * Math.sin(s.time * 4.7);
    target -= Math.max(0, carvingLoad) * 3 * Math.abs(s.lean);
    if (steer === 0) target += Math.max(0, -carvingLoad) * 6 * s.recentCarve;
    if (input.brake) target = route.cruise * .42;
    target -= Math.abs(s.lean) * (s.sport === 'ski' ? 1.9 : 1.2);
    if (Math.abs(s.x)>7.55) target *= .7;
    s.speed += (target - s.speed) * (input.brake ? 2.2 : .48) * dt;
    s.speed = Math.max(3, s.speed);
    if (!s.rail) {
      const control = s.grounded ? 1 : .42;
      const tightness = s.sport === 'ski' && input.fast ? .68 : 1;
      const edge=snowboard?s.lean:steer;
      const turnSpeed = edge * route.steer * tightness * (1 + .27 * carvingLoad);
      const wet=s.weather==='snowfall';
      const traction=wet?(s.sport==='ski'?.90:s.sport==='mtb'?.79:.83):1;
      const grip = route.grip * traction * (snowboard?.88:1 + .40 * carvingLoad);
      s.vx += (turnSpeed - s.vx) * Math.min(1, grip * control * dt);
      s.x = clamp(s.x + dt * s.vx, -8.15, 8.15);
    }
    s.distance = Math.min(route.length, s.distance + s.speed * dt);
    if (s.rail) {
      if (s.distance >= s.rail.d + 9) {
        s.rail = null; s.grounded = false; s.jumpSource = 'drop'; s.vy = .3;
        award(s, '完成磨杆', 155, true, emit);
      }
    } else if (!s.grounded) {
      s.vy -= dt * 10.8;
      s.air += s.vy * dt;
      s.airTime+=dt;s.peak=Math.max(s.peak,s.air);
      if (s.spinning) { s.spinTime += dt; s.trick = Math.min(1, s.spinTime / .58) * Math.PI * 2; }
      if (s.air <= 0) land(s, emit);
    } else {
      const f = s.features[s.next], lead = f ? f.d-s.distance : Infinity;
      s.air = f && f.type === 'ramp' && lead <= 5 && Math.abs(s.x-f.x) <= f.w ? .85 * clamp(1-lead/5,0,1) : 0;
    }
    while (s.next < s.features.length && s.features[s.next].d <= s.distance) cross(s, s.features[s.next++], emit);
    if (s.distance === route.length) {
      s.mode = 'finished'; emit('finish', '', 0);
    }
  }
  window.FallLine = {routes, create, step, jump, prepare, release, trick};
})();
