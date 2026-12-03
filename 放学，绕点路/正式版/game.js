(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const story = window.STORY || {};
  const names = { gu:"古苏信", zeng:"曾欣", yi:"易黛", peng:"彭慧珺", kang:"康慧晗", xin:"徐昕", yan:"徐焱", n:"旁白" };
  const speakerColors = {gu:"#f8d36a",zeng:"#b7deef",yi:"#fdc09d",peng:"#f2c1d1",kang:"#d4ccf4",xin:"#b4e1cd",yan:"#d4e5a9",n:"#d5e7e7"};
  const release=window.RELEASE;
  const endingPeople = {zeng_whale:"zeng",yi_ear:"yi",peng_game:"peng",kang_math:"kang",xin_ticket:"xin",yan_coin:"yan"};
  const gallery = {
    gate:"放学的校门", classroom:"教室", umbrella:"伞下", map:"路线图", earbud:"耳机", coin:"硬币",
    cookies:"饼干", proof:"证明", ticket:"车票", whale:"鲸鱼", repair:"修补", darkroom:"暗房",
    relay:"接力", tactics:"战术板", riddle:"谜题", diner:"小吃店", trick:"小把戏",market:"河堤旧书市"
  };
  const winterBook=window.WINTER_BOOK;
  const winterGallery=Object.fromEntries(Object.values(winterBook.episodes).map(ep=>[ep.bg,ep.title]));
  const yearBook=window.YEAR_BOOK;
  const yearGallery=Object.fromEntries(Object.values(yearBook.units).map(ep=>[ep.bg,ep.stage==="summer"?"六月，最后一场考试以后":ep.title]));
  const yearPlaces=new Set(Object.values(yearBook.units).map(ep=>ep.placeBg).filter(Boolean));
  const wideYearArt=new Set();
  for(const ep of Object.values(yearBook.units)){
    if(ep.placeBg)wideYearArt.add(ep.bg);
    for(const art of Object.values(ep.photos||{})){yearGallery[art.bg]=art.title;wideYearArt.add(art.bg);}
  }
  Object.assign(gallery,release.gallery,winterGallery,yearGallery);
  const eventArt = bg => (Object.hasOwn(release.gallery,bg) || Object.hasOwn(winterGallery,bg) || Object.hasOwn(yearGallery,bg) || yearPlaces.has(bg) ? "正式版/" : "") + "assets/cg/"+bg+".webp";
  const pitches = { gu:.88, zeng:1.04, yi:1.09, peng:1.13, kang:.99, xin:1.06, yan:1.03 };
  const rates = { gu:.96, zeng:.92, yi:1.03, peng:1.06, kang:.97, xin:.99, yan:1.02 };
  const saveKey = "detour-autumn.reader.1";
  const settingsKey = "detour-autumn.collection.1";
  const extraKey = "detour-autumn.extras.1";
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
  const optionalKeys=new Set([...extras.map(e=>e.key),...Object.keys(winterBook.episodes),...Object.values(yearBook.units).filter(u=>hasNode(u.key)).map(u=>u.key)]);
  for(const scene of Object.values(yearBook.scenes))if(scene.yearOwner)optionalKeys.add(scene.yearOwner);
  const islandReplayEntries=new Set(Object.keys(yearBook.scenes).filter(id=>{
    const unit=yearBook.units[yearBook.scenes[id].year];
    return ["beach","tide","party","dawn"].includes(unit.stage)&&/_from[AB]$/.test(id);
  }));
  for(const id of islandReplayEntries)optionalKeys.add(id);
  function yearBookmarkOwner(frame){
    const scene=story[frame?.key];
    if(scene?.yearOwner)return scene.yearOwner;
    const unit=yearBook.units[scene?.year];
    if(!unit)return "";
    if(unit.stage==="date")return unit.key;
    const route=unit.who==="gu"?"group":unit.who;
    return "year_"+route+"_"+unit.relation+"_"+(unit.stage.startsWith("spring")?"spring1":"summer");
  }
  for (const key of optionalKeys) {
    if (extraData[key]) extraProgress[key] = validProgress(extraData[key]);
  }
  let activeExtra = "";
  const prefs = readStore(settingsKey, {});
  let {history,phase} = mainProgress;
  let voiceOn = prefs?.voice !== false;
  let musicOn = prefs?.music !== false;
  let music = null;
  let musicTheme = "";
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
  function lineInHistory(frame){
    const scene=story[frame.key],line=scene.lines[frame.line];
    if(frame.line===1&&scene.year==="year_group_open_island3"&&/_from[AB]$/.test(frame.key)&&
       !history.some(f=>story[f.key]?.year==="year_group_open_beach"||story[f.key]?.yearDay)){
      const old=yearBook.oldPierEcho?.[frame.key.slice(-1)];
      if(old)return ["n",old,"a","still",null];
    }
    return line;
  }
  function partyChoiceOnFrame(frame,bond,day){
    const scene=story[frame.key];
    if(scene?.yearBond!==bond||scene.yearDay!==day)return "";
    if(scene.year==="year_group_open_party")return scene.yearResult||scene.yearBranch||"";
    if(yearBook.units[scene.year]?.stage==="night"&&/_from[AB]$/.test(frame.key))return frame.key.slice(-1);
    return scene.yearParty||"";
  }
  function nextScene(scene){
    if(scene.nextByParty){
      for(let i=history.length-1;i>=0;i--){
        const choice=partyChoiceOnFrame(history[i],scene.yearBond,scene.yearDay);
        if(choice)return scene.nextByParty[choice];
      }
      const only=yearDesk.solePartyChoice(scene.yearBond);
      if(only)return scene.nextByParty[only];
    }
    return scene.next;
  }
  const currentLine = () => lineInHistory(current());
  const outfitOptions = {uniform:"校服",day:"上学日常",off:"周末私服",special:"活动专用",winter:"寒假冬装",spring:"春日便装",campus:"大学常服",festive:"大学节日装",swim:"大一海滩泳装"};
  function portraitPath(actor,face,wardrobe) {
    const selected = typeof wardrobe === "string" ? wardrobe : wardrobe?.[actor] || wardrobe?.default;
    const costume = Object.hasOwn(outfitOptions,selected) ? selected : "uniform";
    const prefix = costume === "uniform" ? actor : actor + "-" + costume;
    return (["special","winter","spring","campus","festive","swim"].includes(costume) ? "正式版/" : "") + "assets/portraits/" + prefix + "-" + (/^[a-f]$/.test(face) ? face : "a") + ".webp";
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
    const location = !onCover && history.length ? node()?.group?.match(/^book_(zeng|yi|peng|kang|xin|yan)_/)?.[1] : "";
    const winter = !onCover && history.length ? winterBook.episodes[node().winter] : null;
    const year=!onCover && history.length ? yearBook.units[node().year] : null;
    const route=(year||winter)?.who;
    const theme = (route && route!=="gu" ? route : location) || "common";
    if (!music || theme!==musicTheme) {
      music?.pause();musicTheme=theme;
      music = new Audio(theme==="common"?"assets/music/放学以后.m4a":"正式版/assets/music/"+theme+".m4a");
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
    const clip=currentLine()[4];
    const src=clip ? "正式版/audio/"+clip+".mp3" : "audio/"+encodeURIComponent(current().key)+"-"+current().line+".mp3";
    playClip(src,actor,text,"line",position);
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
    if (!Object.hasOwn(gallery,bg)&&!yearPlaces.has(bg)) bg = "gate";
    if (bg === currentBg) return;
    currentBg = bg;
    const img = $("backdrop");
    img.classList.remove("change");
    img.src = eventArt(bg);
    const holidayPlate = wideYearArt.has(bg);
    $("stage").classList.toggle("wide-memory",holidayPlate);
    if (holidayPlate) $("scenery").style.setProperty("--memory-art",'url("'+img.src+'")');
    else $("scenery").style.removeProperty("--memory-art");
    void img.offsetWidth;
    img.classList.add("change");
  }
  function setCover() {
    setAuto(false);stopVoice();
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
    paintBg("gate");syncMusic();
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
    clearTimeout(autoTimer);
    const scene = node();
    const [actor,text,face,motion] = currentLine();
    const hasChoices = Array.isArray(scene.choices) && scene.choices.some(o => hasNode(o.to));
    if (phase === "choice" && !hasChoices) phase = "line";
    markVisit(scene);
    $("playActivity").hidden=phase!=="line" || !Object.hasOwn(window.RELEASE_ACTIVITIES || {},scene.bg);
    $("playActivity").textContent=progress.activities.includes(scene.bg)?"再玩一次":"试一试";
    paintBg(scene.bg); unlock(scene.bg);if(scene.yearPhoto)yearDesk.rememberPhoto(scene);syncMusic();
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
    const breakfastShutter = lastLine && scene.year === "year_group_open_dawn" &&
      !scene.yearPhoto && story[scene.next]?.yearPhoto;
    $("advance").classList.toggle("shutter",Boolean(breakfastShutter));
    const advanceLabel = !lastLine ? "继续" : hasChoices ? "选择" : hasNode(scene.next) ? "继续" : (activeExtra ? "读完这篇" : "收录结局");
    $("advance").firstElementChild.textContent = breakfastShutter ? "按下定时快门" : advanceLabel;
    const portrait = $("portrait"), frame = $("portraitFrame");
    const hasPortrait = !scene.yearPhoto && actor !== "n" && Object.hasOwn(names,actor);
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
    $("yearAside").hidden=phase!=="choice" || !Object.hasOwn(window.YEAR_CLUES||{},scene.year);
    $("innExtra").hidden = phase !== "choice" || !["year_group_open_party","year_group_open_night"].includes(scene.year);
    if(scene.yearResult && current().line===scene.lines.length-1)yearDesk.record(scene.year,scene.yearResult,scene.yearBond);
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
      const ep=winterBook.episodes[scene.winter],year=yearBook.units[scene.year];
      $("endYear").hidden=!year&&!ep&&!release.endings[scene.ending];
      const date=year?.stage==="uni"&&year.relation==="love"?yearBook.units["year_"+year.who+"_love_date"]:null;
      const nextCaption={spring2:"一年后 · 高考散场",date:"与她过圣诞 · 大学圣诞与跨年",uni:"和朋友过圣诞 · 大学圣诞与跨年",nye:"下一站 · 大一暑假海盐岛"};
      $("endYear").textContent=date?"继续约会 · "+date.title:year?(nextCaption[year.stage]||"翻新学年纪念册"):"继续同一段关系 · 春日邀约";
      $("endYearJournal").hidden=!year||year.stage==="island3";
      const letter=Object.values(winterBook.episodes).find(item=>item.requires && item.requires===scene.ending);
      $("endWinter").hidden=!ep&&!letter;
      $("endWinter").textContent=ep?"看这张明信片":"拆开寒假来信";
      if(ep){
        const chosen=history.map(frame=>story[frame.key].winterBranch).find(Boolean);
        winterDesk.stamp(ep,chosen);
      }
      $("endKind").textContent = year ? ({date:"大学恋人约会 · 完",uni:"大学初秋 · 完",spring2:"高二下春季 · 完",nye:"大学圣诞与跨年 · 完",island3:"大一暑假海盐岛 · 完"}[year.stage]||"新学年 · 完") : ep ? "寒假来信 · 已收件" : activeExtra ? "放学小事 · 完" : (release.endings[scene.ending]?.kind || "秋季") + "结局 · 完";
      $("endName").textContent = scene.title || "放学，绕点路";
      const who = endpointPerson();
      $("endPocket").hidden = !who;
      if (who) $("endPocket").textContent = "打开" + names[who] + "的手账";
    }
    playVoice();
    if (phase === "line" && !onCover) {
      const here=current(), already=readLines[here.key]??-1;
      if(here.line>already){readLines[here.key]=here.line;writeStore(readKey,readLines);}
      $("skipRead").disabled=!(here.line+1<scene.lines.length && (readLines[here.key]??-1)>here.line);
      if(autoOn) planAuto();
    } else setAuto(false);
  }
  function advance() {
    if (onCover || pure || $("panel").open || phase !== "line") return;
    const scene = node();
    if (current().line + 1 < scene.lines.length) history.push({key:current().key,line:current().line+1});
    else if (scene.choices?.some(o => hasNode(o.to))) phase = "choice";
    else if (hasNode(scene.next)) history.push({key:nextScene(scene),line:0});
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
    setAuto(false);stopVoice();
    pure = value;
    $("stage").classList.toggle("pure",pure);
    $("reader").hidden = pure;
    $("returnUI").hidden = !pure;
    if (pure) $("returnUI").focus({preventScroll:true});
    else $("artMode").focus({preventScroll:true});
  }
  function openPanel(view,title) {
    setAuto(false);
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
    list.append(makeButton("继续阅读",closePanel),makeButton("路线与结局",showRoutes),makeButton("寒假邮局",()=>winterDesk.show()),makeButton("春日邀约",()=>yearDesk.show("spring")),makeButton("高考后与大学初秋",()=>yearDesk.show("campus")),makeButton("大学圣诞与跨年",()=>yearDesk.show("holiday")),makeButton("大一暑假海盐岛",()=>yearDesk.show("island")),makeButton("存档与读档",showSlots),makeButton("放学游艺册",showGames),makeButton("对白回看",showLog),makeButton("绕路手账",pocket.desk),makeButton("放学小事",showExtras),makeButton("人物手册",() => showCast()),makeButton("场景图鉴",showGallery),makeButton("返回标题",setCover),makeButton("重新开始",confirmRestart));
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
    $("panelBody").append(element("p",activeExtra ? "本篇将从第一句重新开始。" : "将从校门口重新开始。已解锁的章节、结局和场景画会保留。","panel-prompt"),list);
  }
  function showLog() {
    openPanel("log","对白回看");
    const fragment = document.createDocumentFragment();
    for (const item of history) {
      if (item.via) fragment.append(element("p","你的选择 · " + item.via,"log-choice"));
      const [actor,text] = lineInHistory(item);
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
  const autumnProfiles = {
    gu: {
      saying: "“成交。先说好……”他讲条件常带笑，真有想要的东西反倒磨蹭。",
      family: "家里吃饭总开着电视。他给易黛录歌那晚，爸妈正抢遥控器，只好躲到桌下唱。爸爸会给晚回来的他留一碗汤。",
      dislike: "最怕有人当众拿朋友的秘密起哄。别人拿他自己开玩笑，他接得可快了。"
    },
    zeng: {
      saying: "“你先把星期几说清楚。”初三那次没赶上的约会，让她养成了把日子问到底的习惯。",
      family: "随家人搬过几次家。妈妈和隔壁徐家往来，外婆还记得老市场里哪家的酸番茄适合煮鱼汤。她用照片认回这些地方。",
      dislike: "介意别人拿着她的相机指挥她拍谁。想留在照片里的人，她习惯先征得同意。"
    },
    yi: {
      saying: "“走啊，我接你。”球场上说得最顺。碰见曾欣有时还会脱口喊“嫂子”，喊完才去看她的脸。",
      family: "饭厅里一直贴着她换牙那年拿的奖状。妈妈把跳绳奖牌的故事讲给每一个客人，她自己更想说接力掉棒以后队友做了什么。",
      dislike: "最恼火的是那句“反正你是兄弟”。替人挡过雨，也想有一次被人正儿八经地撑着伞送回去。"
    },
    peng: {
      saying: "“给你留一口。”一块饼干能掰出两个人的份，最后那口留给谁，她记性特别好。",
      family: "彭家的饭桌吃完饭就变成桌游工作台。妈妈替她腾走汤盆，开玩笑说备用订书针八成又掉进零食袋了。",
      dislike: "最介意队伍嫌新人拖进度，随手把他踢掉。真惹毛她的还有一句“你当队长肯定没想自己玩”。"
    },
    kang: {
      saying: "“先确定条件。”连约人散步都想先问清起点，偏偏最想问的那句话常常排在最后。",
      family: "她会给家里人出灯谜。爸爸教她削土豆，眼看一只土豆快被她量出坐标，干脆把她请去饭桌上做第一个尝菜的人。",
      dislike: "不喜欢旁人替她保证“年级第一肯定会”。题没想通，她愿意自己承认，也想保留再想一会儿的时间。"
    },
    xin: {
      saying: "“几点？我记一下。”哪怕是约人吃面，她也认真得像在订两张连号的电影票。",
      family: "父母经营街边面馆。爸爸备第二天的菜，妈妈收摊算账。她从小记得常客口味，最近才肯腾出一口小锅试自己的卤。",
      dislike: "最怕一件原本可以说清的事被人用“改天”带过去。越在意这句话，她越能听出自己也让别人等过。"
    },
    yan: {
      saying: "“这位观众，借只手。”一桌人围着她时张口就来，只剩古苏信，她会先把硬币在手心攥暖。",
      family: "住在曾欣隔壁，两家会借酱油，也会替对方收衣服。她练近景魔术用的旧硬币，是小时候跟外婆去公共浴室留下的。",
      dislike: "逗人脸红可以，追着已经说停的人再讨一遍笑就过了界。她碰上这种起哄，会第一个转走话题。"
    }
  };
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
      const looks={gu:"靛蓝牛角扣大衣与条纹围巾",zeng:"雾蓝呢大衣与乳白围巾",yi:"红椒色绗缝棉服",peng:"姜黄棉外套与手织连指手套",kang:"梅紫短大衣与浅绿高领",xin:"暖褐色大衣与藏青围巾",yan:"羊羔绒领松绿短夹克"};
      const fresh={gu:["鼠尾草绿春夹克","靛蓝斜纹工装衫"],zeng:["灰蓝春日开衫","沙色摄影衬衣"],yi:["珊瑚红拼色运动夹克","湖绿跑步风衣"],peng:["姜黄格纹叠穿","青绿工具马甲"],kang:["薄荷衬衣梅紫背心","炭灰西装与紫色内搭"],xin:["砖红条纹与亚麻背心","藏青工作衬衫"],yan:["苔绿夹克丁香色里衬","深茄紫灯芯绒衬衣"]};
      const festive={zeng:"松针绿牛角扣大衣",yi:"橘红拼海军蓝羽绒夹克",peng:"焦糖羊羔绒与钴蓝围巾",kang:"靛蓝人字纹短大衣",xin:"铁锈红束带长大衣",yan:"银灰飞行夹克与紫围巾"};
      const swim={gu:"蓝灰防晒衣与海蓝泳裤",zeng:"长春花蓝白边比基尼",yi:"珊瑚橙拼深蓝运动比基尼",peng:"向日葵黄小格比基尼",kang:"靛蓝几何线比基尼",xin:"砖红米白束带比基尼",yan:"墨绿紫边比基尼"};
      const notes = {...cast[actor], ...autumnProfiles[actor],costumes:{...cast[actor]?.costumes,winter:looks[actor],spring:fresh[actor][0],campus:fresh[actor][1],festive:festive[actor],swim:"大一海滩·"+swim[actor]}};
      const faces = notes.expressions || ["表情一","表情二","表情三","表情四","表情五","表情六"];
      let outfit = "day", faceIndex = 0;
      detail.replaceChildren(element("h3",names[actor]));
      if (notes.role) {
        const prefix = names[actor] + " · ";
        const role = notes.role.startsWith(prefix) ? notes.role.slice(prefix.length) : notes.role;
        detail.append(element("p",role,"profile-role"));
      }
      const list = element("dl");
      for (const [label,key] of [["口头禅","saying"],["小习惯","habit"],["家里","family"],["最介意","dislike"],["私底下","private"],["说话方式","voice"],["与大家","bond"]]) {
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
      for (const key of ["day","uniform","off","special","winter","spring","campus",...(festive[actor]?["festive"]:[]),"swim"]) {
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
  function showPicture(key,back=showGallery) {
    if(!unlocked.has(key))return;
    openPanel("picture",gallery[key]);
    const img = element("img","","gallery-art"); img.src = eventArt(key); img.alt = gallery[key];
    $("panelBody").append(img,makeButton(back===showGallery?"返回图鉴":"返回纪念册",back,"panel-button"));
  }
  function showGallery() {
    openPanel("gallery","场景图鉴");
    const grid = element("div","","gallery-grid");
    for (const [key,label] of Object.entries(gallery)) {
      const available = unlocked.has(key);
      const button = makeButton("",() => showPicture(key)); button.disabled = !available;
      if (available) {
        const img = element("img"); img.src = eventArt(key); img.alt = ""; img.loading = "lazy"; button.append(img);
      }
      button.append(element("span",available ? label : "未收集"));
      grid.append(button);
    }
    $("panelBody").append(element("p","已收集 " + unlocked.size + " / " + Object.keys(gallery).length,"gallery-count"),makeButton("翻开人物相册",() => pocket.album(),"album-link"),grid);
  }
  const readKey="detour-autumn.read-lines.1";
  const readLines=readStore(readKey,{})||{};
  let autoOn=false,autoTimer=null;
  function setAuto(flag){
    autoOn=flag;clearTimeout(autoTimer);
    $("autoRead").setAttribute("aria-pressed",String(flag));$("autoRead").textContent=flag?"自动中":"自动";
  }
  function planAuto(){
    clearTimeout(autoTimer);if(!autoOn||onCover||pure||phase!=="line"||$("panel").open)return;
    const here=current(), actor=currentLine()[0], t=currentLine()[1];
    const waiting=actor==="n" || !voiceOn ? Math.max(1400,Math.min(15000,t.length*160)) : Math.min(5500,Math.max(1100,t.length*78));
    const tick=()=>{
      if(!autoOn||onCover||document.hidden||pure||$("panel").open||phase!=="line"||current()!==here){setAuto(false);return;}
      if((audioOwner==="line"&&activeAudio&&!activeAudio.ended&&!activeAudio.paused)||window.speechSynthesis?.speaking){autoTimer=setTimeout(tick,240);return;}
      advance();
    };
    autoTimer=setTimeout(tick,waiting);
  }
  press("autoRead",()=>{setAuto(!autoOn);if(autoOn)planAuto();});
  press("skipRead",()=>{
    const at=current(),max=Math.min(readLines[at.key]??-1,node().lines.length-1);
    if(at.line>=max)return;setAuto(false);
    for(let i=at.line+1;i<=max;i++)history.push({key:at.key,line:i});
    save();render();
  });
  const slotKey="detour-autumn.slots.1";
  function showSlots(){
    openPanel("slots","存档与读档");
    const body=$("panelBody"),slots=readStore(slotKey,{})||{};
    body.append(element("p","自动续读另外保存。手动书签可留在约会之前或结局分歧处。","collection-intro"));
    for(let i=1;i<=4;i++){
      const entry=slots[i],v=entry&&validProgress(entry),last=v?.history.at(-1),row=element("section","","route-sheet");
      row.append(element("strong","书签 "+i+"　"+(last? story[last.key].title+" · 第 "+(last.line+1)+" 句":"空")));
      const bar=element("div","","route-stops");
      const store=()=>{slots[i]={history:history.slice(),phase,extra:activeExtra};writeStore(slotKey,slots);showSlots()};
      bar.append(makeButton(last?"更新书签":"存入这里",()=>{
        if(!last){store();return}openPanel("replace-slot","更新书签 "+i+"？");
        $("panelBody").append(makeButton("确认更新",store),makeButton("保留原书签",showSlots));
      }));
      if(last)bar.append(makeButton("读取",()=>{
        const first=v.history[0].key;
        pausedLineForPanel=null;activeExtra=(islandReplayEntries.has(first)?first:yearBookmarkOwner(last))||(optionalKeys.has(entry.extra)?entry.extra:"");
        history=v.history.slice();phase=v.phase;save();closePanel();enterReader();
      }));
      row.append(bar);body.append(row);
    }
  }
  const archiveKey="detour-autumn.album.1";
  const savedArchive=readStore(archiveKey,{})||{};
  const progress={visited:Array.isArray(savedArchive.visited)?savedArchive.visited:[],endings:Array.isArray(savedArchive.endings)?savedArchive.endings:[],activities:Array.isArray(savedArchive.activities)?savedArchive.activities:[],junction:savedArchive.junction===true};
  function record(field,value){
    if(!value||progress[field].includes(value))return;
    progress[field].push(value);writeStore(archiveKey,progress);
  }
  function markVisit(scene){
    if(activeExtra)return;
    if(scene.group)record("visited",scene.group);
    if(scene.bg==="common_16" && phase==="choice" && !progress.junction){progress.junction=true;writeStore(archiveKey,progress);}
    if(phase==="end"&&scene.ending)record("endings",scene.ending);
  }
  function endpointPerson(){
    const who=release.endings[node().ending]?.who || endingPeople[current().key];
    return who && who!=="group" ? who : null;
  }
  function openChapter(k){
    if(!hasNode(k))return;
    const last=mainProgress.history.at(-1);
    const change=()=>{
      pausedLineForPanel=null;activeExtra="";history=[{key:k,line:0}];phase="line";
      save();closePanel();enterReader();
    };
    if(last&&mainProgress.phase!=="end"&&last.key!==k){
      openPanel("chapter-confirm","从这一章重新读？");
      $("panelBody").append(element("p","将更新当前续读位置。已解锁的章节与结局仍可随时回看。","panel-prompt"),makeButton("从这里读",change),makeButton("返回章节",showRoutes));
    }else change();
  }
  function showRoutes(){
    openPanel("routes","路线与结局");
    const body=$("panelBody");
    body.append(element("p","已收录 "+progress.endings.length+" / 13 个结局。读到十一月分岔口后，可以在这里另赴一约。","collection-intro"));
    for(const route of ["common","zeng","yi","peng","kang","xin","yan","group"]){
      const chapters=release.chapters.filter(c=>c.route===route);
      if(!chapters.length)continue;
      const wrap=element("details","","route-sheet"),summary=element("summary");
      const visited=chapters.filter(c=>progress.visited.includes(c.key)).length;
      summary.textContent=chapters[0].section+"　"+visited+" / "+chapters.length+" 场";
      wrap.append(summary);if((!onCover&&node()?.section===chapters[0].section)||(onCover&&route==="common"))wrap.open=true;
      const list=element("div","","route-stops");
      chapters.forEach((c,i)=>{
        const unlocked=progress.visited.includes(c.key) || (progress.junction&&route!=="common"&&i===0);
        const e=release.endings[c.key],label=e?(progress.endings.includes(c.key)?"✓ "+e.title:unlocked?e.title:e.kind+"结局 · 未收录"):c.title;
        const b=makeButton(label,()=>openChapter(c.key));b.disabled=!unlocked;
        b.title=unlocked?c.place:"读到这一场后解锁";list.append(b);
      });
      wrap.append(list);body.append(wrap);
    }
  }
  function showGame(id){
    if(!Object.hasOwn(window.RELEASE_ACTIVITIES||{},id))return;
    openPanel("chapter-activity",window.RELEASE_ACTIVITIES[id]);
    const container=element("div","","release-activity");
    $("panelBody").append(container);
    window.mountReleaseActivity(id,container,()=>{
      record("activities",id);if(!onCover&&!activeExtra)$("playActivity").textContent="再玩一次";
    });
    $("panelBody").append(makeButton("返回游艺册",showGames,"album-link"));
  }
  function showGames(){
    openPanel("chapter-games","放学游艺册");
    const body=$("panelBody"),list=element("div","","route-stops");
    body.append(element("p","已盖章 "+progress.activities.length+" / 8。每项都能单独玩，也可以走到那一幕再试。","collection-intro"));
    for(const [id,title] of Object.entries(window.RELEASE_ACTIVITIES||{}))
      list.append(makeButton((progress.activities.includes(id)?"✓ ":"")+title,()=>showGame(id)));
    body.append(list,makeButton("六个人的礼物手账",()=>pocket.desk(),"album-link"));
  }
  press("homeRoutes",showRoutes);press("endRoutes",showRoutes);press("homeGames",showGames);
  press("playActivity",()=>showGame(node().bg));

  function readSeparateEpisode(id){
    if(!onCover)save();
    if(!$("panel").open)openPanel("extra-enter","阅读");
    enterExtra(id);
  }
  function readCampus(id){
    const atEnd=frame=>{
      const scene=story[frame?.key];
      return scene?.year===id && Boolean(scene.yearResult) && frame.line===scene.lines.length-1;
    };
    for(const [k,scene] of Object.entries(yearBook.scenes)){
      if(scene.year===id&&scene.yearResult&&(readLines[k]??-1)>=scene.lines.length-1)return true;
    }
    if(Object.values(extraProgress).some(v=>atEnd(v.history.at(-1)))||atEnd(mainProgress.history.at(-1)))return true;
    return Object.values(readStore(slotKey,{})||{}).some(slot=>atEnd(slot?.history?.at?.(-1)));
  }
  const yearDesk=window.createYearDesk({book:yearBook,names,openPanel,body:$("panelBody"),el:element,button:makeButton,
    readStore,writeStore,endings:()=>progress.endings,bookmark:id=>extraProgress[id],readEpisode:readSeparateEpisode,
    allBookmarks:()=>[mainProgress,...Object.values(extraProgress),...Object.values(readStore(slotKey,{})||{}).map(validProgress)],
    readCampus,partyChoiceOnFrame,hasArt:id=>unlocked.has(id),viewArt:showPicture});
  press("homeSpring",()=>yearDesk.show("spring"));press("homeCampus",()=>yearDesk.show("campus"));
  press("homeHoliday",()=>yearDesk.show("holiday"));press("homeIsland",()=>yearDesk.show("island"));
  press("endYearJournal",()=>yearDesk.openJournal(node()));press("endYear",()=>yearDesk.fromScene(node()));press("yearAside",()=>yearDesk.openDraft(node().year));
  const winterDesk=window.createWinterDesk({
    book:winterBook,names,openPanel,body:$("panelBody"),element,button:makeButton,
    readStore,writeStore,collectedEndings:()=>progress.endings,readProgress:id=>extraProgress[id],
    openEpisode:readSeparateEpisode,
    openChoice:id=>{
      const scene=story[id];
      if(!scene?.choices)return;
      if(!onCover)save();
      pausedLineForPanel=null;activeExtra=id;
      history=scene.lines.map((_,line)=>({key:id,line}));phase="choice";save();closePanel();enterReader();
    }
  });
  press("homeWinter",winterDesk.show);
  press("endWinter",()=>{
    const scene=node();
    if(scene.winter){winterDesk.photo(scene.winter);return;}
    const episode=Object.values(winterBook.episodes).find(ep=>ep.requires===scene.ending);
    if(episode)winterDesk.begin(episode.key);
  });
  const pocket = window.createPocketBook({openPanel,body:$("panelBody"),element,button:makeButton,play:playPanelClip,names});
  press("homePocket",pocket.desk);
  press("endPocket",() => pocket.investigate(endpointPerson()));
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
  press("innExtra",() => {
    if ($("innExtra").hidden) return;
    openPanel("inn-table","桌边加赛");
    window.openInnTable({body:$("panelBody"),bond:node().yearBond,cards:yearBook.partyCards,
      names,el:element,button:makeButton,readStore,writeStore,play:playPanelClip,stop:stopVoice,close:closePanel});
  });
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
  function openShortcut(){
    const section=location.hash.slice(1);
    if(section==="winter")winterDesk.show();
    else if(["spring","campus","holiday","island"].includes(section))yearDesk.show(section);
  }
  setCover();
  openShortcut();window.addEventListener("hashchange",openShortcut);
})();
