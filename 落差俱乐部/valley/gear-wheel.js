(() => {
  'use strict';
  const names={ski:'双板滑雪',bike:'山地车',skate:'滑板',snowboard:'单板滑雪',horse:'骑马',surf:'冲浪',climb:'攀岩',wingsuit:'高山翼装'};
  const gearButton=document.getElementById('gear-control');
  function create(onChange){
    const wheel=document.getElementById('equipment-wheel'),choices=[...wheel.querySelectorAll('[data-gear]')];
    let selected='ski',pinned=false,timer=0;
    function hide(){
      clearTimeout(timer);timer=0;pinned=false;wheel.hidden=true;
      gearButton.setAttribute('aria-expanded','false');
      if(wheel.contains(document.activeElement))document.getElementById('slope').focus({preventScroll:true});
    }
    function sync(gear){
      selected=gear;gearButton.querySelector('span').textContent=names[gear];
      for(const button of choices)button.setAttribute('aria-pressed',String(button.dataset.gear===gear));
    }
    function show(hold){
      clearTimeout(timer);wheel.hidden=false;pinned=hold;gearButton.setAttribute('aria-expanded','true');
      if(!hold)timer=setTimeout(hide,750);
    }
    function select(gear){
      if(!Object.hasOwn(names,gear))return;
      if(onChange(gear)===false){hide();return}sync(gear);show(false);
    }
    function toggle(){if(pinned)hide();else{show(true);choices.find(button=>button.dataset.gear===selected)?.focus({preventScroll:true})}}
    for(const button of choices)button.onclick=()=>select(button.dataset.gear);
    gearButton.onclick=toggle;
    document.getElementById('wheel-close').onclick=hide;
    return {hide,sync,toggle,select,get visible(){return !wheel.hidden}};
  }
  globalThis.ValleyGearWheel={create};
})();
