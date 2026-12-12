// Read the indexed, quantized glTF primitives produced by tools/pack-assets.cjs.
// No URL or external loader is needed when the game is opened via file://.
(() => {
  'use strict';
  const decoded=new WeakMap(),maps=new Map(),tasks=[];
  function unpack(text,Type){
    if(Uint8Array.fromBase64)return new Type(Uint8Array.fromBase64(text).buffer);
    const binary=atob(text),bytes=new Uint8Array(binary.length);
    for(let i=0;i<bytes.length;i++)bytes[i]=binary.charCodeAt(i);
    return new Type(bytes.buffer);
  }
  function geometry(T,src){
    if(decoded.has(src))return decoded.get(src);
    const g=new T.BufferGeometry();
    function channel(id,str,Type,dim,scale){
      const ar=unpack(str,Type);
      if(ar.length!==src.vertices*dim)throw Error('Invalid mesh channel '+id);
      g.setAttribute(id,new T.BufferAttribute(Float32Array.from(ar,v=>v*scale),dim));
    }
    channel('position',src.positions,Int16Array,3,src.span/32767);
    channel('normal',src.normals,Int8Array,3,1/127);
    channel('uv',src.uv,Int16Array,2,src.wrap/32767);
    g.setIndex(new T.BufferAttribute(unpack(src.indices,Uint16Array),1));
    decoded.set(src,g);return g;
  }
  function texture(T,src,linear=false,flipY=false){
    if(!src||typeof Image==='undefined')return null;
    if(maps.has(src))return maps.get(src);
    const im=new Image(),t=new T.Texture(im);
    t.flipY=flipY;t.anisotropy=4;
    if(!linear)t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping;maps.set(src,t);
    im.src=src;tasks.push(im.decode().then(()=>{t.needsUpdate=true}));
    return t;
  }
  globalThis.ValleyAssets={geometry,texture,unpack,ready:()=>Promise.all(tasks)};
})();
