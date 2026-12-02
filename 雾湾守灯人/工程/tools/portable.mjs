// Create a standalone local edition from the same entry point, without an HTTP server.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath} from 'node:url';
import {build} from 'vite';
const root=fileURLToPath(new URL('../',import.meta.url));
const out=process.argv[2];if(!out)throw Error('Pass an output HTML path.');
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'stormward-portable-'));
const data=(mime,bytes)=>'data:'+mime+';base64,'+Buffer.from(bytes).toString('base64');
try{
 const media={};for(let i=1;i<=9;i++)media['ui/'+i+'.webp']=data('image/webp',await fs.readFile(path.join(root,'public/ui/'+i+'.webp')));
 for(let i=1;i<=5;i++)media['sfx/step'+i+'.ogg']=data('audio/ogg',await fs.readFile(path.join(root,'public/sfx/step'+i+'.ogg')));
 media['manifest']=data('application/json','[]');
 await build({root,configFile:path.join(root,'vite.config.mjs'),build:{outDir:temp,emptyOutDir:false,modulePreload:false},plugins:[{
   name:'stormward-embedded-media',enforce:'pre',
   transform(code,id){
     if(id.endsWith('/src/hud.js'))return code.replace('img.src = `${art}${i + 1}.webp`','img.src = window.stormwardMedia[`${art}${i + 1}.webp`]');
     if(id.endsWith('/src/sound.js'))return code.replace('fetch(`${RECORDINGS}manifest.json`)','fetch(window.stormwardMedia.manifest)').replace('fetch(`sfx/step${i}.ogg`)','fetch(window.stormwardMedia[`sfx/step${i}.ogg`])');
   }
 }]});
 let html=await fs.readFile(path.join(temp,'index.html'),'utf8'),cssName=html.match(/href="\.\/assets\/([^"]+\.css)"/)[1],main=html.match(/src="\.\/assets\/([^"]+\.js)"/)[1];
 let css=await fs.readFile(path.join(temp,'assets',cssName),'utf8');
 css=css.replace('url(../ui/harbour.webp)','url('+data('image/webp',await fs.readFile(path.join(root,'public/ui/harbour.webp')))+')');
 const imports={}, jsNames=(await fs.readdir(path.join(temp,'assets'))).filter(n=>n.endsWith('.js'));
 for(const name of jsNames){
   let js=await fs.readFile(path.join(temp,'assets',name),'utf8');
   for(const dep of jsNames)js=js.replaceAll('./'+dep,'stormward/'+dep);
   imports['stormward/'+name]=data('text/javascript',js);
 }
 const notes={};
 for(const [key,file] of Object.entries({'LICENSE.txt':'LICENSE','CREDITS.md':'public/CREDITS.md','Engine notices':'vendor/three-avbd/THIRD_PARTY_NOTICES.md','Engine license':'vendor/three-avbd/LICENSE','Bundle licenses':'dist/THIRD-PARTY-NOTICES.md','CC0':'public/LICENSES/CC0-1.0.txt','CC-BY-4.0':'public/LICENSES/CC-BY-4.0.txt'}))notes[key]=await fs.readFile(path.join(root,file),'utf8');
 const safe=o=>JSON.stringify(o).replaceAll('<','\\u003c');
 html=html.replace(/<script type="module" crossorigin src="[^"]+"><\/script>/,'').replace(/<link rel="modulepreload"[^>]+>/g,'').replace(/<link rel="stylesheet"[^>]+>/,'<style>'+css+'</style>');
 const embedded='<script>window.stormwardMedia='+safe(media)+';const notes='+safe(notes)+';document.addEventListener("click",e=>{const a=e.target.closest("a");if(!a)return;const k=a.getAttribute("href").replace(/^\\.\\//,"");if(!notes[k])return;e.preventDefault();const url=URL.createObjectURL(new Blob([notes[k]],{type:"text/plain;charset=utf-8"}));window.open(url,"_blank","noopener");setTimeout(()=>URL.revokeObjectURL(url),60000)});</script>';
 html=html.replace('</head>',embedded+'<script type="importmap">'+safe({imports})+'</script></head>').replace('</body>','<script type="module">import "stormward/'+main+'";</script></body>');
 await fs.writeFile(path.resolve(out),html);
 console.log('Standalone HTML written, '+Buffer.byteLength(html)+' bytes.');
}finally{await fs.rm(temp,{recursive:true,force:true});}
