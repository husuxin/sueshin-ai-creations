(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const story = window.STORY || {};
  const names = { gu:"古苏信", zeng:"曾欣", yi:"易黛", peng:"彭慧珺", kang:"康慧晗", xin:"徐昕", yan:"徐焱", n:"旁白" };
  const speakerColors = {gu:"#f8d36a",zeng:"#b7deef",yi:"#fdc09d",peng:"#f2c1d1",kang:"#d4ccf4",xin:"#b4e1cd",yan:"#d4e5a9",n:"#d5e7e7"};
  const endingPeople = {zeng_whale:"zeng",yi_ear:"yi",peng_game:"peng",kang_math:"kang",xin_ticket:"xin",yan_coin:"yan"};
  const gallery = {
    gate:"放学的校门", classroom:"教室", umbrella:"伞下", map:"路线图", earbud:"耳机", coin:"硬币",
    cookies:"饼干", proof:"证明", ticket:"车票", whale:"鲸鱼", repair:"修补", darkroom:"暗房",
    relay:"接力", tactics:"战术板", riddle:"谜题", diner:"小吃店", trick:"小把戏",market:"河堤旧书市"
  };
  const pitches = { gu:.88, zeng:1.04, yi:1.09, peng:1.13, kang:.99, xin:1.06, yan:1.03 };
  const rates = { gu:.96, zeng:.92, yi:1.03, peng:1.06, kang:.97, xin:.99, yan:1.02 };
  const saveKey = "detour-after-school.reader.1";
  const settingsKey = "detour-after-school.collection.1";
  const extraKey = "detour-after-school.extras.1";
  const readStore = (key, fallback) => {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  };
  function writeStore(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); }
    catch { /* The active session stays playable with storage disabled. */ }
  }
  const hasNode = key => typeof key === "string" && Object.hasOwn(story,key) && Array.isArray(story[key]?.lines) && story[key].lines.length > 0;
  const isFrame = item => item && hasNode(item.key) && Number.isInteger(item.line) && item.line >= 0 && item.line < story[item.key].lines.length;
  function validProgress(saved) {
    const history = Array.isArray(saved?.history) && saved.history.every(isFrame) ? saved.history : [];
    const phase = ["line","choice","end"].includes(saved?.phase) ? saved.phase : "line";
    return { history,phase };
  }
  let mainProgress = validProgress(readStore(saveKey,{}));
  const extraProgress = Object.create(null);
  const extraData = readStore(extraKey,{}) || {};
  const extras = (Array.isArray(window.EXTRAS) ? window.EXTRAS : []).filter(item => hasNode(item.key));
  for (const {key} of extras) {
    if (extraData[key]) extraProgress[key] = validProgress(extraData[key]);
  }
  let activeExtra = "";
  const prefs = readStore(settingsKey, {});
  let {history,phase} = mainProgress;
  let voiceOn = prefs?.voice !== false;
  let musicOn = prefs?.music !== false;
  let music = null;
  let hasGesture = false;
  const unlocked = new Set(["gate", ...(Array.isArray(prefs?.unlocked) ? prefs.unlocked.filter(key => Object.hasOwn(gallery,key)) : [])]);
  let onCover = true;
  let pure = false;
  let currentBg = "gate";
  let voiceGeneration = 0;
  let activeAudio = null;
  let activeSpeech = null;
  let audioOwner = "";
  let pausedLineForPanel = null;
  let panelView = "";
  const seenCues = new Set();
  let quipTimer = null;
  const current = () => history[history.length - 1];
  const node = () => story[current().key];
  const currentLine = () => node().lines[current().line];
  const outfitOptions = {uniform:"校服",day:"上学日常",off:"周末私服"};
  function portraitPath(actor,face,wardrobe) {
    const selected = typeof wardrobe === "string" ? wardrobe : wardrobe?.[actor] || wardrobe?.default;
    const costume = Object.hasOwn(outfitOptions,selected) ? selected : "uniform";
    const prefix = costume === "uniform" ? actor : actor + "-" + costume;
    return "assets/portraits/" + prefix + "-" + (/^[a-f]$/.test(face) ? face : "a") + ".webp";
  }
  function save() {
    if (activeExtra) {
      extraProgress[activeExtra] = {history,phase};
      writeStore(extraKey,extraProgress);
    } else {
      mainProgress = {history,phase};
      writeStore(saveKey,mainProgress);
    }
  }
  function preferences() { writeStore(settingsKey, {voice:voiceOn,music:musicOn,unlocked:[...unlocked]}); }
  function syncMusic() {
    if (!hasGesture || !musicOn || document.hidden) { music?.pause(); return; }
    if (!music) {
      music = new Audio("assets/music/放学以后.m4a");
      music.loop = true; music.volume = .18;
    }
    if (music.paused) {
      try { music.play()?.catch(() => {}); } catch {}
    }
  }
  function firstGesture() { hasGesture = true; syncMusic(); }
  function unlock(bg) {
    if (Object.hasOwn(gallery,bg) && !unlocked.has(bg)) { unlocked.add(bg); preferences(); }
  }
  function stopVoice() {
    voiceGeneration++;
    audioOwner = "";
    if (activeAudio) {
      activeAudio.onerror = null;
      activeAudio.pause();
      activeAudio = null;
    }
    if (activeSpeech && window.speechSynthesis) window.speechSynthesis.cancel();
    activeSpeech = null;
  }
  function playVoice(force = false,position = 0) {
    stopVoice();
    if (onCover || pure || $("panel").open || phase !== "line" || (!force && !voiceOn)) return;
    const [actor,text] = currentLine();
    if (actor === "n" || !text) return;
    playClip("audio/" + encodeURIComponent(current().key) + "-" + current().line + ".mp3",actor,text,"line",position);
  }
  function playPanelClip(path,actor,text) {
    stopVoice();
    if (voiceOn && $("panel").open && text) playClip(path,actor,text,"panel",0);
  }
  function playClip(path,actor,text,owner,position) {
    audioOwner = owner;
    const token = voiceGeneration;
    const audio = new Audio();
    activeAudio = audio;
    let triedSpeech = false;
    function fallback() {
      if (token !== voiceGeneration || triedSpeech) return;
      triedSpeech = true;
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      const speech = new SpeechSynthesisUtterance(text);
      speech.lang = "zh-CN"; speech.pitch = pitches[actor] || 1; speech.rate = rates[actor] || 1;
      const voices = window.speechSynthesis.getVoices();
      const spoken = voices.find(v => /^zh[-_]CN/i.test(v.lang)) || voices.find(v => /^zh/i.test(v.lang));
      if (spoken) speech.voice = spoken;
      activeSpeech = speech;
      speech.onend = () => { if (activeSpeech === speech) activeSpeech = null; };
      try { window.speechSynthesis.speak(speech); } catch {}
    }
    audio.onerror = fallback;
    audio.src = path;
    if (position > 0) audio.addEventListener("loadedmetadata",() => {
      if (token === voiceGeneration && Number.isFinite(audio.duration)) audio.currentTime = Math.min(position,audio.duration);
    },{once:true});
    try { const started = audio.play(); if (started) started.catch(fallback); } catch { fallback(); }
  }
  function paintBg(bg) {
    if (!Object.hasOwn(gallery,bg)) bg = "gate";
    if (bg === currentBg) return;
    currentBg = bg;
    const img = $("backdrop");
    img.classList.remove("change");
    img.src = "assets/cg/" + bg + ".webp";
    void img.offsetWidth;
    img.classList.add("change");
  }
  function setCover() {
    stopVoice();
    if ($("panel").open) $("panel").close();
    activeExtra = "";
    ({history,phase} = mainProgress);
    pure = false; onCover = true;
    $("stage").classList.remove("pure");
    $("stage").classList.add("on-cover");
    $("returnUI").hidden = true;
    $("cover").hidden = false; $("reader").hidden = true;
    $("resumeGame").hidden = !history.length;
    $("freshGame").hidden = !history.length;
    $("startGame").hidden = !!history.length;
    paintBg("gate");
  }
  function enterReader() {
    onCover = false;
    $("stage").classList.remove("on-cover");
    $("cover").hidden = true; $("reader").hidden = false;
    render();
  }
  function start() {
    if ($("panel").open) $("panel").close();
    const first = activeExtra || "start";
    if (!hasNode(first)) {
      openPanel("missing","故事正在准备");
      $("panelBody").append(element("p","请确认 story.js 与本页面位于同一文件夹，然后重新打开。","panel-prompt"));
      return;
    }
    history = [{ key:first,line:0 }]; phase = "line";
    save(); enterReader();
  }
  function press(id, fn) { $(id).addEventListener("click",fn); }
  function element(tag, label, className = "") {
    const el = document.createElement(tag);
    if (label) el.textContent = label;
    if (className) el.className = className;
    return el;
  }
  function makeButton(label, fn, className = "") {
    const el = element("button",label,className); el.type = "button";
    el.addEventListener("click",fn);
    return el;
  }
  function render() {
    const scene = node();
    const [actor,text,face,motion] = currentLine();
    const hasChoices = Array.isArray(scene.choices) && scene.choices.some(o => hasNode(o.to));
    if (phase === "choice" && !hasChoices) phase = "line";
    paintBg(scene.bg); unlock(scene.bg);
    $("chapter").textContent = scene.title || "序章";
    $("place").textContent = scene.place || "";
    $("place").hidden = !scene.place;
    $("speaker").textContent = names[actor] || actor;
    $("dialogue").style.setProperty("--speaker-color",speakerColors[actor] || "#f8d36a");
    $("line").textContent = text;
    const cueKey = current().key + ":" + current().line;
    const thought = window.THOUGHT_CUES?.[cueKey];
    $("thoughtCorner").hidden = phase !== "line" || !thought;
    clearTimeout(quipTimer); $("thoughtQuip").hidden = true;
    if (thought) {
      $("thoughtAvatar").src = "assets/chibi/" + thought.who + ".webp";
      $("thoughtCorner").setAttribute("aria-label",names[thought.who] + "的脑内小剧场");
      if (phase === "line" && !seenCues.has(cueKey)) {
        seenCues.add(cueKey);
        const quips = {gu:"军师本人也有盲区。",zeng:"这道题我好像见过。",yi:"这算战术暗号吗？",peng:"我先押半包饼干。",kang:"给我半分步骤分？",xin:"容我掐指一算。",yan:"这回总该猜中了吧。"};
        $("thoughtQuip").textContent = quips[thought.who] || "军师先猜一步。";
        $("thoughtQuip").hidden = false;quipTimer = setTimeout(() => { $("thoughtQuip").hidden = true; },3900);
      }
    }
    $("line").scrollTop = 0;
    $("prevLine").disabled = history.length < 2;
    $("relisten").disabled = actor === "n";
    $("voice").textContent = voiceOn ? "语音开" : "语音关";
    $("voice").setAttribute("aria-pressed",String(voiceOn));
    const lastLine = current().line === scene.lines.length - 1;
    $("advance").firstElementChild.textContent = !lastLine ? "继续" : hasChoices ? "选择" : hasNode(scene.next) ? "继续" : (activeExtra ? "读完这篇" : "读完序章");
    const portrait = $("portrait"), frame = $("portraitFrame");
    const hasPortrait = actor !== "n" && Object.hasOwn(names,actor);
    frame.hidden = !hasPortrait;
    if (hasPortrait) {
      const src = portraitPath(actor,face,scene.wardrobe);
      portrait.onerror = () => { if (portrait.getAttribute("src") === src) frame.hidden = true; };
      if (portrait.getAttribute("src") !== src) portrait.src = src;
      else if (portrait.complete && !portrait.naturalWidth) frame.hidden = true;
      portrait.className = ""; void portrait.offsetWidth;
      if (["nod","lean","shake"].includes(motion)) portrait.className = motion;
    }
    $("dialogue").hidden = phase !== "line";
    $("selection").hidden = phase !== "choice";
    $("ending").hidden = phase !== "end";
    if (phase === "choice") {
      const prompts = {start:"再见面，要聊什么？",homeroom:"怎么接过这句话？",paper:"放学，跟谁绕点路？"};
      $("questionPrompt").textContent = scene.prompt || prompts[current().key] || "你想怎么做？";
      $("choices").replaceChildren();
      for (const option of scene.choices.filter(o => hasNode(o.to))) {
        $("choices").append(makeButton(option.label, () => choose(option)));
      }
      $("choices").firstElementChild?.focus({preventScroll:true});
    }
    if (phase === "end") {
      $("endKind").textContent = activeExtra ? "放学小事 · 完" : "序章 · 完";
      $("endName").textContent = scene.title || "放学，绕点路";
      const who = endingPeople[current().key];
      $("endPocket").hidden = !who;
      if (who) $("endPocket").textContent = "打开" + names[who] + "的手账";
    }
    playVoice();
  }
  function advance() {
    if (onCover || pure || $("panel").open || phase !== "line") return;
    const scene = node();
    if (current().line + 1 < scene.lines.length) history.push({key:current().key,line:current().line+1});
    else if (scene.choices?.some(o => hasNode(o.to))) phase = "choice";
    else if (hasNode(scene.next)) history.push({key:scene.next,line:0});
    else phase = "end";
    save(); render();
  }
  function choose(option) {
    if (phase !== "choice") return;
    history.push({key:option.to,line:0,via:option.label});
    phase = "line"; save(); render();
  }
  function previous() {
    if (onCover || pure || $("panel").open) return;
    if (phase !== "line") phase = "line";
    else if (history.length > 1) {
      const removed = history.pop();
      if (removed.via) phase = "choice";
    } else return;
    save(); render();
  }
  function setPure(value) {
    stopVoice();
    pure = value;
    $("stage").classList.toggle("pure",pure);
    $("reader").hidden = pure;
    $("returnUI").hidden = !pure;
    if (pure) $("returnUI").focus({preventScroll:true});
    else $("artMode").focus({preventScroll:true});
  }
  function openPanel(view,title) {
    if (!$("panel").open) {
      pausedLineForPanel = audioOwner === "line" && activeAudio && !activeAudio.paused && !activeAudio.ended && !onCover
        ? {key:current().key,line:current().line,time:activeAudio.currentTime} : null;
    }
    stopVoice();
    panelView = view;
    const panel = $("panel");
    panel.dataset.view = view;
    panel.classList.toggle("gallery-full",view === "picture");
    $("panelTitle").textContent = title;
    $("panelBody").replaceChildren();
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
    $("panelClose").focus({preventScroll:true});
  }
  function menu() {
    openPanel("menu","阅读菜单");
    const list = element("div","","menu-buttons");
    list.append(makeButton("继续阅读",closePanel),makeButton("对白回看",showLog),makeButton("绕路手账",pocket.desk),makeButton("放学小事",showExtras),makeButton("人物手册",() => showCast()),makeButton("场景图鉴",showGallery),makeButton("返回标题",setCover),makeButton("重新开始",confirmRestart));
    const sound = element("div","","menu-buttons sound-settings");
    const musicButton = makeButton("",() => { musicOn = !musicOn; preferences(); syncMusic(); updateSound(); });
    const voiceButton = makeButton("",() => { setVoice(!voiceOn); updateSound(); });
    function updateSound() {
      musicButton.textContent = "背景音乐 · " + (musicOn ? "开" : "关");
      voiceButton.textContent = "人物语音 · " + (voiceOn ? "开" : "关");
      musicButton.setAttribute("aria-pressed",String(musicOn)); voiceButton.setAttribute("aria-pressed",String(voiceOn));
    }
    updateSound(); sound.append(musicButton,voiceButton);
    $("panelBody").append(list,sound,element("p","进度随阅读自动保存。空格或 → 继续，← 上一句，H 赏图，Esc 菜单。","help"));
  }
  function closePanel() { $("panel").close(); }
  function confirmRestart() {
    if (!history.length || phase === "end") { start(); return; }
    openPanel("restart",activeExtra ? "从本篇开头重新读？" : "从校门口重新开始？");
    const list = element("div","","menu-buttons");
    list.append(makeButton("重新开始",start),makeButton("继续当前进度",() => { closePanel(); if (onCover) enterReader(); }));
    $("panelBody").append(element("p",activeExtra ? "本篇将从第一句重新开始。" : "序章将从第一句重新开始，已收集的场景画保留。","panel-prompt"),list);
  }
  function showLog() {
    openPanel("log","对白回看");
    const fragment = document.createDocumentFragment();
    for (const item of history) {
      if (item.via) fragment.append(element("p","你的选择 · " + item.via,"log-choice"));
      const [actor,text] = story[item.key].lines[item.line];
      const entry = element("div","","log-line");
      entry.append(element("strong",names[actor] || actor),element("p",text));
      fragment.append(entry);
    }
    $("panelBody").append(fragment);
    $("panel").scrollTop = $("panel").scrollHeight;
  }
  function enterExtra(key) {
    if (!$("panel").open || !hasNode(key)) return;
    if (!onCover) save();
    activeExtra = key;
    const existing = extraProgress[key];
    if (!existing?.history?.length || existing.phase === "end") { start(); return; }
    ({history,phase} = existing);
    closePanel(); enterReader();
  }
  function showExtras() {
    openPanel("extras","放学小事");
    const list = element("div","","extras-list");
    for (const item of extras) {
      const progress = extraProgress[item.key];
      const action = progress?.phase === "end" ? "重读" : progress?.history?.length ? "继续" : "阅读";
      const button = makeButton("",() => enterExtra(item.key),"extra-card");
      const copy = element("span","","extra-card-copy");
      copy.append(element("small",item.name),element("strong",item.title),element("span",item.teaser));
      button.append(copy,element("span",action + " ›","extra-go"));
      list.append(button);
    }
    $("panelBody").append(element("p","七个人的课后短篇，各自保存阅读进度。","collection-intro"),list);
  }
  function showCast(initialActor = "gu") {
    openPanel("cast","人物手册");
    const body = $("panelBody"), roster = element("div","","roster");
    const profile = element("div","","profile");
    const left = element("div","","profile-art"), photo = element("img"), expression = element("div","","expressions");
    const outfits = element("div","","outfits");
    const detail = element("div","","profile-detail");
    left.append(photo,element("p","换装","switch-label"),outfits,element("p","表情","switch-label"),expression); profile.append(left,detail); body.append(roster,profile);
    const cast = window.CAST_NOTES || {};
    const letters = ["a","b","c","d","e","f"];
    function show(actor) {
      for (const button of roster.children) button.setAttribute("aria-pressed",String(button.dataset.actor === actor));
      const notes = cast[actor] || {};
      const faces = notes.expressions || ["表情一","表情二","表情三","表情四","表情五","表情六"];
      let outfit = "day", faceIndex = 0;
      detail.replaceChildren(element("h3",names[actor]));
      if (notes.role) {
        const prefix = names[actor] + " · ";
        const role = notes.role.startsWith(prefix) ? notes.role.slice(prefix.length) : notes.role;
        detail.append(element("p",role,"profile-role"));
      }
      const list = element("dl");
      for (const [label,key] of [["小习惯","habit"],["私底下","private"],["说话方式","voice"],["与大家","bond"]]) {
        if (notes[key]) list.append(element("dt",label),element("dd",notes[key]));
      }
      detail.append(list);
      detail.append(makeButton(actor === "gu" ? "翻开人物相册" : "翻开她的相册",() => pocket.album(actor === "gu" ? undefined : actor),"album-link"));
      expression.replaceChildren(); outfits.replaceChildren();
      function updatePortrait() {
        photo.src = portraitPath(actor,letters[faceIndex],outfit);
        const costumeName = notes.costumes?.[outfit] || outfitOptions[outfit];
        photo.alt = names[actor] + " · " + costumeName + " · " + (faces[faceIndex] || "表情" + (faceIndex+1));
        for (let i=0;i<expression.children.length;i++) expression.children[i].setAttribute("aria-pressed",String(i===faceIndex));
        for (const button of outfits.children) button.setAttribute("aria-pressed",String(button.dataset.outfit === outfit));
      }
      for (const key of ["day","uniform","off"]) {
        const label = notes.costumes?.[key] || outfitOptions[key];
        const button = makeButton(label,() => { outfit = key; updatePortrait(); });
        button.dataset.outfit = key; outfits.append(button);
      }
      letters.forEach((_,i) => {
        const label = faces[i] || "表情" + (i+1);
        const button = makeButton(label,() => { faceIndex = i; updatePortrait(); });
        button.title = label; button.setAttribute("aria-label",label);
        expression.append(button);
      });
      updatePortrait();
    }
    for (const [actor,label] of Object.entries(names)) {
      if (actor === "n") continue;
      const button = makeButton(label,() => show(actor)); button.dataset.actor = actor; roster.append(button);
    }
    show(initialActor);
  }
  function showPicture(key) {
    openPanel("picture",gallery[key]);
    const img = element("img","","gallery-art"); img.src = "assets/cg/" + key + ".webp"; img.alt = gallery[key];
    $("panelBody").append(img,makeButton("返回图鉴",showGallery,"panel-button"));
  }
  function showGallery() {
    openPanel("gallery","场景图鉴");
    const grid = element("div","","gallery-grid");
    for (const [key,label] of Object.entries(gallery)) {
      const available = unlocked.has(key);
      const button = makeButton("",() => showPicture(key)); button.disabled = !available;
      if (available) {
        const img = element("img"); img.src = "assets/cg/" + key + ".webp"; img.alt = ""; img.loading = "lazy"; button.append(img);
      }
      button.append(element("span",available ? label : "未收集"));
      grid.append(button);
    }
    $("panelBody").append(element("p","已收集 " + unlocked.size + " / " + Object.keys(gallery).length,"gallery-count"),makeButton("翻开人物相册",() => pocket.album(),"album-link"),grid);
  }
  const pocket = window.createPocketBook({openPanel,body:$("panelBody"),element,button:makeButton,play:playPanelClip,names});
  press("homePocket",pocket.desk);
  press("endPocket",() => pocket.investigate(endingPeople[current().key]));
  press("thoughtCorner",() => {
    const cue = window.THOUGHT_CUES?.[current().key + ":" + current().line];
    if (cue) pocket.thought(cue);
  });
  press("startGame",start); press("freshGame",confirmRestart); press("resumeGame",enterReader);
  press("homeExtras",showExtras); press("endExtras",showExtras); press("homeCast",() => showCast());
  press("homeGallery",showGallery); press("openMenu",menu); press("panelClose",closePanel);
  press("advance",advance); press("prevLine",previous); press("readLog",showLog);
  press("tapArea",advance); document.querySelector(".dialog-inner").addEventListener("click",advance);
  press("relisten",() => playVoice(true));
  function setVoice(enabled) {
    voiceOn = enabled; preferences();
    $("voice").textContent = voiceOn ? "语音开" : "语音关";
    $("voice").setAttribute("aria-pressed",String(voiceOn));
    if (voiceOn) playVoice(); else stopVoice();
  }
  press("voice",() => setVoice(!voiceOn));
  press("artMode",() => setPure(true)); press("returnUI",() => setPure(false));
  $("stage").addEventListener("click",e => { if (pure && e.target !== $("returnUI") && e.target !== $("artMode") && !$("panel").open) setPure(false); });
  press("leaveChoices",previous); press("endBack",previous); press("endHome",setCover);
  $("panel").addEventListener("click",e => {
    if (e.target !== $("panel")) return;
    const r = $("panel").getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closePanel();
  });
  $("panel").addEventListener("close",() => {
    if ($("panel").open) return;
    panelView = "";
    if (audioOwner === "panel") stopVoice();
    const resume = pausedLineForPanel; pausedLineForPanel = null;
    if (resume && !onCover && !pure && phase === "line" && voiceOn && !document.hidden && audioOwner !== "line"
        && current().key === resume.key && current().line === resume.line) playVoice(false,resume.time);
  });
  document.addEventListener("keydown",e => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.repeat) return;
    if ($("panel").open) {
      if (e.key === "Escape" && panelView === "picture") { e.preventDefault(); showGallery(); }
      return;
    }
    if (onCover) return;
    if (pure) {
      if (["Escape"," ","Enter","h","H"].includes(e.key)) { e.preventDefault(); setPure(false); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); menu(); return; }
    if (e.key.toLowerCase() === "h") { e.preventDefault(); setPure(true); return; }
    if (e.key === "ArrowLeft") { e.preventDefault(); previous(); return; }
    if (phase === "choice" && /^[1-9]$/.test(e.key)) { e.preventDefault(); $("choices").children[Number(e.key)-1]?.click(); return; }
    if (phase !== "line") return;
    if (e.key === "ArrowRight" || ((e.key === " " || e.key === "Enter") && !e.target.closest("button"))) { e.preventDefault(); advance(); }
  });
  document.addEventListener("click",firstGesture,{once:true,capture:true});
  document.addEventListener("visibilitychange",() => { if (document.hidden) stopVoice(); syncMusic(); });
  setCover();
})();
