// 结尾只需三个视角各走完一次。档案按阅读顺序逐步恢复。
function unlocked(){
  return [0,1,2].every(i=>data.ends.some(k=>endings[k]?.[0]===i))
}
function lastLetter(){
  return unlocked()?btn('go3',icon('file')+' 尾声 · 未发送的消息 '+icon('right'),'letter'):'';
}
const coda=(()=>{
  const files=['同名旧帖','机位交接簿','公话录音'];
  const initial=()=>({tab:0,read:1,answering:false});
  function source(){
    const sheets=[
      `<div class="archiveDate">雾溪论坛 / 寻人版　　2001-11-22</div>
        <h3>找妹妹，唐小满</h3>
        <p>昨晚她来网吧找我。她嫌我下班晚，趴在旁边那台机子上，给我打了一行字。</p>
        <blockquote>姐，妈问你回不回家吃饭。</blockquote>
        <p>我说等会儿。等我把最后一台机关了，她已经不在了。第二天，河堤电话亭里捡到一把钥匙。</p>
        <p class="sign">发帖人　纸鹤　 ·　最后一次顶帖在七年后</p>`,
      `<div class="archiveDate">长桥网吧 / 包夜登记　　2008-11-20</div>
        <h3>周五，留两台机子</h3>
        <p>老周交代的。每星期五，唐晴会把 16 号和 17 号一起开了。她在 16 号打一句，挪把椅子，到 17 号回一句。打完再把两边的记录一块儿印了，拿给她妈。</p>
        <p>打扫的时候我问，开两个窗口不就行了？</p>
        <blockquote>她说，妹妹不喜欢别人坐她腿上。</blockquote>
        <p class="sign">阿沅　 ·　16 号的椅子，今天也别收。</p>`,
      `<div class="archiveDate">城关交换台 / 滞留录音　　2008-11-21　21:43</div>
        <h3>唐晴打给母亲的电话</h3>
        <p>“妈，我今天没开小满那台。我想跟你说，以后咱俩别这么过了。”</p>
        <p>“八点零六分，那行字自己发过来了。我试了一下，回了句今天去河边打电话。”</p>
        <p>“现在我在亭子里。外面有个跟我一模一样的人，正往家走。”</p>
        <blockquote>“你千万别开门。她只学过我打的字。你问她，面里放不放葱。”</blockquote>`
    ];
    return sheets[run.tab];
  }
  function render(){
    refreshBody('coda');background(run.answering?'room':'cafe');fx.mix(.075);
    const all=run.read===7;
    game.innerHTML=`<section class="storyFile">
      ${tag('2008.11.29　00:01　／　尾声')}
      <h2>${run.answering?'对方正在输入':'未发送的消息'}</h2>
      ${run.answering?`<div class="reply"><p>显示器黑下去。屏幕上没有你的倒影。</p><p>再亮起来时，账号已经切换成了「纸鹤」。</p><div class="fromMom"><small>妈妈　00:01:06</small><br>晴晴，回不回来吃饭？面里搁不搁葱？</div>
      <p>输入框里有一行灰字，等你替她发出去。</p>
      <blockquote>给我留半碗。多放点葱。</blockquote></div>
      <div class="row">${btn('sendDraft','发送这行字','lit')}${btn('refuse','清空输入框')}${btn('rereadFiles','查记录')}</div>`:
      `<div class="archives">${files.map((t,i)=>btn('file'+i,`${run.read&(1<<i)?'●':'○'} ${t}`,i===run.tab?'active':'')).join('')}</div>
       <article class="sheetOld">${source()}</article>
       <div class="row">${all?btn('reveal','查看最后一条消息 '+icon('right'),'lit'):btn('more','下一份记录 '+icon('right'),'lit')}</div>`}
    </section>`;
    fx.effect(run.answering?'message':'tick');
  }
  function act(a){
    if(a==='sendDraft'||a==='refuse')return finish(a==='sendDraft'?'learn':'silence');
    if(a==='rereadFiles')run.answering=false;
    else if(a==='reveal'&&run.read===7)run.answering=true;
    else if(a.startsWith('file')||a==='more'){
      run.tab=a==='more'?files.findIndex((_,i)=>!(run.read&(1<<i))):+a[4];
      run.read|=1<<run.tab;
    }else return;
    render()
  }
  function hint(){modal('未发送的消息','<p>把不同年份的记录拼起来。第一篇开头的聊天是谁发的？你现在又在替谁说话？</p>')}
  return {initial,render,act,hint}
})();
