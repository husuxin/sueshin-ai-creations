const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const base=path.resolve(__dirname,'../..');
const official=path.join(base,'正式版');
const env={window:{}};vm.createContext(env);
for(const file of ['story.js','extras-part.js','club.js','pocket-data.js','正式版/book.js','正式版/winter-book.js','正式版/year-book.js','正式版/activities.js','正式版/year-clues.js']){
  vm.runInContext(fs.readFileSync(path.join(base,file),'utf8'),env,{filename:file});
}
const {STORY:story,RELEASE:r,WINTER_BOOK:w,YEAR_BOOK:y,EXTRAS:extras,POCKET_CASES:cases,THOUGHT_CUES:cues,RELEASE_ACTIVITIES:activities}=env.window;
const byId=new Set(),speech=new Set(),music=new Set(),images=new Set(),lines=new Set(),mainLines=new Set();
const chinese=s=>(s.match(/\p{Script=Han}/gu)||[]).length;
const islandStages=['island1','island2','beach','tide','party','night','dawn','island3'];
const to=scene=>scene.choices?.map(c=>c.to)||(scene.next?[scene.next,...Object.values(scene.nextByParty||{})]:[]);
const ends=new Set(), sections=new Map();
function visit(id,active=new Set(),bonus=false){
  assert(!active.has(id),'cycle '+id);if(byId.has(id))return;
  const scene=story[id];assert(scene?.lines.length,id);byId.add(id);
  const final=Boolean(r.gallery[scene.bg]||scene.winter||scene.year);
  images.add((final?'正式版/':'')+'assets/cg/'+scene.bg+'.webp');
  const stage=y.units[scene.year]?.stage;
  const section=stage?(islandStages.includes(stage)?'大一暑假海盐岛':['xmas','nye'].includes(stage)?'大学圣诞与跨年':stage==='date'?'大学恋人约会':stage.startsWith('spring')?'春日邀约':'高考后与大学初秋'):scene.winter?'寒假邮局':scene.section||'序章与番外';
  const group=sections.get(section)||new Set();sections.set(section,group);
  scene.lines.forEach(([person,text,face,motion,idHash],i)=>{
    lines.add(text);group.add(text);if(!bonus)mainLines.add(text);
    if(person==='n')return;
    speech.add(idHash?'正式版/audio/'+idHash+'.mp3':'audio/'+id+'-'+i+'.mp3');
    const clothes=typeof scene.wardrobe==='string'?scene.wardrobe:scene.wardrobe?.[person]||scene.wardrobe?.default||'uniform';
    images.add((['special','winter','spring','campus','festive','swim'].includes(clothes)?'正式版/':'')+'assets/portraits/'+person+(clothes==='uniform'?'':'-'+clothes)+'-'+face+'.webp');
  });
  if(!to(scene).length&&!bonus){assert(scene.ending,'unexpected terminal '+id);ends.add(scene.ending);}
  for(const next of to(scene))visit(next,new Set([...active,id]),bonus);
}
visit('start');for(const {key} of extras)visit(key,new Set(),true);
const autumnText=new Set(lines);
const winterText=new Set();
for(const ep of Object.values(w.episodes)){
  assert(!ep.requires||ends.has(ep.requires),ep.key);
  assert.equal(story[ep.key].choices.length,2);
  assert.equal(new Set(Object.values(ep.notes)).size,2);
  visit(ep.key,new Set(),true);
}
assert.equal(Object.keys(w.episodes).length,14);
assert.equal(new Set(Object.values(w.episodes).map(ep=>ep.bg)).size,14);
for(const n of Object.values(w.scenes))for(const line of n.lines)winterText.add(line[1]);

