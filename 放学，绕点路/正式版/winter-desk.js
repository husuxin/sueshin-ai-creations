/* Cold-weather post office, shared by the title screen, endings and reading menu. */
window.createWinterDesk = function ({book,names,openPanel,body,element,button,openEpisode,openChoice,readProgress,readStore,writeStore,collectedEndings}) {
  const storeKey="detour-winter.postcards.1";
  const data=readStore(storeKey,{}) || {};
  const savedNotes = new Map();
  for(const [id,ep] of Object.entries(book.episodes)){
    const found=data.notes?.[id];
    if(Array.isArray(found)) savedNotes.set(id,new Set(found.filter(branch=>Object.hasOwn(ep.notes,branch))));
  }
  const designs=["bridge","skate","projector"];
  const prints=new Set(Array.isArray(data.prints)?data.prints.filter(id=>designs.includes(id)):[]);
  const save=()=>writeStore(storeKey,{notes:Object.fromEntries([...savedNotes].map(([id,set])=>[id,[...set]])),prints:[...prints]});
  const available=ep=>!ep.requires || collectedEndings().includes(ep.requires);
  const type={open:"入口短篇",reunion:"群像来信",love:"恋爱来信",friend:"余韵来信"};
  const artist={gu:"古苏信",zeng:"曾欣",yi:"易黛",peng:"彭慧珺",kang:"康慧晗",xin:"徐昕",yan:"徐焱"};
  function stamp(ep,branch){
    if(!ep || !available(ep) || !Object.hasOwn(ep.notes,branch))return;
    if(!savedNotes.has(ep.key))savedNotes.set(ep.key,new Set());
    const notes=savedNotes.get(ep.key);
    if(!notes.has(branch)){notes.add(branch);save();}
  }
  function begin(id){
    const ep=book.episodes[id];if(!ep||!available(ep))return;
    // The reader keeps a separate bookmark for each envelope.
    openEpisode(id);
  }
  function printDesk(){
    openPanel("winter-print","邮局套印台");
    const wrap=element("div");body.append(wrap);
    window.mountWinterPrint(wrap,[...prints],id=>{
      if(designs.includes(id)&&!prints.has(id)){prints.add(id);save();}
    });
    body.append(button("回寒假邮局",show,"album-link"));
  }
  function reward(){
    if(prints.size!==3)return;
    openPanel("winter-reward","三站同邮 · 纪念封");
    const display=element("div");
    window.mountWinterPrintReward(display,[...prints]);
    body.append(display,button("翻回信架",show,"album-link"));
  }
  function photo(id){
    const ep=book.episodes[id], notes=savedNotes.get(id);
    if(!ep||!notes?.size)return;
    openPanel("winter-photo",ep.title+" · 明信片");
    const face=element("img","","winter-photo-art");face.src="正式版/assets/cg/"+ep.bg+".webp";face.alt=ep.place;
    const reverse=element("div","","winter-reverse");reverse.hidden=true;
    const portrait=element("img");portrait.src="assets/chibi/"+ep.who+".webp";portrait.alt=names[ep.who];
    reverse.append(portrait,element("small",ep.place+" · 照片背面"));
    for(const branch of ["A","B"]){
      if(notes.has(branch))reverse.append(element("p",ep.notes[branch],"winter-note"));
    }
    if(notes.size===1)reverse.append(element("small","再走一次，另一种选择也有一行题字。"));
    const flip=button("翻到背面",()=>{
      reverse.hidden=!reverse.hidden;face.hidden=!reverse.hidden;flip.textContent=reverse.hidden?"翻到背面":"看看正面";
      flip.setAttribute("aria-pressed",String(!reverse.hidden));
    },"panel-button");
    flip.dataset.winterFlip="";flip.setAttribute("aria-pressed","false");
    const actions=element("div","","route-stops");actions.append(flip,button("重回这次选择",()=>openChoice(id)),button("回寒假邮局",show));
    body.append(face,reverse,actions);
  }
  function envelope(ep){
    const section=element("section","","winter-envelope");const who=ep.who==="gu"?"七个人":artist[ep.who];
    const label=ep.requires?window.RELEASE.endings[ep.requires]?.title:"";
    const notes=savedNotes.get(ep.key),ok=available(ep),progress=readProgress(ep.key);
    section.append(element("small",who+" · "+type[ep.kind]),element("h3",ep.title));
    const detail=ok?ep.place:"读完秋季《"+label+"》后收信";
    section.append(element("p",detail));
    const bar=element("div","","route-stops");
    const text=ok?(progress?.phase==="end"?"重读来信":progress?.history?.length?"继续阅读":"拆开来信"):"待投递";
    const read=button(text,()=>begin(ep.key));read.dataset.winterEpisode=ep.key;read.disabled=!ok;bar.append(read);
    if(notes?.size){const album=button("明信片 "+notes.size+"/2",()=>photo(ep.key));album.dataset.winterPhoto=ep.key;bar.append(album);}
    section.append(bar);return section;
  }
  function show(){
    openPanel("winter","寒假邮局");
    const count=[...savedNotes.values()].reduce((n,notes)=>n+notes.size,0);
    body.append(element("p","收了 "+savedNotes.size+" / 14 张明信片，翻出 "+count+" / 28 条背面题字。","collection-intro"));
    const toolbar=element("div","","route-stops");
    const ink=button("套印台 · "+prints.size+"/3",printDesk);ink.dataset.winterPrint="";toolbar.append(ink);
    if(prints.size===3){const prize=button("三站同邮 · 纪念封",reward);prize.dataset.winterReward="";toolbar.append(prize);}
    body.append(toolbar);
    const grid=element("div","","winter-envelopes");
    const order=["winter_group_open",...["zeng","yi","peng","kang","xin","yan"].flatMap(w=>["love","friend"].map(k=>"winter_"+w+"_"+k)),"winter_group_reunion"];
    for(const id of order)grid.append(envelope(book.episodes[id]));
    body.append(grid);
  }
  return {show,begin,photo,stamp};
};
