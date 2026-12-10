(() => {
  'use strict';

  const themes = {
    ski: {
      sky: ['#398ebc', '#b8e4ea', '#f0e7cc'], haze: '#e3edf0', sun: '#fff0c6',
      peaks: ['#9bbacf', '#6f90ab', '#496b85'], ice: ['#eff7f4', '#bad5de', '#91b3c5'],
      ground: '#adc8d4', track: ['#e0ebed', '#e5eeed'], edge: '#c7dce3',
      trees: ['#234b5c', '#386a73', '#678e96'], stripe: '#f28346'
    },
    mtb: {
      sky: ['#629eb3', '#d7e9d9', '#f4e0b2'], haze: '#c5d2b4', sun: '#ffe8aa',
      peaks: ['#9ab9ad', '#688e83', '#466e68'], ice: ['#d4dac1', '#9fac92', '#7b9784'],
      ground: '#7b9355', track: ['#c59e70', '#c9a275'], edge: '#9d955e',
      trees: ['#204f47', '#356853', '#588160'], stripe: '#ddeb66'
    },
    skate: {
      sky: ['#7391af', '#e4c6ac', '#f0c49c'], haze: '#d7bcac', sun: '#ffe4a6',
      peaks: ['#bcabb1', '#9a939f', '#7d8494'], ice: ['#cfc0bb', '#b5a6a6', '#9593a0'],
      ground: '#99a0a3', track: ['#d8d1c3', '#d9d2c5'], edge: '#b4b2af',
      trees: ['#314c58', '#496877', '#6a828b'], stripe: '#eb713d'
    }
  };
  const nightSnow = {
    sky: ['#10132f','#253c61','#586a84'], haze: '#657d9a', sun: '#e0ebec',
    peaks: ['#415779','#354764','#293d58'], ice: ['#8facc2','#738eac','#57758e'],
    ground: '#4b627b', track: ['#7087a0','#738aa4'], edge: '#627a93',
    trees: ['#182e42','#243e50','#3c596b'], stripe: '#ffb65e'
  };
  const skiThemes = {
    day:themes.ski,night:nightSnow,
    sunset:{...themes.ski,sky:['#615d92','#e08c82','#ffe5ae'],sun:'#fff3be',
      peaks:['#a998ad','#96859d','#6a7287'],ice:['#ffe4bc','#ffd3ae','#d6aeb0'],
      ground:'#b3a6b0',track:['#f4ddd0','#f5e1d4'],edge:'#d4bfbf',
      trees:['#374559','#4f5965','#758383']},
    bluehour:{...themes.ski,sky:['#202f56','#62779b','#e4acb4'],sun:'#efdfd0',
      peaks:['#8c93ae','#6d7d9d','#4e6483'],ice:['#ded7e0','#b9bdce','#93a6bc'],
      ground:'#8b9fb6',track:['#c7cbd7','#cbd0dc'],edge:'#a9b8c9',
      trees:['#253e53','#375468','#59788a']}
  };

  function polygon(ctx, fill, coords) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(coords[0][0], coords[0][1]);
    for (let i = 1; i < coords.length; i++) ctx.lineTo(coords[i][0], coords[i][1]);
    ctx.closePath();
    ctx.fill();
  }

  function line(ctx, color, width, points) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(points[0][0], points[0][1]);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
    ctx.stroke();
  }

  function ellipse(ctx, color, x, y, rx, ry, angle = 0) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, angle, 0, Math.PI * 2);
    ctx.fill();
  }

  function random(seed) {
    const n = Math.sin(seed * 71.027 + 4.082) * 43657.384;
    return n - Math.floor(n);
  }

  function polarSky(ctx,w,horizon) {
    const count = Math.max(55,Math.round(w*.12));
    for(let i=0;i<count;i++) {
      const x=random(i+19)*w, y=random(i+729)*horizon*.71;
      const radius=.35+.73*random(i+675);
      ellipse(ctx,'rgba(225,237,250,'+(.31+.57*random(i+421))+')',x,y,radius,radius);
    }
    // Vertical strips give each curtain a darker folded side and a soft upper edge.
    for (let ribbon=0;ribbon<2;ribbon++) {
      const step = Math.max(2,w/280);
      const color = ribbon ? '153,168,231' : '102,220,194';
      for(let x=0;x<w;x+=step) {
        const t=x/w, angle=t*7.3+ribbon*2;
        const wave=.37-.13*Math.sin(angle)-.049*Math.cos(t*14.7+ribbon);
        const y=horizon*wave, height=horizon*(.15+.07*(1+Math.cos(t*9.3+ribbon)));
        const fold=.48+.38*Math.pow(.5+.5*Math.sin(t*107+1.35*Math.sin(t*18)),2);
        const alpha=Math.max(.02,Math.sin(Math.PI*t)*fold)*(ribbon?.23:.66);
        const light=ctx.createLinearGradient(0,y-height,0,y+height*.20);
        light.addColorStop(0,'rgba('+color+',0)');
        light.addColorStop(.64,'rgba('+color+','+(alpha*.38)+')');
        light.addColorStop(.84,'rgba('+color+','+alpha+')');
        light.addColorStop(1,'rgba('+color+',0)');
        ctx.fillStyle=light;
        ctx.fillRect(x,y-height,step+.15,height*1.20);
      }
    }
  }

  // The far ridges share a skyline, but each visible rock face has its own ridge line.
  function backdrop(ctx, w, h, horizon, sport, light, weather) {
    const t = sport==='ski' ? skiThemes[light] : themes[sport], night=light==='night';
    const sky = ctx.createLinearGradient(0, 0, 0, horizon * 1.32);
    (light==='day'?t.sky:skiThemes[light].sky).forEach((color,i)=>sky.addColorStop(i/2,color));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    if (night&&sport==='ski') polarSky(ctx,w,horizon);
    if (light==='bluehour') {
      for(let i=0;i<48;i++)ellipse(ctx,'rgba(235,236,246,.57)',w*random(i+317),horizon*.37*random(i+611),.55,.55);
    }
    const sunX=w*(light==='sunset'?.61:.74), sunY=horizon*(night?.25:light==='sunset'?.63:light==='bluehour'?.58:.39);
    const sunRadius = Math.max(night?4:10, h * (night?.012:light==='bluehour'?.021:.044));
    const glow = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, sunRadius * 4);
    glow.addColorStop(0, night ? 'rgba(207,231,242,.3)' : 'rgba(255,238,184,.55)');
    glow.addColorStop(1, night ? 'rgba(207,231,242,0)' : 'rgba(255,231,183,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(sunX - sunRadius * 4, sunY - sunRadius * 4, sunRadius * 8, sunRadius * 8);
    ellipse(ctx, t.sun, sunX, sunY, sunRadius, sunRadius);
    if(sport==='ski' && (light==='sunset'||light==='bluehour'||weather==='snowfall')) {
      for(let i=0;i<17;i++){
        const x=w*random(i+176),y=horizon*(.08+.78*random(i+454));
        const tint=light==='sunset'?'rgba(255,218,195,.21)':light==='night'?'rgba(107,127,157,.15)':'rgba(206,213,226,.24)';
        ellipse(ctx,tint,x,y,w*(.035+.16*random(i+491)),horizon*(.006+.015*random(i+341)),-.025);
      }
    }

    for (let band = 0; band < 3; band++) {
      const step = Math.max(48, w * (.115 + band * .042));
      const baseline = horizon * (1.13 + band * .08);
      const minY = horizon * (.47 + band * .075);
      const ridge = [];
      const seed = sport === 'mtb' ? 30 : sport === 'skate' ? 60 : 0;
      for (let k = -2; k <= Math.ceil(w / step) + 2; k++) {
        const noise = random(k + 45 + band * 21 + seed);
        const x = (k + .14 + .29 * noise) * step;
        const y = minY + horizon * (.47 - .08 * band) * random(k + band * 115 + 93 + seed);
        ridge.push([x, y], [x + step * .38, y + horizon * (.12 + .16 * noise)]);
      }
      polygon(ctx, t.peaks[band], [...ridge, [w + 2 * step, baseline], [-2 * step, baseline]]);
      for (let i = 2; i < ridge.length - 1; i += 2) {
        const [x, y] = ridge[i], [left, ly] = ridge[i - 1], [right, ry] = ridge[i + 1];
        const depth = baseline - y;
        const edge = [x + .04 * step, y + depth * .38];
        polygon(ctx, t.ice[band], [[left, ly], [x, y], [right, ry],
          [x + .15 * step, y + depth * .21], edge, [x - .06 * step, y + depth * .19],
          [x - .17 * step, y + depth * .33], [x - .15 * step, y + depth * .17]]);
        polygon(ctx, 'rgba(34,62,80,.14)', [[x,y],[right,ry],[right+.2*step,baseline],edge]);
      }
    }

    if (sport === 'skate') {
      for (let k = 0; k < 36; k++) {
        const bw = w * (.018 + random(k + 18) * .041), bh = h * (.022 + .10 * random(k + 6));
        const x = w * k / 34, y = horizon * 1.065 - bh;
        ctx.fillStyle = k % 3 ? '#838d9a' : '#a79d9f';
        ctx.fillRect(x, y, bw, bh);
        ctx.fillStyle = '#cbbeb4';
        ctx.fillRect(x, y, bw * .19, bh);
        if (k % 5 === 0) {
          ctx.fillStyle = '#79838e';
          ctx.fillRect(x + bw * .67, y - bh * .17, bw * .08, bh * .17);
        }
      }
    }
    const mist = ctx.createLinearGradient(0, horizon * .76, 0, horizon * 1.13);
    mist.addColorStop(0, 'rgba(249,244,221,0)');
    mist.addColorStop(1, night ? 'rgba(125,152,184,.19)' : 'rgba(249,244,221,.40)');
    ctx.fillStyle = mist;
    ctx.fillRect(0, horizon*.76, w, horizon*.40);
  }

  function fir(ctx, x, y, unit, sport, light) {
    const t = sport==='ski' ? skiThemes[light] : themes[sport], snow = sport === 'ski';
    ellipse(ctx, snow ? 'rgba(71,102,119,.19)' : 'rgba(44,72,49,.19)',
      x-unit*.14,y+unit*.009,unit*.23,unit*.044,-.12);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit, unit);
    polygon(ctx, '#584c42', [[-.050,0],[.055,0],[.035,-.48],[-.035,-.48]]);
    for (let layer = 0; layer < 3; layer++) {
      const tip = -.69 - layer*.155, base = -.11 - layer*.235, radius = .265 - layer*.052;
      polygon(ctx, t.trees[layer % 2], [[.011,tip],[radius,base-.034],[.095,base-.015],
        [.03,base+.019],[-radius,base+.012],[-radius*.66,base-.105]]);
      polygon(ctx, snow ? t.ice[1] : t.trees[2], [[.011,tip],[-radius,base+.012],
        [-radius*.57,base-.054],[-radius*.33,base-.05],[.015,tip+.108],[radius*.34,tip+.162]]);
    }
    ctx.restore();
  }

  function cityProp(ctx, x, y, unit, index, side) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(unit * side, unit);
    if (index % 4 === 0) {
      line(ctx, '#435661', .085, [[0,0],[0,-1.9],[-.32,-2.05],[-.57,-2.05]]);
      line(ctx, '#fff0bd', .07, [[-.32,-2.05],[-.57,-2.05]]);
    } else {
      const h = .72 + random(index) * 1.0;
      polygon(ctx, '#857d81', [[0,0],[0,-h],[.92,-h],[.92,0]]);
      polygon(ctx, '#beaca4', [[0,-h],[.32,-h-.19],[1.18,-h-.19],[.92,-h]]);
      polygon(ctx, '#a08c87', [[.92,0],[.92,-h],[1.18,-h-.19],[1.18,-.17]]);
      for (let i = 0; i < 3; i++) {
        ctx.fillStyle = i === 1 ? '#c5ac96' : '#506672';
        ctx.fillRect(.10+i*.26, -.75*h, .14, .23*h);
      }
      line(ctx, '#e18152', .04, [[0,-.14],[.92,-.14]]);
    }
    ctx.restore();
  }

  function rock(ctx, x, y, radius, sport) {
    const tint = sport === 'ski' ? '#e8efeb' : sport === 'mtb' ? '#ab9e7e' : '#dd9869';
    polygon(ctx, '#68716f', [[x-radius,y],[x-radius*.76,y-radius*.66],
      [x-radius*.18,y-radius*.95],[x+radius*.45,y-radius*.82],[x+radius,y-radius*.08],[x+radius*.47,y+radius*.04]]);
    polygon(ctx, tint, [[x-radius*.76,y-radius*.66],[x-radius*.18,y-radius*.95],
      [x+radius*.45,y-radius*.82],[x+radius*.24,y-radius*.46],[x-radius*.17,y-radius*.65]]);
    polygon(ctx, '#829090', [[x+radius*.24,y-radius*.46],[x+radius*.45,y-radius*.82],[x+radius,y-radius*.08]]);
  }

  function rider(ctx, px, py, size, view) {
    const cycling = view.sport === 'mtb', skating = view.sport === 'skate';
    const skiing = view.sport === 'ski', snowboard = skiing && view.equipment==='snowboard';
    const foreAft = skiing && !snowboard ? Math.max(-1,Math.min(1,view.skiLoad || 0)) : 0;
    const front = Math.max(0,foreAft), back = Math.max(0,-foreAft);
    const lean = view.lean || 0, trick = view.trick || 0;
    const moving = view.mode === 'running';
    const compression = Math.min(1,(view.charge||0)+(view.landingImpact||0));
    const crouch = (view.air > .01 ? .065 : 0) + compression*.072;
    const time = view.time || 0;
    const bounce = moving ? Math.sin(time*(cycling ? 8 : 5))*.009 : Math.sin(time*1.5)*.005;
    const angle = lean*.09 + Math.sin(trick)*.17;
    const dir = Math.cos(trick);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(size * (0.82 + .18*Math.abs(dir)) * (dir < 0 ? -1 : 1), size);
    if(view.cameraMode==='side' && (view.mode!=='preview'||view.inspectView))ctx.transform(1,0,-.15,1,0,0);
    ctx.rotate(angle);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const limb = (color, width, points) => line(ctx, color, width, points);

    if (cycling) {
      const wheels = [[-.17,-.16],[.19,-.27]];
      for (const [x,y] of wheels) {
        ellipse(ctx, '#172e38', x, y, .091, .170, .17);
        ellipse(ctx, '#9daaa1', x, y, .062, .138, .17);
        ellipse(ctx, '#536564', x, y, .042, .109, .17);
        limb('#bdc6ae',.012,[[x-.041,y+.07],[x+.04,y-.073]]);
      }
      limb('#3f5354',.026,[[.17,-.60],[.22,-.53],[.19,-.27]]);
      limb('#d9ed55',.039,[[-.17,-.16],[-.097,-.46],[.04,-.21],[.16,-.52],[-.097,-.46]]);
      limb('#a9c840',.026,[[-.17,-.16],[.04,-.21]]);
      limb('#243a42',.032,[[-.10,-.56],[-.09,-.45]]);
      limb('#253542',.043,[[-.16,-.54],[-.075,-.57],[-.04,-.56]]);
      limb('#293e46',.033,[[.04,-.59],[.19,-.60],[.245,-.58]]);
    } else if (skating) {
      const boardAngle = Math.sin(trick)*.08;
      ctx.save();
      ctx.rotate(boardAngle);
      for (const x of [-.17,.13]) {
        ellipse(ctx,'#20343c',x+.028,-.018,.032,.028);
        ellipse(ctx,'#e8bd63',x+.029,-.017,.018,.019);
      }
      limb('#273d44',.048,[[-.24,-.093],[-.205,-.064],[.16,-.04],[.203,-.068]]);
      limb('#f2834f',.025,[[-.24,-.084],[-.205,-.055],[.16,-.032],[.203,-.06]]);
      ctx.restore();
    } else if (snowboard) {
      const deck=[[-.345,.065],[-.365,.028],[-.318,-.022],[.258,-.17],[.325,-.18],
        [.363,-.157],[.338,-.111],[-.25,.060]];
      polygon(ctx,'#21404a',deck);
      polygon(ctx,'#4ec5bc',[[-.34,.033],[-.31,-.004],[.264,-.155],[.328,-.163],[.34,-.146],
        [.305,-.123],[-.257,.038]]);
      limb('#f6b75a',.036,[[-.27,.019],[-.21,-.025]]);
      limb('#d9eee1',.028,[[.19,-.104],[.243,-.144]]);
    } else {
      for (const side of [-1,1]) {
        const x = side*.095;
        const tailX=x-.066+side*.014, tipX=x+.078-side*.010;
        limb('#32535c',.067,[[tailX,.075],[tailX+.009,.059],[x,-.077],[tipX,-.21],[tipX+.01,-.232]]);
        limb('#deeb61',.040,[[tailX,.071],[tailX+.009,.056],[x,-.08],[tipX,-.211]]);
        limb('#eb8060',.022,[[tailX+.014,.045],[tailX+.024,.023]]);
      }
    }

    ctx.translate(lean*.052, bounce+crouch);
    // Project fore/aft travel along the near-rear view. The boots remain in ski coordinates.
    const hipX = cycling ? -.08 : skating ? -.027 : .042*foreAft;
    const hipY = cycling ? -.57 : -.48+.050*back;
    const shoulders = cycling ? -.88 : -.91+.079*front-.015*back;
    const swing = cycling && moving ? Math.sin(time*8)*.086 : 0;
    const feet = cycling ? [[-.12,-.265+swing],[.064,-.245-swing]] :
      snowboard ? [[-.151,-.044],[.141,-.116]] :
      skating ? [[-.15,-.10],[.12,-.075]] : [[-.096,-.092],[.096,-.105]];
    for (let i=0;i<2;i++) {
      const side = i ? 1 : -1, foot = feet[i];
      foot[1] -= crouch+bounce;
      if (skiing) foot[0] -= lean*.052;
      const knee = cycling ? [hipX+side*.092+.049,-.39+side*swing*.40] :
        skating ? [hipX+side*.138,-.34] : [hipX+side*.112+.027*foreAft,-.29-.034*front+.029*back];
      limb(i ? '#253849':'#1d2b3b',.095,[[hipX+side*.06,hipY],knee,[foot[0],foot[1]-.014]]);
      limb(i ? '#405264':'#303e51',.050,[knee,[foot[0],foot[1]-.033]]);
      limb('#1b3039',.071,[[foot[0]-.013,foot[1]], [foot[0]+.041,foot[1]+.009]]);
      limb('#dde0bd',.015,[[foot[0]-.025,foot[1]+.031],[foot[0]+.055,foot[1]+.027]]);
    }

    const bodyX = cycling ? .007 : .081*foreAft;
    const jacket = snowboard ? '#da6948' : skating ? '#e9ad49' : cycling ? '#e58c41' : '#eb7846';
    polygon(ctx, '#223c4a',[[hipX-.10,hipY+.017],[hipX+.09,hipY+.015],
      [bodyX+.14,shoulders+.068],[bodyX+.073,shoulders-.01],[bodyX-.087,shoulders-.014],[bodyX-.14,shoulders+.065]]);
    polygon(ctx, jacket, [[hipX-.105,hipY-.035],[hipX+.102,hipY-.04],[bodyX+.145,shoulders+.066],
      [bodyX+.077,shoulders+.015],[bodyX-.074,shoulders+.014],[bodyX-.14,shoulders+.070]]);
    polygon(ctx,'#f4b35b',[[bodyX-.14,shoulders+.07],[bodyX-.075,shoulders+.014],[bodyX+.076,shoulders+.015],
      [bodyX+.094,shoulders+.047],[bodyX-.05,shoulders+.070],[hipX-.08,hipY-.062]]);
    if (!skating) {
      polygon(ctx, '#253f4a', [[bodyX-.056,shoulders+.049],[bodyX+.057,shoulders+.074],[hipX+.065,hipY-.083],
        [hipX+.022,hipY-.044],[hipX-.067,hipY-.082]]);
      limb('#aec65d',.017,[[bodyX-.030,shoulders+.091],[bodyX+.04,shoulders+.105]]);
    }

    const hands = cycling ? [[.055,-.60],[.226,-.596]] :
      snowboard ? [[-.35,-.56],[.28,-.77]] :
      skating ? [[-.41,-.71],[.39,-.65]] : [[-.225+.087*foreAft,-.57-.066*front+.031*back],[.244+.025*foreAft,-.54-.071*front+.032*back]];
    for (let i=0;i<2;i++) {
      const side = i ? 1 : -1;
      const elbow = cycling ? [bodyX+side*.15,shoulders+.17] :
        skating ? [bodyX+side*.25,-.73-side*.045] : [bodyX+side*(.188-.022*foreAft),-.70+.011*foreAft];
      limb(jacket,.079,[[bodyX+side*.10,shoulders+.077],elbow]);
      limb('#354856',.049,[elbow,hands[i]]);
      ellipse(ctx,'#203442',hands[i][0],hands[i][1],.032,.033);
      if (!skating && !cycling && !snowboard) {
        const tip = [side*(.36+Math.abs(lean)*.03), .025+side*lean*.035];
        limb('#465960',.012,[hands[i],tip]);
        limb('#e88c4a',.023,[[tip[0]-side*.025,tip[1]-.071],[tip[0]+side*.016,tip[1]-.064]]);
      }
    }
    const headX = bodyX+(cycling ? .045 : skating ? .027 : .031*foreAft);
    const headY = shoulders-.089+.013*front;
    ellipse(ctx, '#714e44',headX,headY+.036,.081,.099,-.05);
    ellipse(ctx, '#152f3d',headX,headY-.006,.101,.106,-.055);
    polygon(ctx, '#f5cb5c',[[headX-.10,headY+.002],[headX-.094,headY-.058],[headX-.055,headY-.107],
      [headX+.011,headY-.12],[headX+.075,headY-.083],[headX+.102,headY-.023],[headX+.066,headY+.020]]);
    polygon(ctx, '#ffeb95',[[headX-.091,headY-.060],[headX-.052,headY-.106],[headX+.01,headY-.117],
      [headX+.033,headY-.096],[headX-.036,headY-.088]]);
    limb('#304958',.018,[[headX-.09,headY+.021],[headX+.08,headY+.033]]);
    if (view.light==='night' && view.sport==='ski') {
      ellipse(ctx,'#e1f3de',headX+.082,headY+.007,.024,.012);
    }
    ctx.restore();
  }

  function drawObject(ctx, f, project, view) {
    const { sport } = view;
    const night = sport==='ski' && view.light==='night';
    const a = project(f.d, f.x), u = a.unit;
    const w = Math.max(.4, f.w || 1);
    const point = (d, x, y=0) => {
      const p = project(d,x);
      return [p.x,p.y-p.unit*y];
    };
    if (f.type === 'rock') {
      rock(ctx,a.x,a.y,w*u,sport);
    } else if (f.type === 'gate' || f.type === 'finish') {
      const finish = f.type === 'finish';
      const goal = finish ? 3.85 : 1.8;
      const color = finish ? '#213e4d' : night ? nightSnow.stripe : themes[sport].stripe;
      for (const side of [-1,1]) {
        const at = project(f.d,f.x+side*w);
        line(ctx,night ? '#e1dbc1' : '#384d53',Math.max(1,at.unit*.085),[[at.x,at.y],[at.x,at.y-at.unit*goal]]);
        const topY = at.y-at.unit*goal;
        if (!finish) {
          polygon(ctx,color,[[at.x,topY],[at.x-side*.53*u,topY+.02*u],
            [at.x-side*.35*u,topY+.24*u],[at.x,topY+.21*u]]);
          line(ctx,'#eae8cf',Math.max(.6,u*.03),[[at.x,at.y-.7*u],[at.x,at.y-1.2*u]]);
        }
      }
      if (finish) {
        const left = a.x-w*u, width = w*u*2, y = a.y-goal*u;
        ctx.fillStyle = '#354a51';
        ctx.fillRect(left,y,width,u*.64);
        for (let i=0;i<18;i++) {
          ctx.fillStyle = i%2 ? '#243d46' : '#f1e7c4';
          ctx.fillRect(left+width*i/18,y+u*.49,width/18+.3,u*.14);
        }
        ctx.fillStyle = '#fff3cf';
        ctx.font = 'bold '+Math.max(4,u*.35)+'px system-ui';
        ctx.textAlign='center';
        ctx.fillText('FINISH',a.x,y+u*.385);
      }
    } else if (f.type === 'rail') {
      const farD = f.d + 9, nearD = Math.max(f.d,view.distance-6);
      const high = .65;
      for (const d of [f.d+.4,farD-.4]) {
        if (d >= nearD) line(ctx,'#6a7272',Math.max(1,u*.055),[point(d,f.x),point(d,f.x,high)]);
      }
      line(ctx,'#915b49',Math.max(1,u*.10),[point(nearD,f.x,high),point(farD,f.x,high)]);
      line(ctx,'#f39947',Math.max(.6,u*.045),[point(nearD,f.x,high+.04),point(farD,f.x,high+.04)]);
    } else if (f.type === 'ramp') {
      const start = f.d - 5, topY = .85;
      const lowLeft = point(start,f.x-w), lowRight=point(start,f.x+w);
      const upperLeft = point(f.d,f.x-w,topY), upperRight=point(f.d,f.x+w,topY);
      polygon(ctx,sport==='ski'?'#8daab8':'#745946',[lowLeft,point(f.d,f.x-w),upperLeft]);
      polygon(ctx,sport==='ski'?'#94b1bd':'#9f7552',[lowRight,upperRight,point(f.d,f.x+w),lowRight]);
      polygon(ctx,sport==='ski'?'#f2efdc':'#d8bb88',[lowLeft,lowRight,upperRight,upperLeft]);
      for(const side of [-1,1]) {
        line(ctx,sport==='ski'?'#afd2db':'#85694e',Math.max(.7,u*.045),
          [point(start,f.x+w*side),point(f.d,f.x+w*side,topY)]);
      }
      line(ctx,themes[sport].stripe,Math.max(.8,u*.055),[upperLeft,upperRight]);
      for(const t of [.32,.64]) {
        const d=start+(f.d-start)*t;
        line(ctx,'rgba(91,91,74,.37)',Math.max(.6,u*.026),[point(d,f.x-w,topY*t),point(d,f.x+w,topY*t)]);
      }
      if (sport==='mtb') {
        const mid = start+2.4;
        line(ctx,'#fae99f',Math.max(1,u*.11),[point(mid,f.x-.55,topY*.48),
          point(mid+1.1,f.x,topY*.7),point(mid,f.x+.55,topY*.48)]);
      }
    }
  }

  function lampTexture() {
    const lamp=document.createElement('canvas');
    lamp.width=224;lamp.height=192;
    const ctx=lamp.getContext('2d');
    const pixels=ctx.createImageData(lamp.width,lamp.height);
    for (let y=0;y<lamp.height;y++) {
      // The headlight fans out towards the snow ahead, then fades at the far edge.
      const t=y/(lamp.height-1), spread=.04+.47*Math.pow(1-t,.72);
      const depth=Math.min(1,Math.sin(Math.PI*t)*3)*(.71+.29*Math.cos((t-.45)*4));
      for (let x=0;x<lamp.width;x++) {
        const r=(x/lamp.width-.5)/spread, fade=Math.max(0,1-r*r);
        const i=(lamp.width*y+x)*4;
        pixels.data[i]=232;pixels.data[i+1]=241;pixels.data[i+2]=212;
        pixels.data[i+3]=132*depth*fade*fade;
      }
    }
    ctx.putImageData(pixels,0,0);
    return lamp;
  }

  function clouds(ctx,width,horizon,height,time,light) {
    const colors=light==='night'?['#5d7187','#748b9e','#8c9fac']:
      light==='sunset'?['#d4aca8','#efd0ba','#ffe3c8']:light==='bluehour'?
      ['#78849d','#99a3b7','#c5c3d1']:['#bcced5','#d7e2e3','#eef1eb'];
    ctx.save();
    for(let layer=0;layer<3;layer++){
      ctx.beginPath();
      let first=true;
      for(let x=-12;x<=width+12;x+=8){
        const t=x/width*8.2+time*.012+layer*2.05;
        const y=horizon+height*(.006+layer*.012+.013*Math.sin(t)+
          .008*Math.sin(t*2.7+.32)+.005*Math.sin(t*5.4));
        if(first){ctx.moveTo(x,y);first=false}else ctx.lineTo(x,y);
      }
      ctx.lineTo(width+12,horizon+height*.11);ctx.lineTo(-12,horizon+height*.11);ctx.closePath();
      const mist=ctx.createLinearGradient(0,horizon-height*.015,0,horizon+height*.11);
      mist.addColorStop(0,colors[layer]);mist.addColorStop(.65,colors[layer]);mist.addColorStop(1,colors[layer]+'00');
      ctx.fillStyle=mist;ctx.fill();
    }
    ctx.restore();
  }

  function fallingSnow(ctx,width,height,time,weather,light,lean) {
    const heavy=weather==='snowfall';
    if(!heavy && weather!=='flurry')return;
    ctx.save();ctx.lineCap='round';
    const snow=light==='night'?'193,214,233':'255,251,242';
    const direction=(heavy?.12:.048)+lean*.028;
    for(let layer=0;layer<3;layer++) {
      const count=(heavy?46:14)+layer*(heavy?8:2), speed=(heavy?51:32)*(1+layer*.67);
      ctx.strokeStyle='rgba('+snow+','+(.34+layer*.17)+')';ctx.lineWidth=.85+layer*.50;
      ctx.beginPath();
      for(let i=0;i<count;i++) {
        const k=i+129*layer, phase=random(k+11);
        const y=((height*random(k+63)+time*speed*(.76+.35*phase))%(height+12))-6;
        const x=((width*random(k+193)+time*speed*direction*(2+.5*phase)+Math.sin(time*.71+phase*18)*4)%(width+20)+width+20)%(width+20)-10;
        ctx.moveTo(x,y);ctx.lineTo(x+direction*(1+layer)*2,y+(heavy?2.7:1.6)+layer*1.2);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function helmetGear(ctx,w,h,view,yaw,pitch) {
    const snow=view.sport==='ski',board=snow&&view.equipment==='snowboard';
    const x=w*(.50-.20*Math.sin(yaw)), y=h*(1.016+.22*pitch), scale=Math.min(w*.62,h*.91);
    ctx.save();ctx.translate(x,y);ctx.rotate((view.lean||0)*.105);ctx.scale(scale,scale);ctx.lineCap='round';
    if(snow&&!board){
      for(const side of [-1,1]){
        polygon(ctx,'#384e57',[[side*.135,.05],[side*.071,-.154],[side*.058,-.169],[side*.044,-.159],[side*.077,.04]]);
        line(ctx,'#d6e955',.012,[[side*.104,.015],[side*.061,-.137]]);
      }
    }else if(view.sport==='mtb'){
      line(ctx,'#293d44',.022,[[-.32,-.10],[-.24,-.122],[-.12,-.055],[0,-.04],[.12,-.055],[.24,-.122],[.32,-.10]]);
      for(const side of [-1,1])line(ctx,'#b7cf54',.04,[[side*.24,-.12],[side*.32,-.10]]);
      polygon(ctx,'#324f56',[[-.038,.06],[-.024,-.08],[.024,-.08],[.038,.06]]);
    }else{
      ellipse(ctx,board?'#2d6975':'#543c39',0,-.01,board?.116:.069,.11,.05);
      line(ctx,board?'#64cdba':'#e9ad75',.018,[[-.068,-.069],[0,-.10],[.060,-.080]]);
    }
    ctx.restore();
  }

  function create(canvas) {
    const ctx = canvas.getContext('2d',{alpha:false});
    if (!ctx) throw new Error('Canvas 2D unavailable');
    const skyCanvas = document.createElement('canvas');
    const skyCtx = skyCanvas.getContext('2d');
    let lamp=null;
    const tracks=[];
    let width = 0, height = 0, pixelRatio = 1, scale = 1, skyKey = '';
    function resize() {
      const nextWidth = Math.max(1, Math.round(canvas.clientWidth || window.innerWidth));
      const nextHeight = Math.max(1, Math.round(canvas.clientHeight || window.innerHeight));
      const nextRatio = Math.min(window.devicePixelRatio || 1, 1.35)*scale;
      if (width === nextWidth && height === nextHeight && nextRatio === pixelRatio) return;
      width = nextWidth;
      height = nextHeight;
      pixelRatio = nextRatio;
      canvas.width = Math.round(width*pixelRatio);
      canvas.height = Math.round(height*pixelRatio);
      skyCanvas.width = Math.ceil(width);
      skyCanvas.height = Math.ceil(height);
      skyKey='';
    }

    function render(view) {
      resize();
      if(window.ParkSports?.[view.sport]){
        ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);ParkLite.render(ctx,width,height,view);return;
      }
      const sport = view.sport, menu = view.mode==='preview'&&!view.inspectView;
      const light=Object.prototype.hasOwnProperty.call(skiThemes,view.light)?view.light:'day';
      const weather=view.weather||'clear',night=light==='night';
      const theme = sport==='ski' ? skiThemes[light] : themes[sport];
      const yaw=Number(view.lookYaw)||0,pitch=Math.max(-.82,Math.min(.82,Number(view.lookPitch)||0));
      const pan=-width*.56*Math.sin(yaw),tilt=height*pitch*.44;
      const sideCam=!menu&&view.cameraMode==='side', helmet=!menu&&view.cameraMode==='helmet';
      const skyHorizon=height*(menu?.399:helmet?.456:.37), horizon=skyHorizon+tilt;
      const wide = !menu && view.cameraMode==='wide';
      const base = height*(menu?.84:helmet?1.78:sideCam?.75:wide?.72:.87)+tilt;
      const distance = view.distance || 0;
      const camX = menu ? 0 : view.x * (wide ? .4 : .63);
      const unit = Math.min(width*.076, height*(menu ? .128 : .098))*(wide?.78:helmet?1.85:sideCam?.94:1);
      const focal=wide?23:helmet?3.3:sideCam?17:14, rear=wide?14:helmet?1.8:8;
      const center=width*(menu?.665:sideCam?.37:.50);
      const skyState = [sport,menu,helmet,light,weather].join('/');
      if (skyState !== skyKey) {
        backdrop(skyCtx,width,height,skyHorizon,sport,light,weather);
        skyKey = skyState;
      }
      ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
      const skyShift=pan*.57;
      ctx.fillStyle=theme.sky[0];ctx.fillRect(0,0,width,height);
      ctx.drawImage(skyCanvas,skyShift,tilt,width,height);
      if(Math.abs(skyShift)>.1)ctx.drawImage(skyCanvas,skyShift+(skyShift>0?-width:width),tilt,width,height);
      ctx.fillStyle=theme.ground;
      ctx.fillRect(0,horizon+.05*height,width,height);
      if(weather==='inversion')clouds(ctx,width,horizon,height,view.time||0,light);
      const seed = sport === 'ski' ? 1.7 : sport === 'skate' ? 4.3 : 8.5;
      const bend = d => 24*Math.sin(d/62+seed)+9*Math.sin(d/29+seed*.7);
      const tangent = 24/62*Math.cos(distance/62+seed)+9/29*Math.cos(distance/29+seed*.7);
      function project(d, x) {
        const z = d-distance, p = focal/(focal+Math.max(-rear,z));
        const curve = bend(d)-bend(distance) - tangent*z*.55;
        const drift = menu ? width*.12*(1-p) : 0;
        const sideDrift=sideCam?(1-p)*width*.47:0;
        return {x:center+pan+(curve+x-camX)*unit*p-drift+sideDrift,
          y:horizon+(base-horizon)*p+(helmet?(view.air||0)*unit*p:0),unit:unit*p};
      }
      const quad = (d1,x1,x2,d2) => {
        const p1=project(d1,x1), p2=project(d1,x2), p3=project(d2,x2), p4=project(d2,x1);
        return [[p1.x,p1.y],[p2.x,p2.y],[p3.x,p3.y],[p4.x,p4.y]];
      };
      const far = Math.floor((distance+175)/4)*4;
      for (let d=far;d>distance-rear-1;d-=4) {
        const prev = Math.max(distance-rear,d-4), tick = Math.floor(d/4);
        if (d<=prev) continue;
        polygon(ctx,theme.edge,quad(prev,-9.5,9.5,d));
        polygon(ctx,theme.track[Math.abs(tick)%2],quad(prev,-8,8,d));
        const a=project(prev,0), b=project(d,0);
        if (sport === 'skate') {
          if (tick%4===0) {
            const c=project(d,-8), e=project(d,8);
            line(ctx,'#c2b9a9',Math.max(.55,b.unit*.022),[[c.x,c.y],[e.x,e.y]]);
          }
          if (tick%2===0) polygon(ctx, '#f2dd9c',quad(prev,7.13,7.23,d));
        } else {
          for (const side of [-1,1]) {
            const x = side*(sport==='ski'?1.75:2.4) + .45*Math.sin(d/35);
            const p=project(prev,x), q=project(d,x+.05);
            line(ctx,sport==='ski'?'rgba(135,172,188,.33)':'rgba(126,96,65,.35)',
              Math.max(.6,a.unit*(sport==='ski'?.024:.075)),[[p.x,p.y],[q.x,q.y]]);
          }
        }
      }
      if(weather==='snowfall'||weather==='flurry'){
        const color=night?'90,110,142':light==='sunset'?'226,203,190':'191,206,220';
        const haze=ctx.createLinearGradient(0,horizon-height*.16,0,horizon+height*.32);
        haze.addColorStop(0,'rgba('+color+',0)');haze.addColorStop(.42,'rgba('+color+','+(weather==='snowfall'?.46:.19)+')');
        haze.addColorStop(1,'rgba('+color+',0)');ctx.fillStyle=haze;ctx.fillRect(0,horizon-height*.16,width,height*.48);
      }
      const lastTrack=tracks[tracks.length-1];
      if (sport!=='ski' || menu || (lastTrack && distance < lastTrack.d)) {
        tracks.length=0;
      } else if (view.mode==='running' && (!lastTrack || distance-lastTrack.d >= .48)) {
        tracks.push({d:distance,x:view.x||0,onSnow:view.grounded!==false && (view.air||0)<.10});
        while (tracks.length>1 && tracks[0].d<distance-16) tracks.shift();
      }
      if ((wide||sideCam) && sport==='ski' && tracks.length>1) {
        const single=view.equipment==='snowboard';
        for (const side of single?[0]:[-1,1]) {
          ctx.strokeStyle=night ? '#4d637c' : '#9fbecb';
          ctx.lineWidth=Math.max(1,unit*(single?.078:.042));
          ctx.beginPath();
          let drawing=false;
          for (const mark of tracks) {
            if (!mark.onSnow || mark.d<distance-rear) {drawing=false;continue;}
            const point=project(mark.d,mark.x+side*.20);
            if(drawing) ctx.lineTo(point.x,point.y); else ctx.moveTo(point.x,point.y);
            drawing=true;
          }
          ctx.stroke();
        }
      }
      if (night) {
        if (!lamp) lamp=lampTexture();
        const x=view.x||0, near=project(distance+.8,x);
        const far=project(distance+45,x+(view.lean||0)*2.3);
        ctx.save();
        ctx.globalCompositeOperation='screen';
        ctx.transform(unit*9.3,0,near.x-far.x,near.y-far.y,far.x,far.y);
        ctx.drawImage(lamp,-.5,0,1,1);
        ctx.restore();
      }

      const scene=[];
      for(let n=Math.floor((distance-8)/8);n<=Math.ceil((distance+161)/8);n++) {
        for (const side of [-1,1]) {
          const i=n*2+(side===1?1:0), d=n*8+random(i+34)*6;
          if(d-distance < -6 || d-distance > 166) continue;
          const x=side*(9.8+random(i+9)*16.5), p=project(d,x);
          const scale=p.unit*(sport==='skate' ? 3.4+random(i+14)*2.8 : 2.8+random(i+13)*4.1);
          if (p.x < -scale*1.2 || p.x > width+scale*1.2) continue;
          scene.push({d,draw(){
            if (sport === 'skate') cityProp(ctx,p.x,p.y,scale,i,side);
            else if (i%7===0) rock(ctx,p.x,p.y,p.unit*.9,sport);
            else fir(ctx,p.x,p.y,scale,sport,light);
          }});
        }
      }
      for (const f of view.features || []) {
        if (f.d-distance < (f.type==='rail' ? -12 : -5) || f.d-distance > 155) continue;
        const depth = f.type === 'rail' ? Math.max(f.d,distance+.001) : f.d;
        scene.push({d:depth,draw:()=>drawObject(ctx,f,project,view)});
      }
      if (view.length && view.length-distance < 162 && view.length-distance >= -7) {
        const marker = {d:view.length,x:0,w:7.7,type:'finish'};
        scene.push({d:marker.d,draw:()=>drawObject(ctx,marker,project,view)});
      }
      if(!helmet)scene.push({d:distance,draw(){
        const p=project(distance,view.x || 0), sz=menu ? Math.min(height*.29,Math.max(width*.20,height*.18)) : Math.max(40,p.unit*1.97);
        const air = view.air || 0;
        ellipse(ctx,'rgba(40,55,61,.23)',p.x,p.y+sz*.01,sz*(.23+Math.min(.06,air*.025)),sz*.055,-.079);
        if (sport === 'ski' && !menu && air<.10 && Math.abs(view.lean)>.22) {
          for (let i=0;i<7;i++) {
            const side=view.lean>0?-1:1, t=((view.time*2+i*.157)%1);
            ellipse(ctx,'rgba(255,255,243,'+((1-t)*.43)+')',
              p.x+side*sz*(.12+.58*t),p.y-sz*.205*Math.sin(t*Math.PI),sz*(.02+.025*t),sz*(.010+.018*t));
          }
        }
        rider(ctx,p.x,p.y-air*p.unit,sz,view);
      }});
      scene.sort((a,b)=>b.d-a.d);
      for(const item of scene) item.draw();
      if(helmet)helmetGear(ctx,width,height,view,yaw,pitch);
      if(sport==='ski')fallingSnow(ctx,width,height,view.time||0,weather,light,view.lean||0);
      if(sport!=='ski'){
        const tint={night:'#182b57a6',bluehour:'#5a65954d',sunset:'#efa77136'}[light];
        if(tint){ctx.fillStyle=tint;ctx.fillRect(0,0,width,height)}
        if(weather==='inversion'){ctx.fillStyle='#cbd7cd60';ctx.fillRect(0,0,width,height)}
        if(weather==='snowfall'){ctx.strokeStyle='#cde1e8a6';ctx.lineWidth=1;ctx.beginPath();for(let i=0;i<94;i++){
          const x=(i*.618*width+view.time*40)%width,y=(i*.427*height+view.time*250)%height;ctx.moveTo(x,y);ctx.lineTo(x-2,y+7)}ctx.stroke()}
      }
      if (view.hit>0) {
        ctx.fillStyle='rgba(211,97,64,'+Math.min(.14,view.hit*.12)+')';
        ctx.fillRect(0,0,width,height);
      }
    }

    resize();
    return {render,resize,setScale(v){scale=v;resize()}};
  }

  window.RidgeLite = {create};
})();
