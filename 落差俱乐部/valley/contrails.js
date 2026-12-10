(() => {
  'use strict';
  function create(T,scene){
    const count=28,points=new Float32Array(count*2*3),vertices=new Float32Array((count-1)*12),colors=new Float32Array(vertices.length);
    for(let i=0;i<count-1;i++)colors.fill(.18+.62*(i/(count-1)),i*12,i*12+12);
    const g=new T.BufferGeometry(),buffer=new T.BufferAttribute(vertices,3).setUsage(T.DynamicDrawUsage);
    g.setAttribute('position',buffer);g.setAttribute('color',new T.BufferAttribute(colors,3));
    const lines=new T.LineSegments(g,new T.LineBasicMaterial({vertexColors:true,color:0xbdd9e4,transparent:true,opacity:.47,depthWrite:false}));
    lines.frustumCulled=false;lines.visible=false;scene.add(lines);
    let pointer=0,n=0,t=0;const tip=new T.Vector3();
    return {update(s,root,dt){
      if(s.gear!=='wingsuit'||s.grounded){lines.visible=false;n=t=0;return}
      t+=dt;if(t<.026&&n)return;t=0;
      for(let i=0;i<2;i++){tip.set(i?.72:-.72,1.19,-.065);root.localToWorld(tip);tip.toArray(points,pointer*6+i*3)}
      pointer=(pointer+1)%count;n=Math.min(n+1,count);
      for(let j=0;j<n-1;j++)for(let i=0;i<2;i++){
        const a=(pointer-n+j+count)%count,b=(a+1)%count,k=j*12+i*6;
        for(let k0=0;k0<3;k0++){vertices[k+k0]=points[a*6+i*3+k0];vertices[k+3+k0]=points[b*6+i*3+k0]}
      }
      buffer.needsUpdate=true;g.setDrawRange(0,(n-1)*4);lines.visible=n>1;
    },reset(){n=t=0;lines.visible=false}};
  }
  globalThis.ValleyContrails={create};
})();