const yearText=new Set(),springText=new Set(),universityText=new Set(),dateText=new Set(),holidayText=new Set(),islandText=new Set();
const tideText=new Set(),tideClips=new Set(),lodgeText=new Set(),lodgeClips=new Set(),cardClips=new Set(),cardText=new Set(),dawnText=new Set(),dawnClips=new Set();
const dates=Object.values(y.units).filter(u=>u.stage==='date');
for(const unit of Object.values(y.units)){
  if(unit.stage==='date'){
    assert.equal(unit.relation,'love');
    assert.equal(unit.requires,'year_'+unit.who+'_love_uni');
    assert.equal(y.units[unit.requires].who,unit.who);
    assert.equal(unit.bg,unit.key);
    const first=story[unit.key];
    assert.equal(first.bg,unit.requires);
    assert.equal(first.choices.length,2);
    for(const [i,choice] of first.choices.entries()){
      const tag='AB'[i];
      let scene=story[choice.to],photographed=false;
      assert.equal(scene.yearBranch,tag);
      const branchNodes=new Set();
      while(scene){
        assert(!branchNodes.has(scene),unit.key);branchNodes.add(scene);
        assert.equal(scene.year,unit.key);
        assert.equal(scene.wardrobe,'campus');
        if(scene.yearPhoto){photographed=true;assert.equal(scene.bg,unit.bg);}
        else {assert(!photographed);assert.equal(scene.bg,unit.requires);}
        if(!scene.next){assert(photographed);assert.equal(scene.yearResult,tag);break;}
        scene=story[scene.next];assert(scene);
      }
    }
  } else if(unit.placeBg){
    assert.equal(unit.placeBg,unit.stage==='night'?'year_group_open_'+(unit.relation==='open'?'party':'night')+'_place':unit.key+'_place');
    if(unit.openingBg)assert.equal(unit.openingBg,'year_group_open_party_place');
    assert.equal(unit.bg,unit.key);assert(y.units[unit.requires]);
  } else assert(!unit.requires||ends.has(unit.requires),unit.key);
  if(['spring1','summer','date'].includes(unit.stage))visit(unit.key,new Set(),true);
}
const laterUnits=Object.values(y.units).filter(u=>u.placeBg);
assert.equal(laterUnits.length,40);
const photos=new Set(Object.values(y.units).flatMap(u=>u.photos?Object.values(u.photos).map(a=>a.bg):[u.bg]));
const beach=y.units.year_group_open_beach;
assert.deepEqual(Object.keys(beach.photos),['A','B']);
assert.equal(beach.photos.A.bg,beach.key);assert.equal(beach.photos.B.bg,beach.key+'_sand');
for(const unit of laterUnits)assert(!photos.has(unit.placeBg));
for(const dawn of laterUnits.filter(u=>u.stage==='dawn')){
  for(const day of 'AB')for(const previous of 'AB'){
    const from=mode=>story[dawn.key+'_day'+day+'_'+mode+'_from'+previous];
    const neutral=from('neutral'),truth=from('truth'),dare=from('dare');
    assert.equal(neutral.yearParty,null);assert.equal(truth.yearParty,'A');assert.equal(dare.yearParty,'B');
    assert.notEqual(truth.lines[2][1],dare.lines[2][1]);
    for(const entry of [truth,dare]){
      assert.deepEqual([...entry.lines.slice(0,2),...entry.lines.slice(3)].map(l=>l[1]),Array.from(neutral.lines,l=>l[1]));
      assert.equal(entry.yearNight,previous);assert.deepEqual(entry.choices,neutral.choices);
    }
    const night=story[dawn.requires+'_day'+day+'_photo'+previous];
    assert.equal(story[night.next],neutral);assert.equal(story[night.nextByParty.A],truth);assert.equal(story[night.nextByParty.B],dare);
  }
}
const islandOpenings=new Set(),islandFinales=new Set(),partyEchoes=new Set(),bonds=['friend','zeng','yi','peng','kang','xin','yan'];
function checkTrip(start,stages,bond){
  visit(start,new Set(),true);
  for(let mask=0;mask<2**stages.length;mask++){
    let id=start,daytime,party;
    for(const [i,stage] of stages.entries()){
      const choice=(mask>>i)&1,tag='AB'[choice],first=story[id],unit=y.units[first.year];
      assert.equal(unit.stage,stage);assert.equal(first.bg,unit.openingBg||unit.placeBg);
      const decision=first.choices?first:story[first.next];assert.equal(decision.choices.length,2);
      if(i)assert(id.endsWith('_from'+(stage==='island3'?daytime:'AB'[(mask>>(i-1))&1])));
      if(stage==='beach')daytime=tag;
      if(['tide','night','dawn'].includes(stage)){
        assert.equal(unit.who,bond==='friend'?'gu':bond);
        assert.equal(unit.relation,bond==='friend'?'open':'love');
        assert.equal(unit.requires,stage==='tide'?beach.key:stage==='night'?'year_group_open_party':first.year.replace(/dawn$/,'night'));
      }
      if(stage==='night'){
        assert.equal(Boolean(unit.openingBg),bond!=='friend');
        if(bond!=='friend'){assert.match(first.place,/客厅/);assert.equal(decision.place,unit.place);}
      }
      if(stage==='dawn'){assert.equal(first.yearParty,party);assert.equal(first.yearNight,'AB'[(mask>>(i-1))&1]);}
      if(stage==='party'){party=tag;assert.equal(first.yearTide,'AB'[(mask>>(i-1))&1]);assert.equal(unit.who,'gu');partyEchoes.add(first.lines[1][1]);}
      if(bond && stage==='island1')islandOpenings.add(first.lines[1][1]);
      let scene=first;
      for(let hops=0;;hops++){
        assert(hops<6);assert.equal(scene.yearOwner,start);
        assert.equal(scene.yearBond,bond);
        if(['tide','party','night','dawn'].includes(stage))assert.equal(scene.yearDay,daytime);
        assert.equal(scene.bg,scene.yearPhoto?(unit.photos?.[tag].bg||unit.bg):scene===first?(unit.openingBg||unit.placeBg):unit.placeBg);
        if(bond)assert.equal(scene.wardrobe,['beach','tide'].includes(stage)?'swim':'off');else {assert.equal(scene.wardrobe.gu,'winter');assert.equal(scene.wardrobe.default,'festive');}
        if(scene.yearPhoto){
          assert.equal(scene.yearResult,tag);id=scene.nextByParty?scene.nextByParty[party]:scene.next;
          if(bond && stage==='island3')islandFinales.add(JSON.stringify(scene.lines));
          break;
        }
        scene=story[scene.choices?scene.choices[choice].to:scene.next];assert(scene);
      }
    }
    assert.equal(id,undefined,start);
  }
}
for(const unit of laterUnits.filter(u=>u.stage==='xmas'))checkTrip(unit.key,['xmas','nye']);
for(const bond of bonds)checkTrip('year_group_open_island1'+(bond==='friend'?'':'_'+bond),islandStages,bond);
assert.equal(islandOpenings.size,7);assert.equal(islandFinales.size,7);
assert.equal(partyEchoes.size,14);
for(const s of Object.values(y.scenes)){
  const stage=y.units[s.year].stage;
  assert.equal(s.wardrobe==='swim',['beach','tide'].includes(stage));
  const collection=islandStages.includes(stage)?islandText:['xmas','nye'].includes(stage)?holidayText:stage==='date'?dateText:stage.startsWith('spring')?springText:universityText;
  for(const line of s.lines){
    yearText.add(line[1]);collection.add(line[1]);
    if(stage==='dawn'){dawnText.add(line[1]);if(line[4])dawnClips.add(line[4]);}
    if(stage==='tide'){tideText.add(line[1]);if(line[4])tideClips.add(line[4]);}
    if(stage==='party'||stage==='night'){lodgeText.add(line[1]);if(line[4])lodgeClips.add(line[4]);}
  }
}
assert.equal(dates.length,6);
assert.equal(new Set(dates.map(u=>u.who)).size,6);
assert.equal(Object.keys(y.units).length,98);
assert.equal(Object.keys(env.window.YEAR_CLUES).length,18);
assert.equal(photos.size,87);
assert.equal(byId.size,Object.keys(story).length);assert.equal(ends.size,13);
assert.equal(Object.keys(activities).length,8);
for(const id of Object.keys(cases)){
  images.add('assets/album/'+id+'.webp');
  for(const kind of ['inner','gift-0','gift-1','gift-2'])speech.add('audio/pocket-'+id+'-'+kind+'.mp3');
  music.add('正式版/assets/music/'+id+'.m4a');
}
for(const c of Object.values(cues))for(const key of ['real','guess'])speech.add('audio/pocket-'+c.who+'-'+key+'.mp3');
for(const who of Object.keys(r.costumes)){
  images.add('assets/chibi/'+who+'.webp');
  for(const look of ['uniform','day','off','special','winter','spring','campus',...(who==='gu'?[]:['festive']),'swim'])for(const face of 'abcdef')
    images.add((['special','winter','spring','campus','festive','swim'].includes(look)?'正式版/':'')+'assets/portraits/'+who+(look==='uniform'?'':'-'+look)+'-'+face+'.webp');
}
music.add('assets/music/放学以后.m4a');
assert.deepEqual([...new Set(y.partyCards.map(c=>c.who))].sort(),['gu','kang','peng','xin','yan','yi','zeng']);
assert.equal(y.partyCards.length,7);
for(const card of y.partyCards){
  for(const mode of ['truth','dare']){
    const play=card[mode];
    assert.match(play.face,/^[a-f]$/);
    for(const field of ['prompt','action','line']){assert(play[field].trim());cardText.add(play[field]);lines.add(play[field]);}
    const expected=require('node:crypto').createHash('sha256').update([card.who,play.face,play.line].join('\t')).digest('hex').slice(0,18);
    assert.equal(play.voice,expected);cardClips.add(play.voice);speech.add('正式版/audio/'+play.voice+'.mp3');
  }
}
assert.equal(cardClips.size,14);
const need=[...speech,...images,...music];
const missing=need.filter(f=>!fs.existsSync(path.join(base,f))||fs.statSync(path.join(base,f)).size===0);
const counts=set=>[...set].reduce((s,t)=>s+chinese(t),0);
const memo=new Map();
function lengths(id){
  if(memo.has(id))return memo.get(id);
  const scene=story[id],here=scene.lines.reduce((s,l)=>s+chinese(l[1]),0);
  const rest=to(scene).flatMap(k=>lengths(k));
  const result=rest.length?Object.values(rest.reduce((o,x)=>{
    const prev=o[x.id];o[x.id]={id:x.id,min:Math.min(prev?.min??Infinity,x.min+here),max:Math.max(prev?.max??0,x.max+here)};return o;
  },{})):[{id:scene.ending,min:here,max:here}];
  memo.set(id,result);return result;
}
const report={newTextHan:counts(new Set(Object.values(r.scenes).flatMap(n=>n.lines.map(l=>l[1])))),mainHan:counts(mainLines),autumnHan:counts(autumnText),winterHan:counts(winterText),springHan:counts(springText),universityHan:counts(universityText),newYearHan:counts(yearText),yearScenes:Object.keys(y.units).length,yearChoices:Object.keys(y.units).length*2,allHan:counts(lines),winterEpisodes:Object.keys(w.episodes).length,winterNotes:Object.keys(w.episodes).length*2,uniqueVoiceClips:speech.size,chapterCards:r.chapters.length,routeEndings:[...ends],firstRunHan:lengths('start'),activities:Object.keys(activities).length,letterCases:Object.keys(cases).length,artUsedAndGallery:images.size,compositionsNew:Object.keys(r.gallery).length,backgroundsAndEventImagesTotal:new Set(Object.values(story).map(n=>n.bg)).size,bySection:Object.fromEntries([...sections].map(([k,v])=>[k,counts(v)])),missing};
report.dateScenes=dates.length;report.dateHan=counts(dateText);
report.holidayScenes=14;report.islandScenes=26;report.islandSharedScenes=5;report.islandTideScenes=7;report.islandNightScenes=7;report.islandDawnScenes=7;report.dawnHan=counts(dawnText);report.dawnVoices=dawnClips.size;report.holidayHan=counts(holidayText);report.islandHan=counts(islandText);
report.islandContexts=bonds.length;report.holidayPaths=28;report.islandPaths=bonds.length*(2**islandStages.length);
report.tideHan=counts(tideText);report.tideVoices=tideClips.size;
report.lodgeScenes=8;report.lodgeHan=counts(lodgeText);report.nightVoices=lodgeClips.size;report.partyCardVoices=cardClips.size;report.partyCardHan=counts(cardText);
report.collectibleBackgrounds=new Set([...Object.keys(r.gallery),...Object.values(w.episodes).map(u=>u.bg),...photos,...Object.values(story).filter(s=>!s.group&&!s.winter&&!s.year).map(s=>s.bg)]).size;
console.log(JSON.stringify(report,null,2));
if(missing.length)process.exitCode=1;
