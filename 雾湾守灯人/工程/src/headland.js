import * as T from 'three';
import {craft,TAU,sweeper} from './harbour-craft.js';
import {glowTexture} from './harbour-beacons.js';
import {rng} from './noise.js';

// The old light rests on cliffs beyond the walkable shoreline. Bake the
// masonry into one mesh; only its optics, atmosphere and cinders move.
export function makeHeadland(scene,air,night) {
  const random=rng(8631), masonry=craft(), windows=craft();
  const slate='#43505a',stone='#8c887c',trim='#b6aa8d',copper='#ab7941';
  const peak={x:1,z:-103},gold='#ffcf7a';
  function crag(x,z,h,w){
    const geometry=new T.IcosahedronGeometry(1,1);
    const p=geometry.attributes.position;
    for(let j=0;j<p.count;j++){
      const px=p.getX(j),py=p.getY(j),pz=p.getZ(j);
      const roughness=1+.12*Math.sin(px*5.3+py*8.7+pz*1.3);
      p.setXYZ(j,px*roughness+.19*py,py*roughness,pz*roughness);
    }
    geometry.computeVertexNormals();
    masonry.add(geometry,random()<.55?'#516064':'#69695d',x,h*.21-3,z,
      [0,random()*TAU,random()*.22-.11],[w,h*.83,w*.84]);
  }
  for(let i=0;i<117;i++){
    const a=TAU*i/117,r=112+random()*36;
    const h=6+random()*15+15*Math.pow(Math.abs(Math.sin(a*3+1)),5);
    crag(Math.sin(a)*r,Math.cos(a)*r,h,6+random()*10);
  }
  for(let i=0;i<25;i++){
    const a=i*2.4,r=4+random()*25;
    crag(peak.x+Math.cos(a)*r,peak.z+Math.sin(a)*r,29-r*.57+random()*7,6+random()*6);
  }
  // A broken causeway, with individual arch stones and missing parapets.
  for(let i=-7;i<=7;i++){
    const x=14*i+2,z=-96;
    if(i===-3||i===4)continue;
    const height=(i===-2||i===5)?10:20;
    masonry.box(slate,x,height/2-2,z,3.6,height+4,5.2);
    masonry.box(stone,x,height-.35,z,4.2,.85,5.7);
    for(const side of [-1,1]){
      masonry.box(stone,x+side*1.57,height*.43,z+2.49,.5,height*1.15,1.15);
      masonry.box(trim,x+side*1.57,height,z+2.49,.69,.5,1.24);
    }
    if(height<20)continue;
    const broken=[-4,3,7].includes(i);
    for(let j=0;j<(broken?4:17);j++){
      const a=(j+.5)*Math.PI/17;
      const rib=new T.BoxGeometry(1.42,1.13,4.7);
      masonry.add(rib,j%3?stone:trim,x+7-6*Math.cos(a),13.1+6*Math.sin(a),z,[0,0,-a]);
    }
    if(!broken){
      for(let j=0;j<14;j++){
        const under=13.1+Math.sqrt(Math.max(0,36-(j-6.5)**2));
        const fill=19.8-under;
        masonry.box(slate,x+.5+j,19.8-fill/2,z,1.02,fill,4.3);
      }
      masonry.box(stone,x+7,19.79,z,14,1.44,4.7);
      masonry.box(trim,x+7,20.56,z,14,.28,5.12);
      for(let j=0;j<8;j++)if(random()>.24)masonry.box(slate,x+j*1.75,21.11,z+2.16,1.36,1.05,.57);
    }
    if(i%2===0){
      masonry.lathe(stone,x,20,z,[[1.9,0],[1.62,2.5],[1.8,2.9],[1.8,3.4],[1.3,3.65],[0,8.4]],8);
      windows.box(gold,x,21.77,z+1.79,.38,1.37,.08);
    }
  }

  function tower(x,z,base,s,principal){
    const body=[[7,-5],[7,1],[6.2,1.5],[5,3],[4.9,4],[4.7,4.8],[3.5,18],[4.3,19],[4.3,20],[0,20]];
    // Leave the lantern chamber open between the mullions.
    masonry.lathe(stone,x,base,z,body.map(([r,y])=>[r*s,y*s]),16);
    for(const level of [3,8,14,19.55,25.6]){
      const radius=level===3?5.5:level===8?4.75:level===14?4.2:4.58;
      masonry.lathe(trim,x,base+s*level,z,[[radius*s,0],[radius*s,s*.36]],16);
    }
    for(let i=0;i<12;i++){
      const a=i*TAU/12,dx=Math.sin(a),dz=Math.cos(a);
      masonry.spar(slate,[x+dx*5.78*s,base,z+dz*5.78*s],[x+dx*3.91*s,base+19*s,z+dz*3.91*s],.62*s,.25*s);
      if(principal){
        masonry.box('#524d48',x+dx*3.61,base+14,z+dz*3.61,.6,9.7,.47,[0,a,0]);
        masonry.spar(copper,[x+dx*4.51,base+26,z+dz*4.51],[x,base+35,z],.11,.02);
      }
      masonry.spar(copper,[x+dx*3.23*s,base+20*s,z+dz*3.23*s],[x+dx*3.23*s,base+26*s,z+dz*3.23*s],.2*s);
      if(i%2===0){
        windows.box(gold,x+dx*4.38*s,base+10.7*s,z+dz*4.38*s,.38*s,2.8*s,.3*s,[0,a,0]);
        masonry.spar(slate,[x+dx*4.12*s,base+25.6*s,z+dz*4.12*s],[x+dx*4.12*s,base+32*s,z+dz*4.12*s],.43*s,.015);
      }
    }
    windows.lathe(gold,x,base+20*s,z,[[2.99*s,0],[2.99*s,5.44*s]],12);
    for(const dh of [20.2,25.42])masonry.add(new T.CylinderGeometry(4.48*s,4.32*s,.69*s,16),slate,x,base+dh*s,z);
    masonry.add(new T.CylinderGeometry(3.61*s,5.36*s,18.4*s,16),'#736957',x,base+10.4*s,z);
    masonry.add(new T.ConeGeometry(4.19*s,8.9*s,16),'#303942',x,base+30.31*s,z);
    masonry.lathe(slate,x,base+26*s,z,[[4.6*s,0],[2.6*s,1.9*s],[1.4*s,3.8*s],[.15*s,9*s]],16);
    if(principal){
      for(let i=0;i<42;i++){
        const a=i*TAU/42;
        masonry.box(copper,x+Math.sin(a)*10,base+23+Math.cos(a)*10,z,.15,i%3?.85:1.65,.3,[0,0,-a]);
      }
    }
  }
  tower(peak.x,peak.z,19,1,true);
  for(const [dx,dz,y,s] of [[-8,3,20,.57],[9,-2,16,.74],[15,5,14,.49],[-15,-6,15,.43]]){
    tower(peak.x+dx,peak.z+dz,y,s,false);
  }
  for(const [x,z,scale] of [[-69,-89,.76],[93,-54,.95],[-102,19,1.14],[16,106,.74]])tower(x,z,10,scale,false);

  // Evergreen silhouettes break up the ridgeline between the stone piers.
  for(let i=0;i<155;i++){
    const angle=random()*TAU, r=92+random()*16;
    const x=r*Math.cos(angle),z=r*Math.sin(angle), h=4+random()*11;
    masonry.spar('#313b35',[x,-2,z],[x,h*.91,z],.22,.065);
    for(let j=0;j<3;j++){
      const w=(.18-j*.029)*h;
      masonry.add(new T.ConeGeometry(w,h*.51,6),'#1b3739',x,h*(.43+j*.16),z,[0,angle,0]);
    }
  }
  const rock=masonry.build(scene);
  rock.material=new T.ShaderMaterial({
    vertexColors:true,side:T.DoubleSide,
    uniforms:{sun:air.uniforms.uSun,haze:air.uniforms.uHaze,clock:air.uniforms.uNow},
    vertexShader:`varying vec3 p,n,tint;void main(){
      p=position;n=normal;tint=color;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec3 p,n,tint;uniform vec3 sun,haze;uniform float clock;
    float hash(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec3 N=normalize(n);
      float d=distance(cameraPosition,p);
      float side=dot(N,sun)*.37+.52;
      vec3 colour=tint*(vec3(.16,.22,.285)+vec3(.95,.76,.48)*side*side);
      float course=floor(p.y*1.55);
      float block=hash(vec2(course,floor((p.x+p.z)*.62+mod(course,2.)*.5)));
      colour*=.74+.32*block;
      float seam=smoothstep(.0,.12,fract(p.y*1.55));
      colour*=.8+.2*seam;
      colour+=vec3(.14,.081,.024)*pow(max(0.,dot(N,sun)),5.);
      float fog=1.-exp(-d*${night?'.0052':'.0044'});
      float belt=exp(-abs(p.y-7.-2.6*sin(p.x*.055+clock*.075))*.184);
      fog=min(.94,fog+belt*.32)*(1.-.51*smoothstep(17.,40.,p.y));
      vec3 horizon=mix(haze,vec3(${night?'.12,.226,.34':'.76,.68,.51'}),.24+belt*.25);
      gl_FragColor=vec4(mix(colour*${night?'.51':'1.'},horizon,fog),1.);
    }`
  });
  const lights=windows.build(scene);
  lights.material=new T.MeshBasicMaterial({color:new T.Color(3.9,1.87,.43)});
  const lens=new T.Group();
  lens.position.set(peak.x,42,peak.z);
  scene.add(lens);
  const globe=new T.Sprite(new T.SpriteMaterial({map:glowTexture(),blending:T.AdditiveBlending,depthWrite:false}));
  globe.position.z=4;globe.scale.setScalar(24);lens.add(globe);
  const hoops=[];
  for(const [radius,x,z] of [[10,.08,.3],[12,1.15,-.45]]){
    const hoop=new T.Mesh(new T.TorusGeometry(radius,.135,6,96),new T.MeshBasicMaterial({color:new T.Color(2.38,1.27,.36)}));
    hoop.rotation.set(x,0,z);lens.add(hoop);hoops.push(hoop);
  }
  const ray=sweeper(lens);ray.scale.set(9,4,4);
  // A single instanced layer of drifting, depth-tested mist catches the light
  // between overlapping banks. Thin it out before it reaches the player's eye.
  const fog=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    uniforms:{clock:air.uniforms.uNow,sky:air.uniforms.uHaze,light:air.uniforms.uHazeSun,sun:air.uniforms.uSun},
    depthWrite:false,transparent:true,
    vertexShader:`uniform float clock;varying vec2 st;varying float alpha,seed;varying vec3 d;
    void main(){
      vec3 base=instanceMatrix[3].xyz;
      seed=base.x+base.z;
      base.x+=3.1*sin(seed+clock*.042);
      vec4 v=viewMatrix*vec4(base,1.);
      d=base-cameraPosition;
      alpha=smoothstep(6.,24.,-v.z);
      v.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
      st=uv;
      gl_Position=projectionMatrix*v;
    }`,
    fragmentShader:`uniform float clock;uniform vec3 sky,light,sun;varying vec2 st;varying float alpha,seed;varying vec3 d;
    void main(){
      vec2 q=2.*st-1.;
      q.y+=.11*sin(8.*q.x+clock*.19+seed)+.086*sin(15.*q.x-clock*.095);
      float density=max(0.,1.-dot(q,q));
      vec3 colour=mix(sky,light,pow(max(0.,dot(normalize(d),sun)),3.));
      gl_FragColor=vec4(colour*1.28,density*density*alpha*.23);
    }`
  }),38);
  const transform=new T.Object3D();
  for(let i=0;i<fog.count;i++){
    const a=TAU*i/fog.count,r=27+random()*60;
    transform.position.set(r*Math.cos(a),.7+random()*3.4,r*Math.sin(a));
    transform.scale.set(19+random()*33,2+random()*5,1);
    transform.updateMatrix();fog.setMatrixAt(i,transform.matrix);
  }
  fog.frustumCulled=false;scene.add(fog);
  const motes=new T.BufferGeometry(),positions=new Float32Array(320*3);
  for(let i=0;i<positions.length;i++)positions[i]=random();
  motes.setAttribute('position',new T.BufferAttribute(positions,3));
  const cinders=new T.Points(motes,new T.ShaderMaterial({
    uniforms:{clock:air.uniforms.uNow},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`uniform float clock;varying float fade;
    void main(){
      float a=position.z*64.+clock*.57;
      vec3 offset=vec3(clock*.36+sin(a)*.63,cos(a)*.38-clock*.095,sin(a*.6));
      vec3 span=vec3(45.,11.,45.);
      vec3 p=mod(position*span+offset-cameraPosition+span*.5,span)-span*.5;
      fade=(.36+.31*sin(a))*(1.-smoothstep(.34,.5,max(max(abs(p.x)/45.,abs(p.z)/45.),abs(p.y)/11.)));
      gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
      gl_PointSize=clamp(48./max(gl_Position.w,.1),1.,6.);
    }`,
    fragmentShader:`varying float fade;void main(){
      float r=length(gl_PointCoord-.5);
      gl_FragColor=vec4(1.,.62,.22,fade*(1.-smoothstep(.05,.49,r)));
    }`
  }));
  cinders.frustumCulled=false;scene.add(cinders);
  return ()=>{
    const t=air.uniforms.uNow.value;
    globe.material.opacity=.72+.07*Math.sin(t*2.1);
    hoops[1].rotation.y=.34*Math.sin(t*.11);
    ray.rotation.y=t*.195;
  };
}
