/* Original low-poly riders. Metres, y-up, forward along -z. */
(function () {
  'use strict';
  const T = window.THREE;
  const PI = Math.PI;
  const unitY = new T.Vector3(0, 1, 0);
  const ink = 0x162b40, petrol = 0x28485a, navy = 0x233c53;
  const orange = 0xfc5c29, red = 0xc53f27, lemon = 0xffdb65;
  const bone = 0xf5edcf, silver = 0xa8c2c1, rubber = 0x1c2833;
  const skin = 0xc18d69, goggle = 0x579aa7;
  const solid = new T.MeshStandardMaterial({
    vertexColors: true, roughness: 0.88, metalness: 0.04, flatShading: true
  });
  const ball = new T.SphereGeometry(1, 10, 7);
  const cube = new T.BoxGeometry(1, 1, 1);
  const cylinder = new T.CylinderGeometry(1, 1, 1, 10);
  const color = new T.Color();
  const transform = new T.Matrix4();
  const translation = new T.Vector3(), scale = new T.Vector3(), vertex = new T.Vector3();
  const euler = new T.Euler(), rotation = new T.Quaternion();

  // Bake the pieces on each moving bone into one draw call.
  function shape(geometry, shade, at, size, turn) {
    return {geometry, shade, at, size: size || [1, 1, 1], turn: turn || [0, 0, 0]};
  }
  function oval(shade, at, size, turn) { return shape(ball, shade, at, size, turn); }
  function box(shade, at, size, turn) { return shape(cube, shade, at, size, turn); }
  function tube(shade, a, b, radius) {
    const dir = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = dir.length();
    const middle = a.map((v, i) => (v + b[i]) * 0.5);
    return shape(cylinder, shade, middle, [radius, length, radius],
      new T.Quaternion().setFromUnitVectors(unitY, dir.normalize()));
  }
  function ring(shade, at, radius, thickness, turn) {
    return shape(new T.TorusGeometry(radius, thickness, 6, 24), shade, at, null, turn);
  }
  function rigid(parts) {
    const positions = [], colors = [];
    for (const part of parts) {
      const geometry = part.geometry;
      const points = geometry.getAttribute('position');
      const index = geometry.index;
      if (part.turn.isQuaternion) rotation.copy(part.turn);
      else rotation.setFromEuler(euler.set(...part.turn));
      transform.compose(translation.fromArray(part.at), rotation, scale.fromArray(part.size));
      color.setHex(part.shade);
      const n = index ? index.count : points.count;
      for (let i = 0; i < n; i++) {
        vertex.fromBufferAttribute(points, index ? index.getX(i) : i).applyMatrix4(transform);
        positions.push(vertex.x, vertex.y, vertex.z);
        colors.push(color.r, color.g, color.b);
      }
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.computeVertexNormals();
    geometry.computeBoundingSphere();
    return new T.Mesh(geometry, solid);
  }

  // Cross sections are [height, half width, half depth, z offset].
  function tailored(shade, sections, count = 12) {
    const positions = [], indices = [];
    for (const [y, w, d, z = 0] of sections) {
      for (let j = 0; j < count; j++) {
        const a = j * PI * 2 / count;
        positions.push(Math.cos(a) * w, y, Math.sin(a) * d + z);
      }
    }
    for (let i = 0; i < sections.length - 1; i++) {
      for (let j = 0; j < count; j++) {
        const a = i * count + j, b = i * count + (j + 1) % count;
        indices.push(a, a + count, b, b, a + count, b + count);
      }
    }
    const top = (sections.length - 1) * count;
    for (let j = 1; j < count - 1; j++) {
      indices.push(0, j, j + 1, top, top + j + 1, top + j);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    return shape(geo, shade, [0, 0, 0]);
  }
  function headwear(sport) {
    const parts = [
      oval(skin, [0, 0, 0], [.122, .157, .12]),
      oval(petrol, [0, .025, .037], [.13, .134, .106]),
      tailored(sport === 'skate' ? orange : bone, [
        [.012,.138,.14], [.085,.148,.151], [.148,.117,.123], [.18,.042,.053]
      ]),
      oval(ink, [0,.177,.011], [.026,.007,.045]),
      box(ink, [.074,.135,.074], [.019,.018,.063], [.45,0,-.18]),
      box(ink, [-.074,.135,.074], [.019,.018,.063], [.45,0,.18])
    ];
    if (sport === 'skate') {
      parts.push(oval(skin, [0,.004,-.118], [.043,.034,.029]));
      for (const s of [-1, 1]) {
        parts.push(tube(ink,[s*.117,.037,.037],[s*.078,-.089,-.038],.012));
      }
    } else {
      parts.push(
        tailored(ink, [[-.002,.14,.138],[.043,.143,.151]]),
        oval(ink,[0,.026,-.115],[.127,.059,.051]),
        oval(goggle,[0,.028,-.132],[.119,.045,.049]),
        box(bone,[.022,.044,-.177],[.066,.008,.007],[0,.1,-.08]),
        box(orange,[0,.02,.146],[.071,.026,.012])
      );
      if (sport === 'mtb') {
        parts.push(box(orange,[0,.095,-.145],[.238,.026,.15],[-.13,0,0]),
          tube(ink,[-.11,-.018,-.075],[-.064,-.098,-.121],.023),
          tube(ink,[.11,-.018,-.075],[.064,-.098,-.121],.023),
          box(petrol,[0,-.09,-.126],[.142,.04,.058]));
      }
    }
    return rigid(parts);
  }
  function torso(sport) {
    const accent = sport === 'skate' ? bone : orange;
    const upper = sport === 'skate' ? orange : lemon;
    const parts = [
      tailored(ink, [[-.075,.16,.1],[.045,.175,.12]]),
      tailored(accent, [[.006,.166,.127],[.073,.187,.136],[.29,.215,.143],[.439,.229,.134],[.48,.14,.106]]),
      tailored(upper, [[.385,.224,.141],[.435,.234,.134],[.491,.145,.108]]),
      tailored(petrol, [[.468,.115,.089],[.509,.103,.091]]),
      oval(skin, [0,.515,0], [.081,.094,.076]),
      box(ink, [0,.23,-.144],[.012,.37,.01]),
      box(sport === 'skate' ? red : bone, [-.088,.27,-.127],[.069,.016,.012],[0,-.29,.14])
    ];
    for (const s of [-1,1]) {
      // The side panel folds from shoulder to hip, clear of the pack and rear emblem.
      parts.push(tube(sport === 'skate' ? silver : red,
        [s*.199,.371,.059],[s*.153,.065,.074],.009),
        tube(bone,[s*.194,.356,.076],[s*.179,.313,.093],.007));
      if (sport==='ski' || sport==='snowboard') {
        parts.push(tube(red,[s*.173,.133,.068],[s*.127,.103,.097],.006),
          tube(orange,[s*.128,.095,.096],[s*.081,.089,.125],.006),
          tube(petrol,[s*.202,.311,-.044],[s*.17,.214,-.086],.008));
      }
    }
    if (sport === 'ski') {
      // A compact orange avalanche pack with a broad reflector at shoulder height.
      for (const s of [-1,1]) {
        parts.push(tube(ink,[s*.132,.417,-.093],[s*.143,.124,-.09],.019));
      }
      parts.push(oval(ink,[0,.247,.121],[.136,.21,.083]),
        oval(red,[0,.251,.153],[.118,.175,.074]),
        box(lemon,[0,.294,.219],[.169,.024,.01]),
        box(bone,[0,.312,.216],[.113,.008,.011]),
        box(petrol,[.08,.181,.2],[.015,.066,.012],[-.12,0,-.1]));
    } else {
      // Large chevron on the back remains legible in the chase camera.
      for (const s of [-1, 1]) {
        parts.push(box(sport === 'skate' ? petrol : bone, [s*.045,.286,.141],
          [.112,.032,.012], [0,s*.13,s*.38]));
      }
    }
    return rigid(parts);
  }
  function makeLimb(sport, side) {
    const topColor = sport === 'skate' ? orange : lemon;
    const lowerColor = sport === 'skate' ? skin : red;
    // Bones are unit-length along +y, then stretched between animated joints.
    const upperArm = rigid([
      tailored(topColor, [[-.048,.074,.08],[.083,.095,.092],[.59,.079,.077],[1,.065,.063]]),
      tailored(orange, [[.49,.08,.08],[.86,.072,.071],[1.01,.064,.066]])
    ]);
    const lowerArm = rigid([
      tailored(lowerColor, [[-.025,.063,.067],[.23,.071,.067],[1,.047,.05]]),
      tailored(sport === 'skate' ? petrol : ink, [[.79,.052,.054],[1.02,.052,.053]])
    ]);
    const upperLeg = rigid([
      tailored(navy, [[-.05,.099,.104],[.14,.107,.113],[.57,.096,.102],[1.01,.081,.08]]),
      tailored(petrol, [[.58,.097,.104],[.74,.093,.095]])
    ]);
    const lowerLeg = rigid([
      tailored(petrol, [[-.025,.082,.088],[.26,.083,.085],[.73,.064,.061],[1,.064,.059]]),
      oval(ink,[0,.068,-.057],[.069,.20,.041])
    ]);
    const glove = rigid([oval(ink,[0,0,0],[.056,.069,.055]),
      oval(sport === 'skate' ? ink : orange,[side*.009,.003,.027],[.046,.056,.032])]);
    const shoeParts = [
      oval(sport === 'ski' ? petrol : ink, [0,.062,-.021],[.077,.078,.135]),
      box(bone,[0,.018,-.018],[.144,.03,.234]),
      box(sport === 'ski' ? lemon : orange, [0,.101,-.067],[.102,.016,.048],[-.24,0,0]),
      box(sport === 'ski' ? orange : petrol, [0,.089,.048],[.105,.078,.073])
    ];
    if(sport==='snowboard') {
      shoeParts.push(oval(petrol,[0,.135,.027],[.073,.090,.069]),
        box(ink,[0,.170,-.012],[.096,.071,.052],[-.13,0,0]),
        tube(bone,[-.041,.120,-.049],[.040,.155,-.041],.006),
        tube(bone,[.040,.120,-.049],[-.041,.155,-.041],.006));
    }
    const shoe=rigid(shoeParts);
    return {upperArm,lowerArm,upperLeg,lowerLeg,glove,shoe,
      hip:new T.Vector3(), knee:new T.Vector3(), foot:new T.Vector3(),
      shoulder:new T.Vector3(), elbow:new T.Vector3(), hand:new T.Vector3()};
  }

  // Each rail section is [z, width, y]; turned-up tips make both skis and the deck readable in silhouette.
  function boardSurface(shade, sections, thickness) {
    const p = [], idx = [];
    for (const [z, w, y] of sections) p.push(-w/2,y,z, w/2,y,z, -w/2,y-thickness,z, w/2,y-thickness,z);
    for (let i = 0; i < sections.length - 1; i++) {
      const a = i*4;
      idx.push(a,a+4,a+1, a+1,a+4,a+5,
        a+2,a+3,a+6, a+3,a+7,a+6,
        a,a+2,a+4, a+4,a+2,a+6,
        a+1,a+5,a+3, a+3,a+5,a+7);
    }
    const e = (sections.length-1)*4;
    idx.push(0,1,2, 1,3,2, e,e+2,e+1, e+1,e+2,e+3);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(p,3));
    geo.setIndex(idx);
    return shape(geo, shade, [0,0,0]);
  }
  function skiPair() {
    const obj = new T.Group(), skis = [], poles = [];
    for (const side of [-1,1]) {
      const sections = [[-.96,.064,.125],[-.9,.119,.079],[-.73,.126,.034],[-.33,.107,.028],
        [.18,.099,.03],[.69,.109,.027],[.78,.097,.06],[.795,.059,.074]];
      const ski = rigid([boardSurface(ink,sections,.025),
        box(orange,[0,.042,-.49],[.082,.013,.39]),
        box(lemon,[0,.043,-.315],[.084,.013,.043],[0,.19,0]),
        box(bone,[0,.037,.426],[.077,.014,.33]),
        box(orange,[0,.038,.587],[.086,.015,.053]),
        box(petrol,[0,.061,.002],[.106,.063,.27]),
        box(lemon,[0,.091,.09],[.105,.049,.072]),
        box(silver,[0,.052,-.134],[.099,.029,.033]),box(ink,[0,.067,-.154],[.086,.035,.036]),
        box(bone,[0,.060,-.767],[.087,.009,.024],[-.19,0,.015]),
        box(petrol,[0,.043,-.633],[.069,.009,.019],[0,.19,0]),
        box(orange,[0,.046,.672],[.078,.009,.023],[.16,0,0])]);
      ski.position.x = side*.225;
      obj.add(ski); skis.push(ski);
      const end = [side*.14,-.66,.65];
      const pole = rigid([tube(silver,[0,0,0],end,.009),
        tube(ink,[0,.035,-.034],[side*.012,-.078,.076],.021),
        tube(orange,[side*.087,-.408,.401],[side*.109,-.51,.503],.011),
        oval(ink,[side*.126,-.604,.597],[.055,.015,.051],[-.72,0,0])]);
      obj.add(pole); poles.push(pole);
    }
    return {obj,skis,poles};
  }
  function snowBoard() {
    const obj = new T.Group();
    const sections = [[-.82,.062,.143],[-.787,.174,.115],[-.714,.282,.064],[-.594,.307,.031],
      [-.344,.283,.024],[0,.256,.030],[.354,.283,.024],[.603,.304,.030],
      [.716,.278,.055],[.785,.175,.103],[.806,.065,.12]];
    const graphic = (rows,shade,lift=.003)=>boardSurface(shade,rows.map(([z,w,y])=>[z,w*.964,y+lift]),.002);
    obj.add(rigid([boardSurface(silver,sections,.022),graphic(sections,petrol),
      graphic(sections.slice(0,4),orange,.006),graphic(sections.slice(-4),bone,.006),
      box(lemon,[0,.038,-.475],[.218,.007,.035],[0,-.25,0]),
      box(bone,[.027,.042,-.435],[.115,.007,.012],[0,-.25,0]),
      box(orange,[0,.040,.474],[.221,.007,.042],[0,-.25,0]),
      box(petrol,[.009,.046,.641],[.145,.008,.028],[.14,.18,0]),
      box(bone,[0,.035,.035],[.101,.006,.028],[0,.44,0]),
      box(bone,[0,.035,-.021],[.101,.006,.028],[0,.44,0])
    ]));
    const mounts=[];
    for (const side of [-1,1]) {
      const binding=rigid([
        box(ink,[0,.022,-.004],[.155,.045,.253]),
        box(petrol,[0,.083,.082],[.151,.139,.046],[-.16,0,0]),
        box(orange,[0,.130,.089],[.128,.041,.042],[-.16,0,0]),
        tube(lemon,[-.070,.041,-.041],[-.047,.103,-.034],.012),
        tube(lemon,[-.047,.103,-.034],[.055,.099,-.047],.014),
        tube(lemon,[.055,.099,-.047],[.074,.036,-.054],.012),
        tube(ink,[-.06,.052,-.095],[.06,.062,-.100],.012),
        box(silver,[.072,.07,-.047],[.021,.029,.027])
      ]);
      binding.position.set(0,.034,-side*.298);
      binding.rotation.y=side>0?1.22:1.70;
      binding.updateMatrix();obj.add(binding);mounts.push(binding);
    }
    return {obj,mounts};
  }
  function skateDeck() {
    const sections = [[-.419,.09,.154],[-.396,.182,.141],[-.333,.217,.113],[-.249,.212,.092],
      [.25,.212,.092],[.336,.213,.112],[.393,.176,.139],[.416,.088,.149]];
    const parts = [boardSurface(orange,sections,.021),
      boardSurface(ink,sections.map(([z,w,y])=>[z*.975,w*.941,y+.001]),.004),
      box(bone,[0,.095,.034],[.167,.004,.019],[0,.3,0]),
      box(lemon,[0,.130,-.36],[.115,.006,.030],[.39,-.10,0]),
      box(orange,[0,.144,-.393],[.081,.006,.017],[.42,0,0])];
    for (const z of [-.246,.244]) {
      parts.push(box(silver,[0,.054,z],[.147,.034,.033]),tube(ink,[-.117,.039,z],[.117,.039,z],.012));
      for (const s of [-1,1]) {
        parts.push(shape(cylinder,bone,[s*.103,.038,z],[.038,.043,.038],[0,0,PI/2]),
          shape(cylinder,orange,[s*.125,.038,z],[.015,.004,.015],[0,0,PI/2]));
      }
    }
    return rigid(parts);
  }
  function bikeGear() {
    const obj = new T.Group(), frame = new T.Group(), wheels = [], links = [];
    obj.add(frame);
    const rearZ = .598, frontZ = -.602, axle = .354;
    for (const z of [rearZ,frontZ]) {
      const parts = [
        ring(rubber,[0,0,0],.311,.043,[0,PI/2,0]),
        ring(petrol,[0,0,0],.282,.015,[0,PI/2,0]),
        shape(cylinder,silver,[0,0,0],[.043,.1,.043],[0,0,PI/2])
      ];
      for (let i=0;i<16;i++) {
        const angle = 2*PI*i/16;
        parts.push(tube(i%4 === 0 ? silver : petrol,[i%2 ? -.038:.038,0,0],
          [0,.279*Math.sin(angle),.279*Math.cos(angle)],.006));
      }
      for (const a of [.31,.49]) {
        parts.push(tube(bone,[.033,.316*Math.sin(a),.316*Math.cos(a)],
          [.033,.316*Math.sin(a+.115),.316*Math.cos(a+.115)],.009));
      }
      const wheel = rigid(parts); wheel.position.set(0,axle,z);
      wheels.push(wheel); obj.add(wheel);
    }
    const bottom = [0,.348,.063], seat = [0,.78,.243], top = [0,.775,-.348], crown = [0,.65,-.41];
    const parts = [tube(orange,bottom,crown,.048),tube(lemon,seat,top,.034),tube(orange,seat,bottom,.039),
      tube(petrol,top,crown,.042), tube(ink,seat,[0,.904,.292],.018),
      oval(ink,[0,.921,.265],[.087,.034,.144]),
      tube(lemon,[0,.595,.159],[0,.475,-.088],.024),
      tube(ink,[0,.539,.026],[0,.476,-.071],.034),
      tube(ink,top,[0,.909,-.426],.021),
      tube(petrol,[0,.899,-.418],[0,.916,-.473],.022)];
    function link(atWheel, onFrame, segments) {
      const mesh = rigid(segments.map(([low,high,r,shade])=>
        shape(cylinder,shade,[0,(low+high)/2,0],[r,high-low,r])));
      obj.add(mesh);
      links.push({mesh,axle:new T.Vector3(...atWheel),mount:new T.Vector3(...onFrame)});
    }
    for (const s of [-1,1]) {
      const rear = [s*.07,axle,rearZ], front = [s*.07,axle,frontZ];
      link(rear,[0,.616,.179],[[0,1,.021,petrol]]);
      link(rear,[s*.055,.35,.064],[[0,1,.024,orange]]);
      link(front,[s*.069,.7,-.406],[[0,.59,.031,ink],[.59,1,.018,silver],[.52,.60,.033,orange]]);
      parts.push(tube(petrol,[0,.914,-.47],[s*.298,.92,-.443],.013),
        tube(ink,[s*.214,.919,-.451],[s*.296,.92,-.443],.022));
    }
    link([.082,.381,rearZ],[.082,.421,.067],[[0,1,.009,ink]]);
    link([.082,.324,rearZ],[.082,.287,.067],[[0,1,.009,ink]]);
    parts.push(shape(cylinder,petrol,[.068,.348,.063],[.091,.014,.091],[0,0,PI/2]));
    frame.add(rigid(parts));
    const cranks = [-1,1].map(s => {
      const crank = rigid([tube(silver,[s*.065,0,0],[s*.103,0,.125],.012)]);
      crank.position.set(0,.348,.063);
      frame.add(crank);
      return crank;
    });
    const pedals = [-1,1].map(s=>{
      const pedal = rigid([box(ink,[0,0,0],[.112,.027,.095])]);
      frame.add(pedal);
      return pedal;
    });
    return {obj,frame,wheels,cranks,pedals,links};
  }
  const segmentDirection = new T.Vector3();
  function span(mesh, a, b) {
    segmentDirection.subVectors(b,a);
    mesh.position.copy(a);
    mesh.scale.y = segmentDirection.length();
    mesh.quaternion.setFromUnitVectors(unitY,segmentDirection.normalize());
  }
  const axis = new T.Vector3(), bend = new T.Vector3();
  // Solve in model space so the pelvis can travel while boot soles stay on the bindings.
  function bendJoint(start, end, hint, upper, lower) {
    axis.subVectors(end,start);
    const distance = Math.max(.001,axis.length());
    axis.multiplyScalar(1/distance);
    bend.subVectors(hint,start);
    bend.addScaledVector(axis,-bend.dot(axis));
    if (bend.lengthSq()<.00001) bend.set(0,0,-1);
    bend.normalize();
    const along = Math.min(distance,(upper*upper-lower*lower+distance*distance)/(2*distance));
    const offset = Math.sqrt(Math.max(0,upper*upper-along*along));
    hint.copy(start).addScaledVector(axis,along).addScaledVector(bend,offset);
  }
  const clamp01 = value => Math.min(1,Math.max(0,value));
  function createAthlete(sport) {
    const root = new T.Group(), chassis = new T.Group(), body = new T.Group();
    root.add(chassis);
    chassis.add(body);
    const snowboarding=sport==='snowboard';
    const head = headwear(sport);
    head.position.set(0,.645,0);
    const jacket=torso(sport);
    body.add(jacket,head);
    const limbs = [-1,1].map(s => makeLimb(sport,s));
    for (const l of limbs) chassis.add(l.upperArm,l.lowerArm,l.upperLeg,l.lowerLeg,l.glove,l.shoe);
    const ski = sport === 'ski' && skiPair(), bike = sport === 'mtb' && bikeGear();
    const deck = sport === 'skate' && skateDeck(), snow=snowboarding && snowBoard();
    chassis.add(ski ? ski.obj : bike ? bike.obj : snow ? snow.obj : deck);
    const ankle = new T.Vector3(), target = new T.Vector3(), poleFacing = new T.Vector3();
    const poleDirections = [-1,1].map(side=>new T.Vector3(side*.14,-.66,.65).normalize());
    const bindingOrientation = new T.Quaternion(), soleTurn = new T.Euler();
    let lastTime=null, flightTime=0, load=0, wheelAngle=0, pedalAngle=0, strideWeight=0;
    function step(view) {
      const t=view.time || 0, speed=view.speed || 0, preview=view.mode==='preview';
      const reset=lastTime===null || t < lastTime;
      const dt=reset ? 0 : Math.min(.12,Math.max(0,t-lastTime));
      lastTime=t;
      const air=clamp01((view.air || 0)/1.2), hit=view.hit || 0, spin=view.trick || 0;
      const flying=!view.rail && (view.grounded===undefined ? air>.015 : !view.grounded);
      flightTime=flying ? (view.airTime ?? (flightTime+dt)) : 0;
      const lift=flying && view.jumpSource!=='drop' ? Math.sin(PI*clamp01(flightTime/.33)) : 0;
      const fold=flying ? air*clamp01((flightTime-.09)/.27) : 0;
      const impact=clamp01(view.landingImpact || 0);
      const charge=view.charging ? .18+.82*clamp01(view.charge || 0) : 0;
      const loadTarget=Math.max(charge,impact);
      load= reset ? loadTarget : T.MathUtils.lerp(load,loadTarget,1-Math.exp(-dt*(loadTarget>load?20:12)));
      const lean=Math.max(-1,Math.min(1,(view.lean || 0)+(preview ? .082*Math.sin(t*.84) : 0)));
      const carve=lean*(1-.78*fold);
      // Positive load moves the skier toward the shovels (-z). The skis are the fixed reference.
      const foreAft=ski || snow ? Math.max(-1,Math.min(1,view.skiLoad || 0)) : 0;
      const tailSit=Math.max(0,-foreAft);
      const breath=Math.sin(t*(preview ? 1.7 : 4.6))*(preview ? .012 : .006);
      const tuck=clamp01((speed-6)/19)*(view.fast ? .95 : .56);
      const ridingRoll=ski ? .022 : bike ? .29 : snow ? .018 : .065;
      chassis.rotation.set((bike ? .12 : .04)*lift + hit*.10,spin,
        -carve*ridingRoll + hit*.045*Math.sin(t*35),'YXZ');
      const pushing=deck && !preview && !view.rail && !flying && charge===0 && impact<.1 &&
        (view.fast===undefined?speed>9.5:view.fast);
      strideWeight=reset ? 0 : T.MathUtils.lerp(strideWeight,Number(Boolean(pushing)),1-Math.exp(-dt*14));
      const stride=strideWeight*(.5-.5*Math.cos(t*4.7));
      if (ski) {
        body.position.set(.255*carve,.888-.123*tuck-.22*load-.10*fold+.079*lift-.095*Math.abs(carve)-.080*tailSit+breath,
          .053+.04*tuck+.105*load+.047*fold-.155*foreAft);
        body.rotation.set(-.29-.24*tuck-.30*load-.13*fold+.13*lift-.24*foreAft,-.13*carve,.08*carve,'YXZ');
      } else if (snow) {
        const edge=-carve*(.52-.19*fold);
        snow.obj.rotation.set(.065*lift-.026*fold,carve*.080,edge,'YXZ');
        snow.obj.position.y=.15*Math.abs(Math.sin(edge));
        snow.obj.updateMatrix();
        body.position.set(carve*.232,.857-.096*tuck-.24*load-.125*fold+.084*lift-.072*Math.abs(carve)-.051*tailSit+breath,
          .047-.151*foreAft+.076*load);
        body.rotation.set(-.21-.22*load-.12*tuck-.17*foreAft,1.06-.17*carve,-carve*.305+.055*foreAft,'YXZ');
      } else if (bike) {
        wheelAngle-=dt*(preview ? .9 : speed)/.354;
        const pumping=clamp01(load+.86*fold+.70*lift);
        const pedalling=preview ? .65 : view.fast===false ? 1.0 : Math.min(7,speed*.31);
        pedalAngle-=dt*(1-pumping)*pedalling;
        pedalAngle-=Math.sin(2*pedalAngle)*pumping*dt*3;
        const travel=.081*load+.018*Math.abs(lean)+.006*(preview?0:1+Math.sin(t*5.7));
        bike.frame.position.y=-travel;
        bike.frame.rotation.x=-.055*load+.025*lift;
        bike.frame.updateMatrix();
        for (const link of bike.links) {
          target.copy(link.mount).applyMatrix4(bike.frame.matrix);
          span(link.mesh,link.axle,target);
        }
        bike.wheels.forEach(wheel=>{wheel.rotation.x=wheelAngle;});
        body.position.set(.041*carve,.979-.156*load-.06*fold+.078*lift+breath-travel,
          .184-.105*load+.06*fold+.035*lift);
        body.rotation.set(-.82-.19*load-.13*fold+.17*lift,.06*carve,.08*carve,'YXZ');
      } else {
        body.position.set(.094*carve,.873-.044*tuck-.271*load-.15*fold+.098*lift+breath,
          .018+.052*load+.024*stride);
        body.rotation.set(-.19-.30*load-.08*fold+.1*lift,1.07+.15*carve,.12*carve,'YXZ');
        const airRoll=Math.sin(Math.min(PI,Math.abs(spin)*.5))*fold*.42;
        deck.rotation.set(.23*lift+.07*fold+.045*charge,0,airRoll+carve*.095);
        // When one axle unloads, rotate the deck about the other axle at ground level.
        const ground=1-clamp01((view.air || 0)*9);
        deck.position.y=ground*(.245*Math.abs(Math.sin(deck.rotation.x))+.108*Math.abs(Math.sin(deck.rotation.z)));
        deck.updateMatrix();
      }
      head.rotation.set(bike ? .55+.07*load : .15+.14*load+.10*foreAft,snow ? -.91+.12*carve : deck ? -.80+.10*carve : -.11*carve+.035*Math.sin(t*1.1),
        -.065*carve,'YXZ');
      body.updateMatrix();
      for (let i=0;i<2;i++) {
        const side=i*2-1, l=limbs[i];
        l.hip.set(side*.105,.008,0).applyMatrix4(body.matrix);
        l.shoulder.set(side*.205,.403,0).applyMatrix4(body.matrix);
        if (ski) {
          const blade=ski.skis[i], inside=side*carve;
          const edging=-carve*(.50+.07*inside);
          blade.rotation.set(.045*lift-.033*fold,-carve*.04,edging);
          blade.position.set(side*(.202+.033*Math.abs(carve)+.025*load),
            .055*Math.abs(Math.sin(edging)), -inside*.087);
          blade.updateMatrix();
          l.foot.set(0,.084,.012).applyMatrix4(blade.matrix);
          l.shoe.quaternion.copy(blade.quaternion);
          l.knee.set(side*.19+.24*carve,.48-.18*load+.025*inside,-.212-.12*load-.05*fold-.10*foreAft);
          const gait=Math.sin(t*(preview?1.0:2.15)+i*PI);
          const plant=clamp01(.27+.32*gait+.50*inside)*(1-fold)*(1-.75*tuck);
          l.hand.set(side*(.317+.112*fold-.039*foreAft)+.070*carve,
            .895+.065*lift-.235*load-.085*tuck+.074*fold-.084*plant-.056*foreAft+breath,
            -.294-.09*tuck-.107*plant+.117*load-.185*foreAft);
          l.elbow.set(side*(.37+.045*fold)+.093*carve,1.04-.14*load-.05*foreAft,.079+.02*side*carve-.115*foreAft);
          const pole=ski.poles[i];
          pole.position.copy(l.hand);
          // A planted tip touches the snow while the trailing pole swings clear.
          const lateral=side*(.14+.14*fold);
          const clearance=.018+.175*(1-plant)+.20*fold;
          const drop=Math.min(.90,Math.max(.23,l.hand.y-clearance));
          const trail=Math.sqrt(Math.max(.002,.8777-lateral*lateral-drop*drop));
          poleFacing.set(lateral,-drop,trail).normalize();
          pole.quaternion.setFromUnitVectors(poleDirections[i],poleFacing);
        } else if (snow) {
          const mount=snow.mounts[i];
          l.foot.set(0,.040,-.004).applyMatrix4(mount.matrix).applyMatrix4(snow.obj.matrix);
          l.shoe.quaternion.copy(snow.obj.quaternion).multiply(mount.quaternion);
          l.knee.set(-.145+.24*carve,.48-.14*load,-side*.252-.078*foreAft);
          const reach=.075*fold+.07*Math.abs(carve);
          l.hand.set(carve*.14+side*(.275+reach),.925-.31*load+.16*fold+.10*lift-.12*side*carve+breath,
            -side*(.367+.055*fold)-.082*foreAft);
          l.elbow.set(carve*.097+side*(.252+reach),1.035-.20*load+.085*fold,-side*.207);
          target.subVectors(l.hand,l.shoulder);
          if (target.lengthSq()>.575*.575) l.hand.copy(l.shoulder).add(target.setLength(.575));
        } else if (bike) {
          const a=pedalAngle+i*PI, cadence=Math.sin(a);
          bike.cranks[i].rotation.x=a;
          const pedal=bike.pedals[i];
          pedal.position.set(side*.117,.348-.125*cadence,.063+.125*Math.cos(a));
          l.foot.set(pedal.position.x,pedal.position.y+.013,pedal.position.z-.015).applyMatrix4(bike.frame.matrix);
          bindingOrientation.setFromEuler(soleTurn.set(-.06*cadence,0,.02*side));
          l.shoe.quaternion.copy(bike.frame.quaternion).multiply(bindingOrientation);
          l.knee.set(side*(.182+.024*cadence),.68-.10*load,-.135-.055*load+.048*Math.cos(a));
          l.hand.set(side*.268,.925,-.449).applyMatrix4(bike.frame.matrix);
          l.elbow.set(side*(.33+.042*load),1.09-.13*load+breath,-.269+.024*side*carve);
        } else {
          l.foot.set(side*.017,.098,-side*.239).applyMatrix4(deck.matrix);
          l.knee.set(-.146+carve*.072-.10*load,.48-.12*load,-side*.239-.047);
          if (side<0) {
            l.foot.x+=.22*stride;
            l.foot.z+=.31*stride*Math.sin(t*4.7);
            l.foot.y-=.09*stride;
            l.knee.x+=.115*stride;
          }
          const balance=.12*fold+.08*lift+(view.rail ? .12 : 0);
          l.elbow.set(side*(.32+balance),1.04-.27*load+.14*fold+breath,-side*.23);
          l.hand.set(side*(.425+balance+.065*load),.91-.32*load+.27*fold+.13*lift-.13*side*carve+breath,
            -side*(.283+.05*load));
          target.subVectors(l.hand,l.shoulder);
          if (target.lengthSq()>.575*.575) l.hand.copy(l.shoulder).add(target.setLength(.575));
          bindingOrientation.setFromEuler(soleTurn.set(0,1.13+side*.17-(side<0 ? .72*stride : 0),0));
          l.shoe.quaternion.copy(deck.quaternion).multiply(bindingOrientation);
        }
        l.shoe.position.copy(l.foot);
        ankle.set(0,.095,0).applyQuaternion(l.shoe.quaternion).add(l.foot);
        bendJoint(l.hip,ankle,l.knee,.411,.397);
        bendJoint(l.shoulder,l.hand,l.elbow,.303,.286);
        span(l.upperLeg,l.hip,l.knee);
        span(l.lowerLeg,l.knee,ankle);
        span(l.upperArm,l.shoulder,l.elbow);
        span(l.lowerArm,l.elbow,l.hand);
        l.glove.position.copy(l.hand);
      }
    }
    // In the board stance the arms balance outside the useful helmet view. Keeping
    // only the shins, boots and deck in this view also clears the bent front knee.
    const croppedLimbs=deck || snow
      ? limbs.flatMap(l=>[l.upperArm,l.lowerArm,l.glove,l.upperLeg])
      : limbs.map(l=>l.upperArm);
    const headGear=[head,jacket,...croppedLimbs];
    let helmet=false;
    function setHelmet(value) {
      if(helmet===value)return;
      helmet=value;
      for(const mesh of headGear)mesh.visible=!helmet;
    }
    return {root,step,setHelmet,eye(out){return head.getWorldPosition(out)}};
  }
  window.RidgeRider = {
    create() {
      const object = new T.Group();
      const athletes = {};
      let active, helmet=false;
      function update(view) {
        let sport = ['ski','mtb','skate'].includes(view.sport) ? view.sport : 'ski';
        if(sport==='ski' && view.equipment==='snowboard')sport='snowboard';
        if (!athletes[sport]) {
          athletes[sport] = createAthlete(sport);
          object.add(athletes[sport].root);
        }
        if (active !== athletes[sport]) {
          if (active) active.root.visible = false;
          active = athletes[sport];
          active.root.visible = true;
          active.setHelmet(helmet);
        }
        active.step(view);
      }
      update({sport:'ski',mode:'preview',time:0});
      return {object,update,eye(out){return active.eye(out)},setHelmet(value){helmet=value;active.setHelmet(value)}};
    }
  };
})();
