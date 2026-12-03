/* The notebook stores independent entries for each period and relationship. */
window.createYearDesk=function({book,names,openPanel,body,el,button,readStore,writeStore,endings,bookmark,allBookmarks=()=>[],readEpisode,readCampus,partyChoiceOnFrame,hasArt,viewArt}){
  const key="detour-year.notebook.1", cache=readStore(key,{})||{};
  const people=["group","zeng","yi","peng","kang","xin","yan"];
  const relations={open:"七人同行",love:"恋人",friend:"朋友"};
  const terms={spring:"春日邀约",campus:"高考后与大学初秋",holiday:"大学圣诞与跨年",island:"大一暑假海盐岛"};
  const entry=(person,relation,term)=>book.units["year_"+person+"_"+relation+"_"+(term==="spring"?"spring1":"summer")];
  const last=(person,relation,term)=>book.units["year_"+person+"_"+relation+"_"+(term==="spring"?"spring2":"uni")];
  const dates={spring1:"高二下 · 三月",spring2:"高二下 · 五月",summer:"次年高考后 · 六月",uni:"大一 · 十月",date:"大学恋人约会",xmas:"大学 · 圣诞",nye:"大学 · 跨年",island1:"大一暑假 · 出发",island2:"大一暑假 · 栈道",beach:"大一暑假 · 海滩下午",tide:"大一暑假 · 海岛傍晚",party:"大一暑假 · 民宿游戏",night:"大一暑假 · 游戏以后",dawn:"大一暑假 · 清晨",island3:"大一暑假 · 归航"};
  const prefs=Object.fromEntries(Object.keys(terms).map(t=>[t,people.includes(cache[t])?cache[t]:"group"]));
  const newTerm=t=>t==="holiday"||t==="island";
  const bond=person=>person==="group"?"friend":person;
  const isIsland=ep=>["beach","tide","party","night","dawn"].includes(ep.stage)||ep.stage.startsWith("island");
  const photoStamp=(id,who)=>id+"@"+who;
  const islandPhotos=new Set(Array.isArray(cache.islandPhotos)?cache.islandPhotos:[]);
  const later=new Set(Array.isArray(cache.later)?cache.later:[]);
  const adopted=new Set(Array.isArray(cache.adopted)?cache.adopted.filter(x=>/^book_(zeng|yi|peng|kang|xin|yan)_(love|friend)$/.test(x)):[]);
  const drafts=new Set(Array.isArray(cache.drafts)?cache.drafts.filter(x=>Object.hasOwn(window.YEAR_CLUES||{},x)):[]);
  const notes={};
  for(const [id,branches] of Object.entries(cache.notes||{})){
    const [unit,person]=id.split("@");
    if(book.units[unit]&&(!person||["friend",...people.slice(1)].includes(person)&&isIsland(book.units[unit]))&&Array.isArray(branches)){
      const kept=[...new Set(branches.filter(b=>b==="A"||b==="B"))];if(kept.length)notes[id]=kept;
    }
  }
  const save=()=>writeStore(key,{...prefs,adopted:[...adopted],drafts:[...drafts],notes,later:[...later],islandPhotos:[...islandPhotos]});
  function rememberPhoto(scene){
    if(!scene.yearBond||!scene.yearPhoto)return;
    const stamp=photoStamp(scene.bg,scene.yearBond);
    if(!islandPhotos.has(stamp)){islandPhotos.add(stamp);save();}
  }
  function record(id,b,who){
    if(!book.units[id]?.notes[b])return;
    if(who)id=photoStamp(id,who);
    const list=notes[id]||(notes[id]=[]);if(!list.includes(b)){list.push(b);save();}
  }
  function solePartyChoice(who){
    const attested=notes[photoStamp("year_group_open_party",who)]||[];
    return attested.length===1?attested[0]:"";
  }
  function dateFor(person){return book.units["year_"+person+"_love_date"];}
  function canDate(ep){
    return ep?.stage==="date" && Boolean(notes[ep.requires]?.length || readCampus(ep.requires) || bookmark(ep.key)?.history.length || hasArt(ep.bg));
  }
  function dateButton(ep){
    const saved=bookmark(ep.key);
    const label=saved?.phase==="end"?"重读约会":saved?.history.length?"从约会书签继续":"继续约会";
    const go=button(label+" · "+ep.title,()=>{if(canDate(ep))readEpisode(ep.key);},"year-read");
    go.dataset.yearDate=ep.key;return go;
  }
  const holidayId=(person,stage)=>"year_"+person+"_"+(person==="group"?"open":"love")+"_"+stage;
  const startLater=(term,person)=>term==="holiday"?holidayId(person,"xmas"):"year_group_open_island1"+(person==="group"?"":"_"+person);
  function completed(id){return Boolean(notes[id]?.length||readCampus(id));}
  function inherits(term,person){
    if(term==="island")return completed(holidayId(person,"nye"));
    if(person!=="group")return completed(holidayId(person,"date"));
    return completed("year_group_open_uni")||people.slice(1).some(p=>completed("year_"+p+"_friend_uni"));
  }
  function goLater(term,person,inherit=false){
    const start=startLater(term,person);
    if(!book.scenes[start])return;
    prefs[term]=person;
    if(inherit||later.has(start)||bookmark(start)?.history.length||inherits(term,person)){
      later.add(start);save();readEpisode(start);return;
    }
    openPanel("year-backstory","确认"+(term==="island"?"海岛之行":"节日")+"的前情");
    body.append(el("p",person==="group"?"七个人以朋友的身份相聚。":"古苏信正在和"+names[person]+"交往。其他五位仍是两人的朋友。","year-context"));
    const actions=el("div","","route-stops"),ok=button("按这个前情开始",()=>{later.add(start);save();readEpisode(start);});
    ok.dataset.yearConfirm="";actions.append(ok,button("回到选人",()=>show(term,person)));body.append(actions);
  }
  function laterShelf(term,person){
    const start=startLater(term,person),first=book.units[book.scenes[start].year];
    const stages=term==="holiday"?["xmas","nye"].map(stage=>book.units[holidayId(person,stage)]):
      ["island1","island2","beach","tide","party","night","dawn","island3"].map(stage=>book.units[["tide","night","dawn"].includes(stage)?holidayId(person,stage):"year_group_open_"+stage]).filter(Boolean);
    const row=el("section","","year-route"),art=el("img","","year-thumb");
    art.src="正式版/assets/cg/"+first.placeBg+".webp";art.alt=first.place;
    const info=el("div","","year-route-copy"),saved=bookmark(start);
    info.append(el("small",person==="group"?"七人同行 · 朋友":"与"+names[person]+"交往中"),el("h3",first.title),el("p",stages.map(s=>s.place).join("　→　")));
    const launch=button(saved?.history.length?(saved.phase==="end"?"重读这一程":"从书签继续"):"开始这段故事",()=>goLater(term,person),"year-read");
    launch.dataset.yearStart=start;info.append(launch);
    if(term==="island"){appendBeachReplay(info,person,saved);appendTideReplay(info,person);appendPartyReplay(info,person);appendDawnReplay(info,person);}
    row.append(art,info);return row;
  }
  function appendBeachReplay(info,person,trail){
    const previous=book.units.year_group_open_island2,shore=book.units.year_group_open_beach;
    if(!shore)return;
    const history=trail?.history||[],bondId=bond(person);
    const crossing=history.slice().reverse().find(frame=>{
      const scene=book.scenes[frame.key];
      return scene?.year===previous.key&&scene.yearResult&&frame.line===scene.lines.length-1;
    });
    const pier=history.find(x=>book.scenes[x.key]?.year==="year_group_open_island3"&&/_from[AB]$/.test(x.key));
    const tag=(crossing&&book.scenes[crossing.key].yearResult)||entryNotes(previous,person).at(-1)||pier?.key.slice(-1);
    const past=tag||history.some(x=>book.scenes[x.key]?.year==="year_group_open_island3")||
      islandPhotos.has(photoStamp("year_group_open_island3",bondId));
    if(!past)return;
    const actions=el("div","","route-stops");
    for(const carry of tag?[tag]:["A","B"]){
      const entry=shore.key+(person==="group"?"":"_"+person)+"_from"+carry;
      const saved=bookmark(entry);
      const label=tag?(saved?.history.length&&saved.phase!=="end"?"继续海滩书签":"补读海滩下午"):
        "补读海滩 · "+(carry==="A"?"接手绘小票":"接栈道录音");
      const replay=button(label,()=>readEpisode(entry),"year-read");replay.dataset.yearBeach=entry;
      actions.append(replay);
    }
    info.append(actions);
  }
  function appendTideReplay(info,person){
    const ep=book.units[holidayId(person,"tide")],shore=book.units.year_group_open_beach,who=bond(person);
    if(!ep)return;
    const carries=new Set(entryNotes(shore,person));
    for(const [tag] of ownedPhotos(shore,person))carries.add(tag);
    let finished=islandPhotos.has(photoStamp("year_group_open_island3",who))||entryNotes(book.units.year_group_open_island3,person).length>0;
    for(const progress of allBookmarks()){
      for(const frame of progress?.history||[]){
        const scene=book.scenes[frame.key];if(scene?.yearBond!==who)continue;
        if(scene.year===shore.key&&scene.yearPhoto)carries.add(scene.yearResult);
        if(scene.year===ep.key)carries.add(scene.yearDay);
        if(scene.year==="year_group_open_island3")finished=true;
      }
    }
    if(!carries.size&&!finished)return;
    const actions=el("div","","route-stops");
    for(const carry of ["A","B"].filter(b=>!carries.size||carries.has(b))){
      const entry=ep.key+"_from"+carry,trail=bookmark(entry);
      const action=trail?.history.length&&trail.phase!=="end"?"继续傍晚书签":person==="group"?"补读海岛傍晚":"补读海岛约会";
      const open=button(action+" · "+(carry==="A"?"沙排之后":"沙城之后"),()=>readEpisode(entry),"year-read");
      open.dataset.yearTide=entry;actions.append(open);
    }
    info.append(actions);
  }
  function appendPartyReplay(parent,person){
    const party=book.units.year_group_open_party;
    if(!party)return;
    const who=bond(person),tide=book.units[holidayId(person,"tide")],shore=book.units.year_group_open_beach;
    const days=new Set(entryNotes(shore,person)),evenings=new Set(entryNotes(tide,person)),pairs=new Set();
    for(const [tag] of ownedPhotos(shore,person))days.add(tag);
    let eligible=evenings.size>0||islandPhotos.has(photoStamp(tide.bg,who))||
      islandPhotos.has(photoStamp("year_group_open_island3",who))||entryNotes(book.units.year_group_open_island3,person).length>0;
    for(const progress of allBookmarks()){
      for(const frame of progress?.history||[]){
        const scene=book.scenes[frame.key];if(scene?.yearBond!==who)continue;
        if(scene.yearDay)days.add(scene.yearDay);
        if(scene.year===shore.key&&scene.yearPhoto)days.add(scene.yearResult);
        if(scene.year==="year_group_open_island3")eligible=true;
        const evening=scene.year===tide.key&&scene.yearPhoto?scene.yearResult:scene.yearTide;
        if(evening&&scene.yearDay){pairs.add(scene.yearDay+evening);evenings.add(evening);eligible=true;}
      }
    }
    if(!eligible)return;
    const confirmed=pairs.size>0;
    if(!confirmed){
      for(const day of days.size?days:["A","B"])for(const tideChoice of evenings.size?evenings:["A","B"])pairs.add(day+tideChoice);
    }
    const actions=el("div","","route-stops");
    if(!confirmed&&pairs.size>1)actions.append(el("p","这份旧书签没有留下完整的当天选择。选一段前情，再进民宿客厅。","collection-intro"));
    for(const pair of [...pairs].sort()){
      const [day,evening]=pair,entry=party.key+"_"+who+"_day"+day+"_from"+evening;
      const old=bookmark(entry);
      const prefix=old?.history.length&&old.phase!=="end"?"继续民宿书签":"补读民宿夜场";
      const label=book.scenes[tide.key+"_from"+day].choices[evening==="A"?0:1].label;
      const open=button(prefix+(pairs.size>1?" · "+(day==="A"?"沙排":"沙城")+"／"+label:""),()=>readEpisode(entry),"year-read");
      open.title=(day==="A"?"沙排之后":"沙城之后")+" · "+label;open.dataset.yearParty=entry;
      actions.append(open);
    }
    parent.append(actions);
  }
  function appendDawnReplay(parent,person){
    const ep=book.units[holidayId(person,"dawn")];if(!ep)return;
    const who=bond(person),night=book.units[ep.requires],shore=book.units.year_group_open_beach,pier=book.units.year_group_open_island3;
    const soleMode={A:"truth",B:"dare"}[solePartyChoice(who)]||"neutral";
    const days=new Set(entryNotes(shore,person)),nights=new Set(entryNotes(night,person)),starts=new Set();
    for(const [tag] of ownedPhotos(shore,person))days.add(tag);
    let reached=nights.size>0||entryNotes(pier,person).length>0||[night.bg,ep.bg,pier.bg].some(bg=>islandPhotos.has(photoStamp(bg,who)));
    function add(day,mode,last){starts.add(ep.key+"_day"+day+"_"+mode+"_from"+last);}
    for(const progress of allBookmarks()){
      const parties={};
      for(const frame of progress?.history||[]){
        const s=book.scenes[frame.key];if(s?.yearBond!==who)continue;
        const day=s.yearDay;
        if(day){
          days.add(day);
          const choice=partyChoiceOnFrame(frame,who,day);
          if(choice)parties[day]=choice==="A"?"truth":"dare";
        }
        if(s.year===shore.key&&s.yearPhoto)days.add(s.yearResult);
        if(s.year===pier.key)reached=true;
        if(s.year===ep.key&&s.yearNight){starts.add(frame.key);reached=true;}
        if(s.year===night.key&&s.yearPhoto){
          nights.add(s.yearResult);add(day,parties[day]||soleMode,s.yearResult);reached=true;
        }
      }
    }
    if(!reached)return;
    if(!starts.size){
      for(const day of days.size?days:["A","B"])for(const last of nights.size?nights:["A","B"])add(day,soleMode,last);
    }
    const actions=el("div","","route-stops");
    if([...starts].some(key=>!book.scenes[key].yearParty))
      actions.append(el("p","这份记录缺少客厅的玩法。清晨会保留前夜的选择，跳过这段回忆。","collection-intro"));
    for(const key of [...starts].sort()){
      const root=book.scenes[key],saved=bookmark(key);
      const nightStart=book.scenes[night.key+"_day"+root.yearDay+"_fromA"];
      const decision=nightStart.choices?nightStart:book.scenes[nightStart.next];
      const label=decision.choices[root.yearNight==="A"?0:1].label;
      const previous=[root.yearDay==="A"?"沙排":"沙城",root.yearParty==="A"?"真心话":root.yearParty==="B"?"大冒险":"","前夜："+label].filter(Boolean).join(" · ");
      const caption=saved?.history.length&&saved.phase!=="end"?"继续清晨书签":"补读海岛清晨";
      const open=button(caption+(starts.size>1?" · "+previous:""),()=>readEpisode(key),"year-read");
      open.title=previous;open.dataset.yearDawn=key;actions.append(open);
    }
    parent.append(actions);
  }
  function openDraft(id){
    if(!Object.hasOwn(window.YEAR_CLUES||{},id))return;
    openPanel("year-clue","古军师的草稿");const region=el("section","","year-draft");
    const icon=el("img","","year-gu");icon.src="assets/chibi/gu.webp";icon.alt="古苏信脑内小剧场";
    const form=el("div");region.append(icon,form);body.append(region);
    window.mountYearClue(form,id,done=>{if(done===id&&!drafts.has(id)){drafts.add(id);save();}});
  }
  function historyNote(first){
    const old=readStore("detour-winter.postcards.1",{})?.notes||{};
    const winterKey=first.requires?.replace(/^book_/,"winter_");
    const win=window.WINTER_BOOK.episodes[winterKey];
    if(!win||!Array.isArray(old[winterKey]))return "";
    return win.notes[old[winterKey].at(-1)]||"";
  }
  function go(term,person,relation){
    const ep=entry(person,relation,term);
    if(!ep)return;
    prefs[term]=person;save();
    const launch=()=>readEpisode(ep.key);
    if(!ep.requires||endings().includes(ep.requires)||adopted.has(ep.requires)){launch();return;}
    openPanel("year-backstory","从这段关系开读");
    const who=names[ep.who], copy=ep.relation==="love"?"你与"+who+"已经交往，约会时也在磨合各自的生活。":"你和"+who+"互相当作朋友，有各自的打算，也会帮对方撑场。";
    body.append(el("p",copy,"year-context"),el("p","这份独立前情会记入新学年手册。秋季结局册继续按原来的游玩记录收集。","collection-intro"));
    const actions=el("div","","route-stops");const ok=button("按这个前情开始",()=>{adopted.add(ep.requires);save();launch();});
    ok.dataset.yearConfirm="";actions.append(ok,button("回到选人",()=>show(term,person)));body.append(actions);
  }
  function shelf(term,person,rel){
    const first=entry(person,rel,term),second=last(person,rel,term);
    const row=el("section","","year-route");
    const art=el("img","","year-thumb");const bg=term==="campus"?second.bg:first.bg;
    art.src="正式版/assets/cg/"+bg+".webp";art.alt=term==="campus"?second.place:first.place;
    const info=el("div","","year-route-copy");
    const owned=endings().includes(first.requires), trail=bookmark(first.key);
    const status=rel==="open"?"群像篇":owned?"承接秋季"+relations[rel]+"结局":adopted.has(first.requires)?"独立前情 · "+relations[rel]:"可从"+relations[rel]+"前情开读";
    info.append(el("small",status),el("h3",first.title),el("p",first.place+"　→　"+second.place));
    const launch=button(trail?.history?.length?(trail.phase==="end"?"再走一回":"从书签继续"):"开始这段故事",()=>go(term,person,rel),"year-read");
    const actions=el("div","","route-stops");
    launch.dataset.yearStart=first.key;actions.append(launch);
    if(term==="campus" && rel==="love"){
      const date=dateFor(person);
      if(canDate(date))actions.append(dateButton(date));
    }
    info.append(actions);row.append(art,info);return row;
  }
  function entryNotes(ep,person){return notes[isIsland(ep)?photoStamp(ep.key,bond(person)):ep.key]||[];}
  function ownedPhotos(ep,person){
    return Object.entries(ep.photos||{}).filter(([,art])=>islandPhotos.has(photoStamp(art.bg,bond(person))));
  }
  function recorded(person){
    return Object.values(book.units).filter(ep=>{
      if(ep.photos)return ownedPhotos(ep,person).length>0;
      if(isIsland(ep))return islandPhotos.has(photoStamp(ep.bg,bond(person)));
      return ep.who===(person==="group"?"gu":person)&&(ep.stage==="date"||ep.placeBg?hasArt(ep.bg):entryNotes(ep,person).length);
    });
  }
  function journal(term,person){
    openPanel("year-notes",person==="group"?"七人的纪念册":names[person]+"的纪念册");
    const ids=recorded(person);
    if(!ids.length)body.append(el("p","读完一场约会或相聚，就能在这里留下当时那句题字。","collection-intro"));
    for(const ep of ids)for(const [tag,picture] of ep.photos?ownedPhotos(ep,person):[["",{bg:ep.bg,title:ep.title}]]){
      const card=el("article","","year-log");const art=el("img");art.src="正式版/assets/cg/"+picture.bg+".webp";art.alt=picture.title;
      const caption=isIsland(ep)&&person!=="group"?"与"+names[person]+"同行":relations[ep.relation];
      const words=el("div");words.append(el("small",caption+" · "+dates[ep.stage]),el("h3",picture.title));
      for(const b of entryNotes(ep,person))if(!tag||b===tag)words.append(el("p",ep.notes[b]));
      if(ep.stage==="date"||ep.placeBg){
        const show=button(ep.stage==="date"?"放大约会原画":"放大纪念原画",()=>viewArt(picture.bg,()=>journal(term,person)),"album-link");
        const actions=el("div","","route-stops");
        show.dataset.yearPhoto=picture.bg;actions.append(show);if(ep.stage==="date")actions.append(dateButton(ep));
        words.append(actions);
      }
      card.append(art,words);body.append(card);
    }
    const solved=[...drafts].filter(id=>book.units[id]?.who===(person==="group"?"gu":person));
    if(solved.length){
      const list=el("div","","route-stops");body.append(el("h3","破过的草稿题"));
      for(const id of solved)list.append(button(book.units[id].title,()=>openDraft(id)));
      body.append(list);
    }
    if(term==="island"){appendTideReplay(body,person);appendPartyReplay(body,person);appendDawnReplay(body,person);}
    body.append(button("回新学年手册",()=>show(term,person),"album-link"));
  }
  function show(term="spring",person=prefs[term]){
    if(!Object.hasOwn(terms,term))term="spring";if(!people.includes(person))person="group";
    prefs[term]=person;save();openPanel("year-desk",terms[term]);
    const tabs=el("div","","year-terms");for(const [id,title] of Object.entries(terms)){
      const tab=button(title,()=>show(id,person));tab.setAttribute("aria-pressed",String(id===term));tabs.append(tab);
    }
    const roster=el("div","","year-roster");for(const id of people){
      const label=id==="group"?(newTerm(term)?"七位朋友":"七个人"):names[id];const b=button(label,()=>show(term,id));b.dataset.yearPerson=id;b.setAttribute("aria-pressed",String(id===person));roster.append(b);
    }
    body.append(tabs,roster);
    const grid=el("div","","year-routes");
    const both=person==="group"?["open"]:["love","friend"];
    if(newTerm(term))grid.append(laterShelf(term,person));else for(const rel of both)grid.append(shelf(term,person,rel));
    body.append(grid);
    if(person!=="group"&&!newTerm(term)){
      const past=both.map(rel=>historyNote(entry(person,rel,term))).filter(Boolean);
      if(past.length)body.append(el("p","从寒假带来的题字　"+past.join("　／　"),"year-oldnote"));
    }
    const link=button("翻纪念册 · "+recorded(person).length+" 场",()=>journal(term,person),"album-link");link.dataset.yearJournal="";body.append(link);
  }
  function fromScene(scene){
    if(scene.year){
      const ep=book.units[scene.year],person=ep.who==="gu"?"group":ep.who;
      if(ep.stage==="spring2")go("campus",person,ep.relation);
      else if(ep.stage==="uni"&&ep.relation==="love"&&canDate(dateFor(person)))readEpisode(dateFor(person).key);
      else if(ep.stage==="uni")goLater("holiday","group",true);
      else if(ep.stage==="date")goLater("holiday",person,true);
      else if(ep.stage==="nye")goLater("island",person,true);
      else openJournal(scene);
      return;
    }
    const fall=scene.ending && window.RELEASE.endings[scene.ending];
    const winter=scene.winter && window.WINTER_BOOK.episodes[scene.winter];
    if(fall||winter){
      const who=fall?.who||winter.who,person=["gu","group"].includes(who)?"group":who;
      go("spring",person,person==="group"?"open":fall?(scene.ending.endsWith("_love")?"love":"friend"):winter.kind);
    }
  }
  function openJournal(scene){
    const ep=book.units[scene.year],person=scene.yearBond||ep.who;
    journal(isIsland(ep)?"island":ep.placeBg?"holiday":ep.stage.startsWith("spring")?"spring":"campus",
      ["gu","friend"].includes(person)?"group":person);
  }
  return {show,record,rememberPhoto,solePartyChoice,fromScene,openDraft,openJournal};
};
