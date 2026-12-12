(() => {
  'use strict';
  function create(T,scene){
    // Sample the wake at 30 Hz, keeping the newest segment attached to the
    // moving glove every frame. A long trail fades to transparent, never grey.
    const count=27,interval=1/30,history=new Float32Array(count*6);
    const vertices=new Float32Array(count*12),colors=new Float32Array(count*16);
    for(let j=0;j<count;j++)for(let i=0;i<4;i++){
      const opacity=(1-(j+i%2)/count)**1.6;
      colors.set([1,1,1,opacity],(j*4+i)*4);
    }
    const geometry=new T.BufferGeometry();
    const buffer=new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('position',buffer);
    geometry.setAttribute('color',new T.BufferAttribute(colors,4));
    const material=new T.LineBasicMaterial({vertexColors:true,color:0xe5f4ff,transparent:true,depthWrite:false});
    const lines=new T.LineSegments(geometry,material);
    lines.frustumCulled=false;lines.visible=false;scene.add(lines);
    let next=0,size=0,time=0;
    const tip=new T.Vector3(),cursor=new T.Vector3();
    function reset(){next=size=time=0;lines.visible=false}
    function update(s,root,dt){
      if(s.gear!=='wingsuit'||s.grounded){reset();return}
      if(!dt)return;
      time+=dt;
      const sample=!size||time>=interval;
      root.updateWorldMatrix(true,false);
      for(let side=0;side<2;side++){
        tip.copy(root.userData.wingTips[side]).applyMatrix4(root.matrixWorld);
        cursor.copy(tip);
        for(let j=0;j<size;j++){
          const prev=(next-j-1+count)%count;
          const index=j*12+side*6;
          cursor.toArray(vertices,index);
          cursor.fromArray(history,prev*6+side*3).toArray(vertices,index+3);
        }
        if(sample)tip.toArray(history,next*6+side*3);
      }
      material.opacity=Math.min(.73,.15+.008*(s.speed||0)+.26*(s.proximity||0));
      buffer.needsUpdate=true;geometry.setDrawRange(0,size*4);lines.visible=size>0;
      if(sample){next=(next+1)%count;size=Math.min(size+1,count);time%=interval}
    }
    return {update,reset};
  }
  globalThis.ValleyContrails={create};
})();
