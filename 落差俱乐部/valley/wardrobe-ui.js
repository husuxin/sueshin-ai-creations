(() => {
  'use strict';

  const sections = {outfit:'人物穿搭', ski:'双板涂装', bike:'车架涂装', skate:'板底涂装',snowboard:'单板涂装'};
  const byId = id => document.getElementById(id);

  function swatch(element, item) {
    element.dataset.finish = item.id;
    for (let i=0; i<3; i++) element.style.setProperty('--s'+i,item.colors[i] || item.colors[item.colors.length-1]);
  }

  function create(closet, callbacks) {
    const catalog = globalThis.ValleyWardrobe.catalog;
    const dialog = byId('wardrobe-drawer'), stage = byId('fitting-stage');
    const categoryButtons = dialog.querySelectorAll('[data-fitting-tab]');
    const items = dialog.querySelector('.fitting-list'), apply = byId('fitting-apply');
    const accessory = byId('fitting-accessory'), accessoryLabel = accessory.parentElement;
    const progress = byId('fitting-progress'), milestone = dialog.querySelector('.fitting-milestone');
    const toast = byId('wardrobe-unlock'), unlockQueue = [];
    let opener, category = 'outfit', selection, accessoryDraft, capture, showingUnlock = false;

    function viewSelection() {
      const appearance = closet.preview(category,selection);
      if (category === 'outfit' && selection === 'club') appearance.accessory = accessoryDraft;
      callbacks.preview(appearance,category);
    }

    function refresh() {
      const item = catalog[category].find(option => option.id === selection);
      const status = closet.status(category,selection), active = closet.equipped;
      let unlockedCount = 0;
      for (const button of items.children) {
        const id = button.dataset.item, usable = closet.status(category,id).unlocked;
        if (usable) unlockedCount++;
        const worn = active[category] === id;
        button.dataset.state = worn ? 'worn' : usable ? 'available' : 'locked';
        button.setAttribute('aria-pressed',String(selection === id));
        button.lastElementChild.textContent = worn ? '已装备' : usable ? '' : '待解锁';
      }
      byId('fitting-count').textContent = unlockedCount+' / '+catalog[category].length+' 已解锁';
      byId('fitting-name').textContent = item.name;
      byId('fitting-fabric').textContent = item.detail;
      const changedAccessory = category === 'outfit' && selection === 'club' && accessoryDraft !== active.accessory;
      const equipped = active[category] === selection && !changedAccessory;
      byId('fitting-state').textContent = equipped ? '当前装备' : status.unlocked ? '预览中' : '锁定预览';
      accessoryLabel.hidden = category !== 'outfit' || selection !== 'club';
      accessory.checked = accessoryDraft;
      milestone.hidden = status.unlocked;
      if (!status.unlocked) {
        byId('fitting-condition').textContent = status.condition;
        byId('fitting-progress-text').textContent = status.label;
        progress.value = status.progress;
      }
      apply.disabled = !status.unlocked || equipped;
      apply.textContent = !status.unlocked ? '达成里程碑后可装备' : equipped ? '已装备' : changedAccessory && active[category] === selection ? '保存配饰' : '装备此款';
    }

    const shots=stage.querySelectorAll('[data-frame]');
    function setShot(key){
      callbacks.frame(key);
      for(const button of shots)button.setAttribute('aria-pressed',String(button.dataset.frame===key));
    }
    for(const button of shots)button.onclick=()=>setShot(button.dataset.frame);
    function selectCategory(next) {
      setShot('');
      stage.querySelector('.fitting-frames').hidden=next!=='outfit';
      category = next;
      selection = closet.equipped[category];
      accessoryDraft = closet.equipped.accessory;
      for (const button of categoryButtons) button.setAttribute('aria-pressed',String(button.dataset.fittingTab === category));
      byId('fitting-category').textContent = sections[category];
      items.replaceChildren();
      for (const item of catalog[category]) {
        const button = document.createElement('button'), sample = document.createElement('i');
        const name = document.createElement('strong'), state = document.createElement('small');
        button.type = 'button'; button.className = 'fitting-item'; button.dataset.item = item.id;
        sample.className = 'fitting-swatch'; sample.setAttribute('aria-hidden','true'); swatch(sample,item);
        name.textContent = item.name;
        button.append(sample,name,state);
        items.append(button);
      }
      refresh();
      // Keep a previously equipped swatch in view in the mobile horizontal shelf.
      const chosen = items.querySelector('[aria-pressed="true"]');
      if (items.scrollWidth > items.clientWidth && chosen) items.scrollLeft = chosen.offsetLeft - items.firstElementChild.offsetLeft;
      viewSelection();
    }

    function show(trigger) {
      if (dialog.open) return;
      const source = trigger || document.activeElement;
      if (callbacks.open(source) === false) return;
      opener = source;
      document.body.classList.add('fitting-open');
      dialog.showModal();
      selectCategory('outfit');
      dialog.querySelector('[data-fitting-tab="outfit"]').focus({preventScroll:true});
    }

    function hide() {
      if (!dialog.open) return;
      if (capture && stage.hasPointerCapture(capture.id)) stage.releasePointerCapture(capture.id);
      capture = null; stage.classList.remove('is-dragging');
      dialog.close();
      document.body.classList.remove('fitting-open');
      callbacks.close();
      if (opener?.isConnected && opener.getClientRects().length) opener.focus({preventScroll:true});
      opener = null;
    }

    for (const button of document.querySelectorAll('[data-open-wardrobe]')) button.addEventListener('click',()=>show(button));
    for (const button of categoryButtons) button.addEventListener('click',()=>selectCategory(button.dataset.fittingTab));
    items.addEventListener('click',event => {
      const button = event.target.closest('[data-item]');
      if (!button || button.dataset.item === selection) return;
      selection = button.dataset.item; accessoryDraft = closet.equipped.accessory;
      refresh(); viewSelection();
    });
    apply.addEventListener('click',() => {
      if (apply.disabled || !closet.status(category,selection).unlocked) return;
      closet.equip(category,selection);
      if (category === 'outfit' && selection === 'club') closet.setAccessory(accessoryDraft);
      callbacks.applied?.(closet.equipped);
      refresh(); viewSelection();
      items.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
    });
    accessory.addEventListener('change',() => {
      accessoryDraft = accessory.checked;
      refresh(); viewSelection();
    });
    byId('fitting-close').addEventListener('click',hide);
    dialog.addEventListener('cancel',event => { event.preventDefault(); hide(); });

    stage.addEventListener('pointerdown',event => {
      if (capture || event.target.closest('button') || (event.pointerType === 'mouse' && event.button !== 0)) return;
      event.preventDefault();
      capture = {id:event.pointerId,x:event.clientX,y:event.clientY};
      stage.focus({preventScroll:true}); stage.setPointerCapture(event.pointerId);
      stage.classList.add('is-dragging');
    });
    stage.addEventListener('pointermove',event => {
      if (!capture || event.pointerId !== capture.id) return;
      callbacks.rotate(event.clientX-capture.x,event.clientY-capture.y);
      capture.x = event.clientX; capture.y = event.clientY;
    });
    function release(event) {
      if (!capture || capture.id !== event.pointerId) return;
      capture = null; stage.classList.remove('is-dragging');
      if (stage.hasPointerCapture(event.pointerId)) stage.releasePointerCapture(event.pointerId);
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture']) stage.addEventListener(type,release);
    const direction = {ArrowLeft:[-38,0],ArrowRight:[38,0],ArrowUp:[0,-22],ArrowDown:[0,22]};
    stage.addEventListener('keydown',event => {
      if (!Object.hasOwn(direction,event.code)) return;
      event.preventDefault(); callbacks.rotate(...direction[event.code]);
    });
    for (const button of stage.querySelectorAll('[data-orbit]')) {
      button.addEventListener('click',()=>callbacks.rotate(Number(button.dataset.orbit)*58,0));
    }

    function showNextUnlock() {
      if (showingUnlock || !unlockQueue.length) return;
      showingUnlock = true;
      const {item,type} = unlockQueue.shift();
      swatch(toast.firstElementChild,item);
      toast.querySelector('small').textContent = type === 'outfit' ? '新穿搭解锁' : '新涂装解锁 · '+sections[type];
      toast.querySelector('strong').textContent = item.name;
      toast.hidden = false;
      requestAnimationFrame(()=>toast.classList.add('visible'));
      setTimeout(()=>{
        toast.classList.remove('visible');
        setTimeout(()=>{
          toast.hidden = true; showingUnlock = false; showNextUnlock();
        },260);
      },3400);
    }
    function notify(item,type) {
      unlockQueue.push({item,type}); showNextUnlock();
      if (dialog.open) refresh();
    }

    return {show,hide,notify,get isOpen(){return dialog.open;}};
  }

  globalThis.ValleyWardrobeUI = {create};
})();
