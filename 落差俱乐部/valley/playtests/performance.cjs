// Optional benchmark. Run with Playwright and Chromium installed locally.
// After the output path, optionally list gear ids, e.g. bike horse surf.
// Pass CHROME_BIN to select a system browser. JSON is written only when an output path is supplied.
'use strict';
const {chromium}=require('playwright');
const {pathToFileURL}=require('node:url'),path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),url=pathToFileURL(root+'/index.html').href;
const runs=[['ski','free','noon','clear'],['bike','timber','sunset','flurries'],['skate','street','aurora','inversion'],['snowboard','free','alpenglow','storm'],['wingsuit','flight','sunset','clear'],['horse','meadow','noon','clear'],['surf','lake','noon','clear'],['climb','wall','sunset','clear']];
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_BIN,headless:true});const results=[];try{
const selected=process.argv.slice(3);
const cases=selected.length?runs.filter(([id])=>selected.includes(id)):runs;
assert.equal(cases.length,selected.length||runs.length,'Use unique gear IDs from the runs table');
for(const [gear,mode,time,weather] of cases){
 const p=await b.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
 await p.addInitScript(()=>{
 const hook=(k,cb)=>Object.defineProperty(window,k,{configurable:true,set(api){Object.defineProperty(window,k,{value:{...api,create(...a){const obj=api.create(...a);cb(obj,a);return obj}}})}});
 const perf=window.benchmark={deltas:[],gears:new Set(),peak:0,programs:new Set(),widths:new Set(),tasks:[],newPrograms:[],stalls:[]};
 new PerformanceObserver(list=>{if(perf.start)for(const e of list.getEntries())if(e.startTime>=perf.start)perf.tasks.push(Math.round(e.duration))}).observe({type:'longtask'});
 hook('ValleyAtmosphere',(_,args)=>{perf.renderer=args[2]});
 hook('ValleyView',v=>{const draw=v.draw;v.draw=(s,dt,pulse,idle)=>{
 const value=draw(s,dt,pulse,idle);
 if(!idle&&perf.start){
 const t=performance.now(),r=perf.renderer;
 if(perf.last)perf.deltas.push(t-perf.last);else{perf.first=t;perf.initialCalls=r.info.programs.length}
 if(r.info.programs.length>perf.initialCalls){
   const added=r.info.programs.slice(perf.initialCalls);
   perf.newPrograms.push({atMs:Math.round(t-perf.first),names:added.map(p=>p.name||p.type)});
   perf.initialCalls=r.info.programs.length;
 }
 if(t-perf.last>=50)perf.stalls.push({atMs:Math.round(t-perf.first),durationMs:+(t-perf.last).toFixed(2)});
 perf.last=t;perf.gears.add(s.gear);perf.programs.add(r.info.programs.length);perf.widths.add(r.domElement.width);
 perf.peak=Math.max(perf.peak,s.speed*3.6);perf.calls=Math.max(perf.calls||0,r.info.render.calls);
 }return value};});
 document.addEventListener('click',e=>{if(e.target.closest('#summit-start,[data-trip]'))perf.start=performance.now()},true);
 });
 const errors=[];p.on('pageerror',e=>errors.push(String(e)));p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await p.goto(url+'?time='+time+'&weather='+weather);await p.waitForFunction(()=>document.querySelector('#summit-lodge').offsetHeight&&!document.querySelector('#summit-start').disabled);
 if(['horse','surf','climb'].includes(gear)){
 await p.locator('#open-adventure').click();await p.waitForTimeout(2400);await p.locator('[data-trip='+gear+']').click();
 }else{
 await p.locator('[data-mode='+mode+']').click();await p.locator('#summit-gear').selectOption(gear);
 await p.waitForTimeout(2400);await p.locator('#summit-start').click();}
 if(gear!=='wingsuit')await p.keyboard.down('w');
 if(gear==='horse'){
  await p.waitForTimeout(4160);await p.keyboard.down('Space');await p.waitForTimeout(2410);await p.keyboard.up('Space');
 }
 if(gear==='climb'){await p.waitForTimeout(5120);await p.keyboard.up('w');await p.waitForTimeout(2150);await p.keyboard.down('w');}
 if(gear==='surf'){await p.waitForTimeout(7900);await p.keyboard.down('x');await p.keyboard.down('d');await p.waitForTimeout(620);await p.keyboard.up('d');await p.keyboard.up('x');}

 await p.waitForFunction(()=>benchmark.last-benchmark.first>=12000,null,{timeout:45000});
 const metrics=await p.evaluate(()=>{const f=benchmark,sorted=f.deltas.slice().sort((a,b)=>a-b),q=x=>+sorted[Math.ceil(x*sorted.length)-1].toFixed(2);const gl=f.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');return {
 gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),browser:navigator.userAgent,
 seconds:+((f.last-f.first)/1000).toFixed(3),frames:sorted.length,fps:+(1000*sorted.length/(f.last-f.first)).toFixed(2),p95ms:q(.95),p99ms:q(.99),maxMs:q(1),over100ms:sorted.filter(x=>x>=100).length,
 launchToFirstRenderMs:+(f.first-f.start).toFixed(2),gears:[...f.gears],maxDrawCalls:f.calls,programCounts:[...f.programs],bufferWidths:[...f.widths],topKmh:+f.peak.toFixed(1),longTasksMs:f.tasks,newPrograms:f.newPrograms,stalls:f.stalls};});
 if(errors.length)console.log(errors[0].slice(0,900));assert.deepEqual(errors,[]);assert.deepEqual(metrics.gears,[gear]);results.push({gear,mode,time,weather,...metrics});console.log(gear,metrics.fps,metrics.p95ms,metrics.maxMs,metrics.bufferWidths);
 if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify({viewport:[1440,900],method:'Chrome headless, native GPU, one fresh page per case. Includes all consecutive play renders over first 12 seconds after departure. Wall time after each renderer.render; launch latency measured separately from capture-phase click.',runs:results},null,2)+'\n');
 await p.close();
}
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
