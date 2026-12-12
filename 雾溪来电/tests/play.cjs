// 本地离线冒烟测试。使用 NODE_PATH 中的 Playwright 和 CHROME 指定的浏览器。
const {chromium}=require('playwright'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const shots=process.env.SHOTS;
if(shots)fs.mkdirSync(shots,{recursive:true});
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true});
  try{
    for(const [width,height] of [[390,844],[1366,768]]){
      const p=await browser.newPage({viewport:{width,height},hasTouch:width<500});
      const errors=[];
      p.setDefaultTimeout(18000);
      p.on('pageerror',e=>errors.push(e.message));
      p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
      const loc=a=>p.locator(`[data-act="${a}"]`).first();
      const click=async a=>{let target=loc(a);if(['im','web','net','note'].includes(a)){target=p.locator('.window [data-act="'+a+'"],.taskbar [data-act="'+a+'"]').first()}
          await target.click()};
      const snap=async label=>{
        if(shots){await p.waitForTimeout(720);await p.screenshot({path:path.join(shots,width+'-'+label+'.jpg'),quality:89})}
      };
      const verify=async expected=>assert.equal(await p.locator('.endcopy h2').textContent(),expected);
      try{
        await p.goto(pathToFileURL(path.resolve(__dirname,'..',process.env.GAME||'index.html')).href);
        await snap('home');
        await click('go0');await snap('desk');await click('ask');await snap('chat');
        await click('down');await click('door');await verify('来接我的人');await click('retry');
        await click('web');await click('thread1');await click('reply');await click('post');await click('cancel');
        await click('snapshot');await snap('web');
        await p.selectOption('#encoding','big5');await p.selectOption('#encoding','utf8');await snap('decoded');
        await p.locator('.webpage [data-act=photo]').click();await click('swap');await click('examine');await snap('photo');
        await click('note');await p.fill('#pin','2142');await p.press('#pin','Enter');await p.fill('#pin','2143');await p.press('#pin','Enter');await snap('note');
        await click('im');await click('net');await click('switch');await snap('call');await p.waitForTimeout(1800);await snap('haunt');if(await loc('dismissGhost').isVisible())await click('dismissGhost');
        await click('callname');await verify('已回来');await click('retry');await click('twice');await verify('离线留言');await snap('end');await click('home');
        await click('go1');await snap('watch');
        const area=async (x,y)=>{const r=await p.locator('#footage').boundingBox();await p.mouse.click(r.x+r.width*x,r.y+r.height*y)};
        for(let i=0;i<3;i++)await area(.36,.62);
        await verify('替班');await click('retry');
        for(const [i,[channel,x,y]] of [[0,.75,.45],[1,.46,.7],[1,.54,.51],[2,.22,.29],[0,.613,.46],[2,.93,.38]].entries()){
          await click('cam'+channel);await click('compare');await click('compare');
          if(width>500||i===3)await snap('frame'+i);
          await area(x,y);if(i===5){await p.waitForSelector('.intrusion',{state:'attached'});if(shots)await p.screenshot({path:path.join(shots,width+'-aftermath.jpg'),quality:85});await p.waitForTimeout(950)}await click('next')
        }
        await click('archive');await verify('录像以外');await click('home');
        await click('sound');await click('go2');await snap('room');await click('pick');await snap('phone');
        const dial=async n=>{for(let d of n)await p.locator(`[data-digit="${d}"]`).click()};
        await dial('999');
        await click('listen');await p.waitForFunction(()=>document.querySelector('#signal:not(.active)'),null,{timeout:8500});
        const read=async()=>p.locator('#soundWords').innerText();
        await dial((await read()).split('/').map(s=>s.trim().length).join(''));
        await p.waitForFunction(()=>document.querySelector('#signal:not(.active)'),null,{timeout:4500});
        await dial((await read()).trim().split(/\s+/).map(s=>({低:1,中:2,高:3})[s]).reverse().join(''));
        await p.waitForFunction(()=>document.querySelector('#signal:not(.active)'),null,{timeout:6000});
        await dial((await read()).match(/([468]) 号 · 笃(?!…)/)[1]);await p.waitForTimeout(1500);await snap('finalcall');
        await dial('9');await verify('分机');await click('retry');await dial('0');await verify('天亮再说');await click('home');
        await p.reload();await click('go3');await snap('coda');await click('more');await click('more');await click('reveal');await click('sendDraft');await verify('教会了');await click('retry');await click('refuse');await verify('第三把椅子');await click('home');await snap('unlocked');
        await p.reload();await click('album');assert.equal(await p.locator('.shelf button').count(),9);
        await snap('album');await click('cancel');await click('intensity');await click('go0');await click('check');await click('home');await p.reload();await click('go0');await click('down');await click('door');await p.waitForTimeout(720);assert.equal(await p.locator('.intrusion').count(),0);await click('home');await click('go1');await click('cam2');await click('home');await click('go1');assert.equal(await p.locator('.strip .active').innerText().then(s=>s.includes('家属院')),true);assert.deepEqual(errors,[]);console.log(width,'9 endings, reload, no external requests or page errors');
      }catch(e){console.error(errors,await p.locator('body').innerText());await snap('failure');throw e}
      finally{await p.close()}
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
