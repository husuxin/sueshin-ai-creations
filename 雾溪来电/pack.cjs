// 从便于维护的源文件打包，分享时只需带走「雾溪来电.html」。
const fs=require('node:fs'),path=require('node:path');
const read=(p,format='utf8')=>fs.readFileSync(path.join(__dirname,p),format);
const imgs=Object.fromEntries(fs.readdirSync(path.join(__dirname,'assets')).filter(f=>f.endsWith('.webp')).map(f=>[f.split('.')[0],'data:image/webp;base64,'+read('assets/'+f,'base64')]));
const html=read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,f)=>`<style>\n${read(f)}\n</style>`)
  .replace(/<script src="([^"]+)"><\/script>/g,(_,f)=>`<script>\n${read(f)}\n</script>`)
  .replace("const pathTo=id=>'assets/'+id+'.webp';",()=>`const images=${JSON.stringify(imgs)};\nconst pathTo=id=>images[id];`);
if(html.includes('assets/')||Object.keys(imgs).length!==9)throw Error('Asset manifest changed');
fs.writeFileSync(path.join(__dirname,'雾溪来电.html'),html);
