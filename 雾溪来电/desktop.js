// 旧桌面。朋友看到的抄件始终保留，线上页面会在主动联络后改变。
const desktop=(()=>{
  const appNames={im:'水滴传讯',web:'雾溪论坛',photo:'图片查看器',note:'寻人记录',net:'拨号连接'};
  const glyphs={
    im:'<path fill="#ffd441" d="M15 12h15v12h-3l2 5-8-5h-6z"/><path fill="#62caff" d="M2 4h21v15h-9L6 25l1-6H2z"/><path stroke="white" d="M6 9h13M6 13h10"/>',
    web:'<circle cx="16" cy="16" r="13" fill="#368fda"/><path stroke="#aeeaff" d="M5 12h22M5 20h22M16 3q-13 13 0 26 13-13 0-26z"/><path stroke="#ffc842" stroke-width="3" d="M23 4Q36 3 21 17T2 24"/>',
    photo:'<path fill="#e9b237" d="M2 6h12l3 3h13v18H2Z"/><path fill="#fff" d="m8 3 20 3-3 15-20-3z"/><path fill="#4bad85" d="m8 16 7-6 4 5 4-3 2 6z"/><path fill="#ffdc60" d="M2 14h28l-3 14H4z"/>',
    note:'<path fill="#fafdf9" d="M5 3h22v26H5z"/><path fill="#47ab8d" d="M5 3h22v6H5z"/><path stroke="#4c8296" d="M5 15h22M5 22h22M13 9v20M21 9v20"/>',
    net:'<path fill="#c7c9c0" d="M2 2h21v16H2zm6 16h8v4H8zM5 22h14v2H5z"/><path fill="#3987bc" d="M5 5h15v10H5z"/><path fill="#c8cfcf" d="M13 14h17v13H13zM16 28h12v2H16z"/><path fill="#52cccd" d="M16 17h11v7H16z"/>'
  };
  const glyph=k=>`<svg viewBox="0 0 32 32" fill="none" stroke="#243e5f" stroke-width=".9" aria-hidden="true">${glyphs[k]}</svg>`;
  const initial=()=>({app:'im',talk:0,thread:0,snap:false,charset:'auto',seen:false,pic:0,examined:false,unlocked:false,offline:false,called:false,asked:false});
  const link=(a,s)=>btn(a,s,'link');
  const classic=(a,s)=>btn(a,s,'classic');
  function im(){
    const msg=(name,t,s,cl='')=>`<div class="msg ${cl}"><span>${name}　${t}</span><div>${s}</div></div>`;
    let m=msg('小满','11-21 20:06','姐，妈问你回不回家吃饭。','me')+msg('纸鹤','11-21 20:07','给我留半碗，我去堤边打个电话。多放点葱。')+
      `<div class="divider">2008-11-28　星期五</div>`+msg('纸鹤','23:47:00','[自动回复] 小满，我在楼下。')+msg('纸鹤','23:47:00','[自动回复] 你下来接我一下。');
    let options=classic('ask','姐？你在哪儿？')+classic('check','先问问网管');
    if(run.talk){
      if(run.talk===1)m+=msg('小满','23:47:09','姐？你在哪儿？','me')+msg('纸鹤','23:47:08','[自动回复] 我说了，在楼下。','warn');
      m+=msg('阿沅 · 网管','23:48:03','小满，她也给我发消息了。我在网吧，她说在我楼下。我们这儿就一层啊。','friend')+
        msg('阿沅 · 网管','23:48:21','你妈在雾溪论坛发的寻人帖，四楼你还能看见吗？我这儿刚存了快照。','friend');
      options=classic('web','打开雾溪论坛')+classic('down','下楼接她');
    }
    if(run.seen){
      m+=msg('阿沅 · 网管','23:50:02','我把四楼抄在这了。「看见这条，别回帖。翻相片，核对时间。」','friend')+
         msg('纸鹤','23:50:02','[自动回复] 我没穿鞋。地上好凉。');
      options=classic('photo','看附件')+classic('note','查寻人记录')+classic('down','下楼接她');
    }
    if(run.unlocked){
      m+=msg('阿沅 · 网管','23:53:15','我把猫拔了试过。你家那根老电话线，上网的时候电话打不进来。','friend')+
         msg('纸鹤','23:53:15','不要断线。我好不容易才学会她说话。','warn');
      options=classic('net','查看连接')+classic('down','下楼接她');
    }
    if(run.asked)m+=msg('纸鹤','23:54:00','[自动回复] 你的名字我也会写了。','warn');
    return `<div class="imhead"><b class="avatar">鹤</b><div><strong>纸鹤 <small>（姐姐 · 唐晴）</small></strong><br><span>下次回家要坐靠窗的位置。</span></div><i>${run.offline?'离线':'在线'}</i></div>
      <div class="imbody"><div class="log">${m}</div><aside><p>雾溪老乡群</p><small>群成员 (${run.offline?0:run.asked?4:3}/4)</small>${['小满（我）','纸鹤','阿沅',run.asked?'小满（我）':'老周'].map((s,i)=>`<div class="${i===3&&!run.asked||run.offline?'gray':''}"><em></em>${s}</div>`).join('')}<hr>${link('note','寻人记录.xls')}</aside></div>
      <div class="imoptions"><small>${run.offline?'连接已断开，保留本机聊天记录。':'选择下一步'}</small><div>${run.offline?classic('net','拨号连接'):options}</div></div>`;
  }
  const posts=['[寻人] 我家晴晴上周五下了班没回来','[站务] 旧帖看不见了怎么办','[闲聊] 你们座机昨天半夜响了吗','[转让] 一台旧显像管，送键盘'];
  function web(){
    if(run.offline&&!run.snap)return `<div class="paper"><h2>无法显示网页</h2><p>电话线已经空出来了。</p>${classic('net','检查连接')}</div>`;
    const post=(i,name,s)=>`<div class="post"><span>${i} 楼<br>${name}</span><div>${s}</div></div>`;
    let content='';
    if(!run.thread)content=`<div class="bbsbrand"><b>雾溪论坛</b>　和街坊聊几句</div><div class="board">城关生活　»　街谈巷议</div>`+posts.map((n,i)=>`<div class="post"><span>${[7,15,64,2][i]} 回复</span>${link('thread'+(i+1),n)}</div>`).join('');
    else{
      content=`<div class="board">${link('list','雾溪论坛')}　»　${posts[run.thread-1]}</div>`;
      if(run.thread===1){
        let fourth='<s>该楼层已被删除。</s>　'+link('snapshot','查看网页快照');
        if(run.snap){
          const body=run.charset==='utf8'?'小满，你那边要是看见这条，回个帖，写上名字。翻相片，核对时间。<br>只认电话亭里有人的那一分钟。密码填四位，时在前，分在后。<br>附件　'+link('photo','河堤照片（2 张）')+'　'+link('note','寻人记录.xls'):run.charset==='big5'?'霧綵銝詨、小滿…鈭謊？謇貊鎞啣。':'灏忔弧锛屼綘閭ｈ竟瑕佹槸鐪嬭…鍥炲笘锟斤拷。';
          fourth=`<small>快照保留于 11-22 03:14　·　原帖编码 UTF-8</small><p>${body}</p>${run.seen&&run.charset==='utf8'?'<div class="friendCopy">阿沅发来同一楼的抄件　「小满，你那边要是看见这条，<b>别回帖</b>。翻相片，核对时间。」</div>':''}`
        }
        content+=post(1,'晴晴妈妈','唐晴，短头发，穿深色风衣，在长桥网吧上班。21 号晚上九点多，有人在河堤见到过她。')+
        post(2,'小满','姐，回来吃饭。你那半碗面都泡涨了。')+post(3,'值班员','我拍了两张照片。小满手上有份表格，能用拍照时间打开。奇怪，小满的头像怎么还跟七年前一样？')+
        post(4,'纸鹤',fourth)+post(5,'纸鹤','要是看见这条，就在底下写上你的名字。')+
        (run.asked?post(6,'小满','小满　小满　小满　小满　小满　小满'):link('reply','回复本帖'));
      }else content+=post(1,['','','网页丢了点快照。字花了就换编码。快照只在本机看，回复才会发出去。','是有这么回事。我喊了声喂，对面比我先说出来。早上看，家里电话线根本没插。','网吧撤机器。十六号的椅子也有人出价。晴晴说那是她妹妹的。她妹妹我从没见过，就是每个礼拜都得替她擦一遍椅子。'][run.thread]);
    }
    return `<div class="webtools">${classic('list','首页')} ${run.thread===1?classic('snapshot',run.snap?'回到原帖':'网页快照'):''}
    ${run.thread===1&&run.snap?`<label>编码 <select id="encoding" aria-label="选择网页编码">${[['auto','自动选择'],['big5','繁体 (Big5)'],['utf8','Unicode (UTF-8)']].map(([v,n])=>`<option value="${v}" ${v===run.charset?'selected':''}>${n}</option>`).join('')}</select></label>`:''}</div><div class="address">${run.snap?'本地快照':'地址'}　bbs.wuxi.local / town / ${run.thread?'view?tid='+[0,307,611,38,510][run.thread]:'index.htm'}</div>
    <div class="webpage">${content}</div>`;
  }
  function photo(){
    if(!run.seen)return `<div class="paper"><h3>收到的图片</h3><p>只剩两个失效的附件。最近的来源是「雾溪论坛 · 寻人帖」。</p>${classic('web','在论坛里查看')}</div>`;
    return `<div class="imagePane"><button data-act="examine" class="photo" title="查看照片细节"><img src="${pathTo(run.pic?'ghost':'booth')}" alt="${run.pic?'电话亭里有人接电话':'空的红电话亭'}"><span>2008.11.21　${run.pic?'21:43':'21:42'}</span></button></div><div class="photoTools">${classic('swap','‹ 上一张')}<b>${run.pic+1} / 2</b>${classic('swap','下一张 ›')} ${classic('note','寻人记录')}</div><div class="info">${run.examined&&run.pic?'玻璃里面，她站着打电话。记下右下角的时、分。':'点照片检查电话亭，注意右下角的时间。'}</div>`;
  }
  function note(){
    return `<div class="sheet"><div class="sheetTitle">寻人记录.xls　 /　登记簿</div><table><thead><tr><th></th><th>A　姓名</th><th>B　最后位置</th><th>C　状态</th></tr></thead><tbody>
      <tr><td>0</td><td>唐小□</td><td>河堤 · 2001</td><td>旧档缺页</td></tr>
      <tr><td>1</td><td>周立</td><td>旧桥</td><td>已回来</td></tr>
      <tr><td>2</td><td>唐晴</td><td>堤岸公话</td><td>${run.unlocked?'等电话': '失联'}</td></tr>
      <tr><td>3</td><td>${run.asked?'小满':'—'}</td><td>${run.asked?'电脑前':'—'}</td><td>${run.asked?'已回来':'—'}</td></tr>
    </tbody></table><div class="paper">${run.unlocked?`<h3>唐晴的批注　·　给小满</h3><p>那把钥匙我还收着。这七年总觉得你在隔壁。还记得咱俩隔着墙，<b>我敲三下，你敲两下</b>，你才肯睡。</p><p>要是我给家里打电话，你还像以前那样回我。别叫我名字，电话里还有一个人在学。</p><p>记得先断开拨号上网。别下楼。我没带钥匙，有人带了。</p>${classic('im','回到聊天')} ${classic('net','拨号连接')}`:`<h3>已锁定的批注　·　给小满</h3><p>密码提示　我拿起听筒的时间。<br>找不到照片就看看妈的寻人帖，四楼。</p><form id="unlock"><input id="pin" aria-label="四位时间密码" inputmode="numeric" pattern="[0-9]{4}" placeholder="时 时 分 分" maxlength="4" required autocomplete="off"><button class="classic">打开批注</button></form><p>${link(run.seen?'photo':'web',run.seen?'查看两张照片':'查看雾溪论坛')}</p>`}</div></div>`;
  }
  function net(){
    return `<div class="paper netbox">${glyph('net')}<h3>雾溪电信　163 拨号上网</h3><p>连接状态　${run.offline?'已断开':'已连接　48.0 Kbps'}</p><p>家里只有一根电话线。${run.offline?'听筒里有电流声，没人打来。':'上网时，来电只能听到忙音。'}</p>${classic('switch',run.offline?'重新拨号':'断开连接')}</div>`
  }
  function hint(){
    const hint=run.called?'她敲三下，你敲两下。不要把名字说给听筒里的人。':run.offline?'线索没查完，可以先重新拨号。':run.unlocked?'回桌面打开「拨号连接」，断开以后让电话打进来。':run.seen?'两张图只差一分钟。看有人拿听筒的那张，用右下角的时、分解开寻人记录。':run.snap?'在论坛上方把「编码」换成快照标记的 UTF-8。':run.thread===1?'寻人帖的四楼被删了，打开网页快照。':'从水滴传讯问问网管，再打开论坛里的寻人帖。';
    modal(names[0],`<p>单击桌面图标或下方任务栏换窗口。比对阿沅的抄件和你看到的回帖。</p><details><summary>给我一条线索</summary><p>${hint}</p></details>`)
  }
  function render(initialLoad=false){
    if(run.called){
      refreshBody('ending');background('room');fx.mix(.1);
      game.innerHTML=`<section class="endcopy">${tag('23:55　／　未显示号码')}<h2>来电</h2><p>听筒贴到耳边。<br>笃、笃、笃。然后是很轻的一声吸气。<br>“小满，你还记不记得？”</p><div class="row">${btn('twice','轻敲两下','lit')}${btn('callname','叫姐姐的名字')}${btn('reread','再看批注')}</div></section>`;fx.clear();for(let i=0;i<3;i++)fx.knock(.3+i*.35);
      if(!run.haunted){
        run.haunted=true;record();
        cue(1540,()=>{
          fx.effect('message');const msg=document.createElement('section');
          msg.className='offmsg';msg.innerHTML='<header>水滴传讯　·　网络已断开</header><p>小满（我）　23:55:01</p><strong>不要接。你刚才听见的三下，是我在敲你的屏幕。</strong>'+btn('dismissGhost','关闭','classic');game.append(msg);
          if(!data.soft)cue(1090,()=>{if(msg.isConnected){msg.querySelector('strong').textContent='你为什么不看看窗户？';background('glass');fx.knock()}});
        })
      }
      return
    }
    refreshBody('desk');background(run.unlocked?'ghost':'booth');fx.mix(.11);
    if(initialLoad)fx.effect(run.talk?'tick':'message');
    const a=run.app;
    game.innerHTML=`<section class="desktop ${a?'hasWindow':''}"><div class="shortcuts">${Object.keys(glyphs).map(k=>btn(k,glyph(k)+`<span>${appNames[k]}</span><small>${({im:'传讯',web:'论坛',photo:'相片',note:'记录',net:'拨号'})[k]}</small>`,k===a?'selected':'')).join('')}</div>
      ${a?`<section class="window ${a}"><div class="titlebar">${glyph(a)}<strong>${appNames[a]}　${({im:'· 与纸鹤聊天中',note:'· 雾溪.xls',web:'· 网络浏览器',photo:'· 河堤',net:''})[a]}</strong>${btn('min','−')}${btn('min','×','winClose')}</div>
        <div class="winbody">${({im,web,photo,note,net})[a]()}</div></section>`:''}
      <div class="taskbar">${btn('min',glyph('net')+'桌面','start')}${Object.keys(glyphs).map(k=>btn(k,glyph(k)+`<span>${appNames[k]}</span><small>${({im:'传讯',web:'论坛',photo:'相片',note:'记录',net:'拨号'})[k]}</small>`,k===a?'selected':'')).join('')}<time><span>${run.offline?'离线':'在线'}　</span>${run.unlocked?'23:54':run.seen?'23:50':run.talk?'23:48':'23:47'}</time></div>
    </section>`;
    if($('#encoding'))$('#encoding').onchange=e=>{run.charset=e.target.value;if(run.charset==='utf8'){run.seen=true;fx.effect('message')}record();render()};
    if($('.webpage')&&run.snap)$('.webpage').scrollTop=$('.webpage').scrollHeight;
    if($('.log'))$('.log').scrollTop=$('.log').scrollHeight;
    if($('#unlock'))$('#unlock').onsubmit=e=>{
      e.preventDefault();
      if(!run.seen){notice('请先在网页快照里找回附件。');return}
      if($('#pin').value!=='2143'){fx.effect('bad');notice('批注打不开。用有人那张照片的时、分。');$('#pin').select();return}
      run.unlocked=true;fx.effect('clear');record();render()
    };
    const bar=$('.titlebar');
    if(bar)bar.onpointerdown=e=>{
      if(e.target.closest('button')||innerWidth<760)return;
      const w=$('.window'),r=w.getBoundingClientRect();bar.setPointerCapture(e.pointerId);
      bar.onpointermove=ev=>{w.style.left=Math.max(0,Math.min(innerWidth-r.width,r.left+ev.clientX-e.clientX))+'px';w.style.top=Math.max(0,Math.min(innerHeight-r.height-42,r.top+ev.clientY-e.clientY))+'px';w.style.transform='none'};
      bar.onlostpointercapture=()=>bar.onpointermove=null;
    }
  }
  function act(a){
    if(a==='dismissGhost'){$('.offmsg')?.remove();return}
    if(Object.hasOwn(appNames,a))run.app=a;
    else if(a==='min')run.app='';
    else if(a==='ask'||a==='check'){run.talk=a==='ask'?1:2;fx.effect('message')}
    else if(a.startsWith('thread')){run.thread=+a.slice(-1);run.snap=false}
    else if(a==='list'){run.thread=0;run.snap=false}
    else if(a==='snapshot'){run.snap=!run.snap;fx.effect('static')}
    else if(a==='reply')return modal('回复到公开版面？','<p>五楼催你签名。点发送后，名单也会刷新。</p>',btn('cancel','不回，查快照','lit')+btn('post','发送「小满」'));
    else if(a==='post'){run.asked=true;fx.effect('bad');render();return modal('本机收到一份新名单','<p>新记录　小满　／　电脑前　／　已回来</p><p>你没有离开过这张椅子。楼道里的感应灯一层一层亮起来。</p>',btn('door','出去看一眼')+btn('cancel','关灯，继续查','lit'))}
    else if(a==='examine'){if(run.pic)run.examined=true;else return notice('玻璃上挂着水珠，里面没人。')}
    else if(a==='swap')run.pic=1-run.pic;
    else if(a==='down')return modal('楼下传来开门声','<p>“小满，穿双鞋出来。我也冷。”</p>',btn('cancel','留在桌前','lit')+btn('door','下楼'));
    else if(a==='door')return finish('doorstep');
    else if(a==='switch'){
      run.offline=!run.offline;fx.effect(run.offline?'static':'dial');
      if(run.offline&&run.unlocked){run.called=true;return render()}
    }
    else if(a==='reread')return modal('给小满','<p>我敲三下，你敲两下。别叫我名字，电话里还有一个人在学。</p>');
    else if(a==='twice'||a==='callname')return finish(a==='twice'?'sleeping':'answered');
    else return;
    render();
  }
  return {initial,render,act,hint}
})();
