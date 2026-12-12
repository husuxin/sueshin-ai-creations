// Build from the documented CC0 source files.
// Run in the source download directory with V set to the valley directory.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {NodeIO}=require('@gltf-transform/core'),{MeshoptSimplifier:opt}=require('meshoptimizer');
const sharp=require('sharp');
const out=(name,v)=>fs.writeFileSync(path.resolve(process.env.V,'assets/alpine',name+'.js'),v);
const enc=typed=>Buffer.from(typed.buffer,typed.byteOffset,typed.byteLength).toString('base64');

async function webp(input,size,quality=81){
 const raw=await sharp(input).resize({width:size,withoutEnlargement:true}).webp({quality}).toBuffer();
 return 'data:image/webp;base64,'+raw.toString('base64');
}
// Container for one fixed-format indexed primitive. Position precision is at
// worst 0.05 mm on a 3 m module. Normals are signed, UVs may tile beyond 1.
function pack(prim){
 const p=prim.getAttribute('POSITION').getArray(),n=prim.getAttribute('NORMAL').getArray(),t=prim.getAttribute('TEXCOORD_0').getArray();
 const ix=Uint32Array.from(prim.getIndices().getArray());
 const [remap,count]=opt.compactMesh(ix);
 if(count>65535)throw Error('Exceeded uint16 budget');
 const xyz=new Int16Array(count*3),nor=new Int8Array(count*3),uv=new Int16Array(count*2);
 let span=.0001,wrap=1.0001;
 for(const v of p)span=Math.max(span,Math.abs(v));
 for(const v of t)wrap=Math.max(wrap,Math.abs(v));
 for(let i=0;i<remap.length;i++){
   const k=remap[i];if(k>=count)continue;
   for(let j=0;j<3;j++){xyz[k*3+j]=Math.round(p[i*3+j]*32767/span);nor[k*3+j]=Math.round(n[i*3+j]*127)}
   for(let j=0;j<2;j++)uv[k*2+j]=Math.round(t[i*2+j]*32767/wrap);
 }
 return {span,wrap,vertices:count,triangles:ix.length/3,positions:enc(xyz),normals:enc(nor),uv:enc(uv),indices:enc(Uint16Array.from(ix))};
}
async function material(diff,nor,arm,size){
 const data={color:await webp(diff,size,85)};
 if(nor)data.normal=await webp(nor,Math.min(size,640));
 if(arm)data.orm=await webp(arm,Math.min(size,384),78);
 return data;
}
async function run(){
 await opt.ready;
 const io=new NodeIO(),lodging=await io.read('chalet.glb');
 const primitive=lodging.getRoot().listMeshes()[0].listPrimitives()[0];
 const t=primitive.getMaterial(),img=t=>Buffer.from(t.getImage());
 const hut={geometry:pack(primitive),material:await material(img(t.getBaseColorTexture()),img(t.getNormalTexture()),img(t.getMetallicRoughnessTexture()),1536)};
 const raw=JSON.parse(fs.readFileSync('modular_factory_facade.gltf'));
 // The buffer contains whole blocks of alternatives. Strip unselected primitives
 // and omit unused source images before parsing the selected accessor ranges.
 const bin=fs.readFileSync(raw.buffers[0].uri);
 const bays={},materials={},sections=['window_centered_double_01','window_tall_large_01','door_recessed_large_01','door_garage_centered_01'];
 const names=['trim_01','windows','glass','garage','brick','doors'];
 for(const id of sections){
   const parts=bays[id]=[];
   for(const name of ['wall_'+id,id]){
     const m=raw.nodes.find(i=>i.name===name);
     for(const prim of raw.meshes[m.mesh].primitives){
       function read(id){
         const a=raw.accessors[id],v=raw.bufferViews[a.bufferView],len={VEC3:3,VEC2:2,SCALAR:1}[a.type];
         if(v.byteStride)throw Error('Expected packed attributes');
         const type=({5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType];
         const values=new type(bin.buffer,bin.byteOffset+(v.byteOffset||0)+(a.byteOffset||0),a.count*len);
         return {getArray:()=>values};
       }
       const geo=pack({getIndices:()=>read(prim.indices),getAttribute:id=>read(prim.attributes[id])});
       parts.push({key:names[prim.material],geo});
     }
   }
 }
 for(const name of [...names,'weathered_plank_siding','concrete_wall_004','grey_roof_tiles']){
   if(name==='glass')continue;
   const file=x=>names.includes(name)?'modular_factory_facade_'+name+'_'+x+'_1k.jpg':name+'_'+(x==='diff'?'Diffuse':x)+'.jpg';
   materials[name]=await material(file('diff'),file('nor_gl'),file('arm'),['brick','weathered_plank_siding'].includes(name)?768:512);
 }
 const catalog={hut,bays,materials};
 out('buildings','// Mint Mountain Chalet and Poly Haven CC0 facade modules. See CREDITS.md.\nglobalThis.ValleyBuildings='+JSON.stringify(catalog)+';\n');
 console.log('Asset bytes',JSON.stringify(catalog).length);
}
run().catch(error=>{console.error(error);process.exitCode=1});
