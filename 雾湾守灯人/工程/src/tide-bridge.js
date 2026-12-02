import * as T from 'three';

// A second walkable surface, shared by the camera walk and the dash. Terrain still owns the floor outside it.
export function createTideBridge(scene,world){
  const g=new T.Group();scene.add(g);g.visible=false;
  const planks=[], material=new T.MeshStandardMaterial({color:0x559290,emissive:0x174440,roughness:.7});
  const trim=new T.MeshBasicMaterial({color:0xb8f0da});
  for(let i=0;i<16;i++){
    const slice=new T.Group();g.add(slice);slice.position.z=i*.67+.33;
    const board=new T.Mesh(new T.BoxGeometry(2.18,.12,.62),material);slice.add(board);
    for(const side of [-1,1]){const light=new T.Mesh(new T.BoxGeometry(.048,.028,.53),trim);light.position.set(side*.97,.077,0);slice.add(light);}
    planks.push(slice);
  }
  const walk=world.walk.bind(world);let age=0;
  world.walk=(x,z,y)=>{
    const ground=walk(x,z,y);if(!g.visible)return ground;
    const dx=x-g.position.x,dz=z-g.position.z,c=Math.cos(g.rotation.y),s=Math.sin(g.rotation.y),across=c*dx-s*dz,along=s*dx+c*dz;
    return Math.abs(across)<1.1&&along>=-.25&&along<Math.min(10.72,age*19)&&g.position.y+.1<=y+.8?Math.max(ground,g.position.y+.1):ground;
  };
  function cast(walker){
    g.position.copy(walker.feet);g.position.y=Math.max(world.water,world.walk(g.position.x,g.position.z,g.position.y))+.18;
    g.rotation.y=walker.yaw;age=0;g.visible=true;planks.forEach(p=>p.visible=false);
  }
  function update(dt){
    if(!g.visible)return;
    age+=dt;
    if(age>=16){g.visible=false;return;}
    planks.forEach((p,i)=>{const f=T.MathUtils.clamp((age-i*.035)*5,0,1);p.visible=f>0;p.scale.set(1,1,f);p.position.y=-.4*(1-f);});
    trim.color.setHex(age>13 && Math.sin(age*9)<0?0x5e958f:0xb8f0da);
  }
  return {cast,update,clear(){g.visible=false;}};
}
