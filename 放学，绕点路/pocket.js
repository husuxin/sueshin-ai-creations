"use strict";
window.createPocketBook = function({openPanel,body,element,button,play,names}) {
  const cases = window.POCKET_CASES || {};
  const people = Object.keys(cases);
  const storage = "detour-after-school.pocket.1";
  const progress = Object.create(null);
  const toys = new Map();
  const prices = {zeng:["3 元","手作","2 元"],yi:["4 元","3 元","4 元"],peng:["手作","3 元","手作"],kang:["手作","1 元","4 元"],xin:["5 元","1 元","6 元"],yan:["4 元","手作","6 元"]};
  const modal = body.closest("dialog");
  modal.addEventListener("close",() => { if (!modal.open) toys.clear(); });
  let imported = {};
  try { imported = JSON.parse(localStorage.getItem(storage)) || {}; } catch {}
  function validIndices(values,length) {
    return Array.isArray(values) ? [...new Set(values.filter(x => Number.isInteger(x) && x >= 0 && x < length))] : [];
  }
  for (const id of people) {
    const raw = imported[id] || {}, c = cases[id];
    const gifts = validIndices(raw.gifts,c.gifts.length);
    progress[id] = {
      seen:validIndices(raw.seen,c.evidence.length),wrong:validIndices(raw.wrong,c.options.length),
      hints:Math.min(c.hints.length,Math.max(0,Number.isInteger(raw.hints) ? raw.hints : 0)),
      solved:raw.solved === true || gifts.length > 0,gifts,
      last:gifts.includes(raw.last) ? raw.last : (gifts.at(-1) ?? -1)
    };
  }
  function save() { try { localStorage.setItem(storage,JSON.stringify(progress)); } catch {} }
  const countPhotos = () => people.filter(id => progress[id].gifts.length).length;
  const hasPhoto = id => !!progress[id]?.gifts.length;
  const el = element;
  function action(label,fn,key,style="pocket-btn") {
    const b = button(label,fn,style);
    if (key) b.dataset.pkey = key;
    return b;
  }
  function picture(path,alt,style="") { const img = el("img","",style); img.src=path; img.alt=alt; return img; }
  const chibi = (id,style) => picture("assets/chibi/" + id + ".webp","",style);
  function sound(id,kind,text,speaker=id) { play("audio/pocket-" + id + "-" + kind + ".mp3",speaker,text); }
  function screen(view,title,build,preserve=false) {
    const panel = body.closest("dialog");
    if (view !== "pocket-case") toys.clear();
    const key = preserve ? document.activeElement?.dataset.pkey : null;
    const top = preserve ? panel.scrollTop : 0;
    openPanel(view,title);
    build();
    if (preserve) {
      panel.scrollTop = top;
      if (key) [...body.querySelectorAll("[data-pkey]")].find(b => b.dataset.pkey === key)?.focus({preventScroll:true});
    }
  }
  function nav(...items) {
    const bar = el("div","","pocket-nav");
    for (const [label,fn] of items) bar.append(action(label,fn,"","pocket-link"));
    return bar;
  }
  function desk() {
    screen("pocket-desk","绕路手账",() => {
      const top = el("div","","pocket-intro");
      const text = el("div");text.append(el("p","翻线索，猜一桩小事，再挑一份礼物。"),el("small","六篇可以任选，解开的故事会收进人物相册。"));
      top.append(chibi("gu","pocket-guide"),text);
      const grid = el("div","","pocket-grid");
      for (const id of people) {
        const c = cases[id], p = progress[id];
        const card = action("",() => investigate(id),"case-"+id,"pocket-card");
        const copy = el("span","","pocket-card-text");
        const status = hasPhoto(id) ? "已收照片" : p.solved ? "已解谜 · 待选礼物" : p.seen.length ? "继续调查" : "翻开";
        copy.append(el("small",c.name + " · " + c.place),el("strong",c.title),el("span",status + " ›"));
        card.append(chibi(id,"pocket-avatar"),copy); grid.append(card);
      }
      body.append(top,grid,nav(["人物相册 · " + countPhotos() + " / " + people.length,() => album()]));
    });
  }
  function investigate(id,options={}) {
    const c = cases[id], p = progress[id];
    if (!c) return desk();
    screen("pocket-case",c.title,() => {
      body.append(nav(["‹ 手账目录",desk],["人物相册",() => album(id)]));
      const head = el("div","","case-head");
      head.append(chibi(id,"pocket-avatar"),el("p",c.name + " · " + c.place));
      body.append(head);
      const evidence = el("section","","evidence-block");
      evidence.append(el("h3","把线索翻过来"));
      const row = el("div","","evidence-row");
      c.evidence.forEach((entry,i) => {
        const seen = p.seen.includes(i), open = options.card === i;
        const card = action("",() => {
          if (!p.seen.includes(i)) p.seen.push(i);
          save(); investigate(id,{card:open ? -1 : i,preserve:true});
        },"clue-"+i,"evidence-card");
        card.setAttribute("aria-expanded",String(open));
        card.classList.toggle("found",seen);card.classList.toggle("is-open",open);
        card.append(el("small",seen ? "✓ 已记下" : "翻开线索"),el("strong",entry.label));
        if (open) card.append(el("span",entry.text));
        row.append(card);
      });
      evidence.append(row);body.append(evidence);
      let toy = toys.get(id);
      if (toy) body.append(toy);
      else {
        toy = el("div","","pocket-toy");toys.set(id,toy);body.append(toy);window.mountPocketToy?.(id,toy);
      }
      if (p.solved) {
        const answer = el("div","","pocket-answer");
        answer.append(el("small","已解开"),el("strong",c.options[c.correct]),el("p",c.explain));
        body.append(answer); giftsSection(id); return;
      }
      const block = el("section","","pocket-question");
      block.append(el("h3",c.question));
      if (!p.seen.length) block.append(el("p","先翻开一张线索卡，就可以推理了。","pocket-caption"));
      const choices = el("div","","pocket-options");
      c.options.forEach((label,i) => {
        const b = action(label,() => {
          if (i === c.correct) {
            p.solved = true;save();investigate(id,{card:options.card});
            body.querySelector(".pocket-answer")?.scrollIntoView({block:"nearest"});
          } else {
            if (!p.wrong.includes(i)) p.wrong.push(i);
            save();investigate(id,{card:options.card,error:true,preserve:true});
            body.querySelector(".pocket-error")?.scrollIntoView({block:"nearest"});
          }
        },"answer-"+i,"pocket-option");
        b.disabled = !p.seen.length || p.wrong.includes(i);
        if (p.wrong.includes(i)) b.append(el("small","已排除"));choices.append(b);
      });
      block.append(choices);
      if (options.error) {
        const message=el("p",c.name + "说：“" + c.banter + "”","pocket-error");message.setAttribute("role","status");block.append(message);
      }
      const hints=el("section","","pocket-hints");
      for(let i=0;i<p.hints;i++) hints.append(el("p","锦囊" + (i+1) + " · " + c.hints[i]));
      if(p.hints<c.hints.length) hints.append(action("问古军师 · 锦囊 " + (p.hints+1) + "/" + c.hints.length,() => {
        p.hints++;save();investigate(id,{card:options.card,preserve:true});body.querySelector(".pocket-hints")?.scrollIntoView({block:"nearest"});
      },"hint","pocket-link"));
      block.append(hints);body.append(block);
    },options.preserve);
  }
  function giftsSection(id) {
    const c=cases[id],p=progress[id];const section=el("section","","gift-section");
    section.append(el("h3",hasPhoto(id) ? "还想送她什么？" : "挑一份礼物给" + c.name));
    const gifts=el("div","","gift-options");
    c.gifts.forEach((gift,i) => {
      const b=action("",() => {
        if(!p.gifts.includes(i))p.gifts.push(i);p.last=i;save();reward(id);
        sound(id,"gift-"+i,gift.reply);
      },"gift-"+i,"pocket-gift");
      b.append(el("strong",gift.name),el("span",gift.price || prices[id]?.[i] || "手作","gift-price"),el("small",p.gifts.includes(i) ? "已送过 · 再带一件" : "带走这件礼物 ↗"));gifts.append(b);
    });
    section.append(gifts);if(hasPhoto(id))section.append(action("看已收下的照片",() => reward(id),"received","pocket-link"));
    body.append(section);
  }
  function photoCard(id,back) {
    const c=cases[id],frame=el("figure","","pocket-photo");
    const img=picture("assets/album/"+id+".webp",c.name+"的专属照片");
    if(back){
      const zoom=action("",()=>screen("pocket-full",c.name+"的专属照片",()=>{
        body.append(nav(["‹ 返回照片页",back]),photoCard(id));
      }),"zoom","photo-zoom");
      zoom.setAttribute("aria-label","放大"+c.name+"的专属照片");zoom.append(img);frame.append(zoom);
    } else frame.append(img);
    frame.append(el("figcaption",c.caption));
    return frame;
  }
  function revealInner(id,container,trigger) {
    if (!hasPhoto(id)) return;
    const c=cases[id];trigger.disabled=true;
    const text=el("div","","pocket-inner");text.append(el("small",c.name+"的心声"),el("p",c.inner),action("再听一次",() => sound(id,"inner",c.inner),"","pocket-link"));
    container.append(text);sound(id,"inner",c.inner);text.scrollIntoView({block:"nearest"});
  }
  function reward(id) {
    const c=cases[id],p=progress[id];if(!hasPhoto(id))return investigate(id);
    screen("pocket-reward","她给你的照片",() => {
      body.append(nav(["‹ 回到这桩小事",() => investigate(id)],["人物相册",() => album(id)]));
      const gift=c.gifts[p.last],letter=el("section","","reward-reply");
      letter.append(chibi(id,"pocket-avatar"),el("p",c.name+"收下了"+gift.name+"。“"+gift.reply+"”"));
      body.append(letter,photoCard(id,()=>reward(id)));
      if(p.gifts.includes(c.keepsake))body.append(el("p","珍藏物 · "+c.gifts[c.keepsake].name,"keepsake-tag"));
      const inner=el("div","","inner-section");const read=action("读她的心声",()=>revealInner(id,inner,read),"inner","pocket-btn");
      inner.append(read);body.append(inner,nav(["再挑一份礼物",() => investigate(id)],["回手账目录",desk]));
    });
  }
  function album(initial) {
    const id=Object.hasOwn(cases,initial) ? initial : people[0];
    if (!id)return desk();
    const p=progress[id],c=cases[id];
    screen("pocket-album","人物相册",() => {
      body.append(nav(["‹ 手账目录",desk]));
      const collection=el("div","","album-count");
      collection.append(el("span","专属照片 "+countPhotos()+" / "+people.length));
      if(people.length && countPhotos()===people.length)collection.append(action("翻开七个人的合照",groupPhoto,"group","pocket-link"));
      body.append(collection);
      const roster=el("div","","album-roster");
      for(const key of people) {
        const b=action(cases[key].name,()=>album(key),"album-"+key,"pocket-btn");
        b.setAttribute("aria-pressed",String(key===id));roster.append(b);
      }
      body.append(roster,el("h3",c.name+"的这一页","album-title"));
      if(hasPhoto(id)) {
        body.append(photoCard(id,()=>album(id)));
        const inner=el("div","","inner-section"),read=action("读她的心声",()=>revealInner(id,inner,read),"inner");
        inner.append(read);body.append(inner);
      } else {
        const slot=el("div","","empty-photo");
        slot.append(chibi(id,"pocket-avatar"),el("p","解开《"+c.title+"》，送出一份礼物就能收到她的照片。"));body.append(slot);
      }
      const notes=el("section","","album-notes");notes.append(el("h3","线索与纪念物"));
      if(!p.seen.length && !p.gifts.length)notes.append(el("p","这一页还空着。"));
      c.evidence.forEach((entry,i)=>{if(p.seen.includes(i)){const evidence=el("details");evidence.append(el("summary",entry.label),el("p",entry.text));notes.append(evidence);}});
      for(const i of p.gifts){notes.append(el("p",(i===c.keepsake?"珍藏物 · ":"已送礼物 · ")+c.gifts[i].name,i===c.keepsake?"keepsake-tag":"album-gift"));}
      body.append(notes,action(hasPhoto(id)?"重访这桩小事":"去找线索",()=>investigate(id),"visit","pocket-btn"));
    });
  }
  function thought(cue,real=false) {
    const who=cue.who,canRead=who==="gu"||hasPhoto(who);
    const actual=real&&canRead;
    screen("pocket-thought","脑内小剧场",() => {
      const board=el("div","","thought-card");
      board.append(chibi(actual?who:"gu","thought-chibi"));
      const quote=el("div");quote.append(el("small",actual ? names[who]+"本人心声" : "古军师猜的"),el("p",actual?cue.real:cue.guess));board.append(quote);body.append(board);
      const switches=el("div","","pocket-nav");
      if(actual)switches.append(action("翻回军师的猜测",()=>thought(cue,false),"guess"));
      else if(canRead)switches.append(action("翻看本人心声",()=>thought(cue,true),"real"));
      else switches.append(action("收集"+names[who]+"的照片，解锁心声",()=>investigate(who),"collect","pocket-link"));
      switches.append(action("重听",()=>sound(who,actual?"real":"guess",actual?cue.real:cue.guess,actual?who:"gu"),"replay","pocket-link"));body.append(switches);
    });
    sound(who,actual?"real":"guess",actual?cue.real:cue.guess,actual?who:"gu");
  }
  function groupPhoto() {
    if(!people.length || countPhotos()!==people.length)return album();
    screen("pocket-group","七个人的合照",()=>{
      body.append(nav(["‹ 人物相册",()=>album()]));
      const frame=el("figure","","pocket-photo");
      frame.append(picture("assets/cg/market.webp","群像线与相册共同收录的河堤旧书市合照"),el("figcaption","“书市那天，明明说好谁眨眼谁请汽水。结果七个人都说是太阳太亮。” —— 古苏信"));
      body.append(frame,el("p","六张专属照集齐后，群像线的同一张河堤旧书市合照也收进了相册。","pocket-caption"));
    });
  }
  return {desk,album,thought,investigate};
};
