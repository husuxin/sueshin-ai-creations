(() => {
  'use strict';

  const tapeNames = {
    claude: '铅笔擦过便笺', gpt: '皮鞋追花生', gemini: '桥的左右两岸',
    deepseek: '摇摇鲸的气泡', kimi: '第七排的空座', muse: '门外两声叩响',
    grok: '退休的橡皮鸡', qwen: '面落进滚水', glm: '报时室的舞步', hy: '渡口盖邮戳',
  };
  const slotTime = new Intl.DateTimeFormat('zh-CN', {
    month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  });
  let api, dialog, title, label, body, closeButton;
  let returnFocus = null;
  let currentView = null;
  let cancelAction = null;
  let viewNumber = 0;
  let dismissedFromBackdrop = false;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function button(text, cls, action) {
    const node = el('button', cls, text);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function illustration(src, cls = '') {
    const img = el('img', cls);
    img.src = src;
    img.alt = '';
    return img;
  }

  function portrait(id) {
    return illustration('assets/portraits/' + id + '.webp');
  }

  function rememberFocus() {
    const target = document.activeElement;
    return target && target !== document.body && !dialog.contains(target) ? target : null;
  }

  function show(overline, name, redraw) {
    api.stopTape();
    viewNumber++;
    currentView = redraw;
    cancelAction = null;
    label.textContent = overline;
    title.textContent = name;
    body.replaceChildren();
    if (!dialog.open) {
      returnFocus = rememberFocus();
      dialog.showModal();
    }
    dialog.classList.remove('art-panel');
    dialog.scrollTop = 0;
    title.focus({preventScroll: true});
  }

  function close() {
    if (!dialog || !dialog.open) return;
    api.stopTape();
    viewNumber++;
    cancelAction = null;
    currentView = null;
    dialog.close();
    const target = returnFocus;
    returnFocus = null;
    if (target && target.isConnected && target.getClientRects().length) {
      target.focus({preventScroll: true});
    }
  }

  function dismiss() {
    if (cancelAction) cancelAction();
    else close();
  }

  function openRoute(id) {
    close();
    api.enterRoute(id);
  }

  function profile(id) {
    const route = api.routes[id];
    if (!route) return;
    show('FM ' + route.dial + ' MHz', route.name + ' · ' + route.role, () => profile(id));
    const layout = el('div', 'profile');
    const info = el('div');
    info.append(el('div', 'profile-dial', route.place), el('h3', '', route.title),
      el('p', 'quote', '“' + route.quote + '”'), el('p', 'profile-meta', '随身物件　' + route.motif));
    const actions = el('div', 'panel-actions');
    actions.append(button('接入频道', 'btn primary', () => openRoute(id)),
      button('其他频道', 'btn ghost', pick));
    info.append(actions);
    layout.append(portrait(id), info);
    body.append(layout);
  }

  function pick() {
    show('TUNING', '选择人物频道', pick);
    const grid = el('div', 'choices-list');
    for (const id of api.order) {
      const route = api.routes[id];
      const pickButton = button('', 'choose-route', () => openRoute(id));
      const meta = el('span');
      meta.append(el('strong', '', route.name), el('small', '', 'FM ' + route.dial + ' · ' + route.role));
      pickButton.append(portrait(id), meta);
      grid.append(pickButton);
    }
    body.append(grid);
  }

  function recordedEndings(route) {
    return Object.values(route.nodes).filter(node => node.ending);
  }

  function archive() {
    const unlocked = new Set(api.getMemories());
    const total = api.order.reduce((n, id) => n + recordedEndings(api.routes[id]).length, 0);
    show('TAPE LIBRARY', '回忆磁带', archive);
    body.append(el('p', 'archive-count', '已收录 ' + unlocked.size + ' / ' + total));
    if (!unlocked.size) {
      body.append(el('p', 'panel-note', '听完一段个人故事，它的结局和声音明信片就会收进这里。'));
    }
    for (const id of api.order) {
      const route = api.routes[id];
      const row = el('div', 'memory-row');
      row.append(portrait(id), el('h3', '', route.name));
      const buttons = el('div');
      recordedEndings(route).forEach((node, index) => {
        const memory = node.ending;
        const owned = unlocked.has(id + ':' + memory.id);
        const replay = button(owned ? memory.title : '未收录 ' + (index + 1), 'minor',
          () => renderEnding(id, memory.id, true));
        replay.disabled = !owned;
        replay.setAttribute('aria-label', route.name + ' · ' + replay.textContent);
        buttons.append(replay);
      });
      row.append(buttons);
      body.append(row);
    }
  }

  function addTape(routeId) {
    const name = tapeNames[routeId];
    let playing = false;
    const tape = button('', 'tape-player', async () => {
      if (playing) {
        api.stopTape();
        return;
      }
      const token = viewNumber;
      playing = true;
      renderLabel();
      try {
        await api.playTape(routeId);
      } catch {
        if (viewNumber === token) api.notify('磁带暂时无法播放，请再试一次');
      } finally {
        playing = false;
        if (viewNumber === token) renderLabel();
      }
    });
    function renderLabel() {
      tape.textContent = (playing ? '停止播放' : '试听明信片') + ' · ' + name;
      tape.setAttribute('aria-pressed', String(playing));
    }
    renderLabel();
    body.append(tape);
  }

  function renderEnding(routeId, endingId, replay) {
    const route = api.routes[routeId];
    if (!route) return;
    const branch = recordedEndings(route).find(node => node.ending.id === endingId);
    if (!branch) return;
    if (replay && !api.getMemories().includes(routeId + ':' + endingId)) return;
    show('FM ' + route.dial + ' · ' + route.name, replay ? '磁带回放' : '结局已收录',
      () => renderEnding(routeId, endingId, replay));
    const artPath = 'assets/events/' + routeId + '.webp';
    const preview = button('', 'event-preview', () => {
      show('EVENT CG', route.name + ' · ' + route.title, null);
      dialog.classList.add('art-panel');
      const art = illustration(artPath, 'full-art');
      art.alt = route.title + '的约会插画';
      const backToEnding = () => renderEnding(routeId, endingId, replay);
      cancelAction = backToEnding;
      body.append(art, button('返回磁带', 'btn ghost', backToEnding));
    });
    preview.setAttribute('aria-label','放大欣赏' + route.name + '的约会插画');
    preview.append(illustration(artPath, 'ending-image'), el('span', '', '欣赏原画 ↗'));
    body.append(preview, el('h3', 'ending-title', branch.ending.title),
      el('p', 'ending-text', branch.ending.note));
    addTape(routeId);
    if (replay) {
      const details = el('details', 'log-entry');
      details.append(el('summary', '', '重读结局片段'));
      for (const [speaker, text] of branch.lines) {
        details.append(logEntry(speaker, text));
      }
      body.append(details);
    }
    const actions = el('div', 'panel-actions');
    if (replay) {
      actions.append(button('返回回忆磁带', 'btn primary', archive));
    } else {
      actions.append(button('选择其他频道', 'btn primary', pick),
        button('返回标题', 'btn ghost', () => { close(); api.home(); }));
    }
    body.append(actions);
  }

  function ending(id, endingId) {
    renderEnding(id, endingId, false);
  }

  function describeRun(run) {
    if (!run || !run.frames || !run.frames.length) return '空档位';
    const frame = run.frames[run.frames.length - 1];
    const route = api.routes[frame.route];
    const parts = [route ? route.name + ' · ' + route.title : '序章 · 汐港电台'];
    const status = {choice: '分歧选择', tune: '选择频道', ending: '结局'};
    parts.push(status[frame.phase] || '已读 ' + run.frames.filter(f => f.phase === 'line').length + ' 段');
    if (Number.isFinite(run.updated) && run.updated > 0) parts.push(slotTime.format(run.updated));
    return parts.join('　');
  }

  function confirm(titleText, message, acceptLabel, accept) {
    const prior = dialog.open ? currentView : null;
    show('CONFIRM', titleText, null);
    body.append(el('p', 'panel-note', message));
    const cancel = () => { if (prior) prior(); else close(); };
    cancelAction = cancel;
    const actions = el('div', 'panel-actions');
    actions.append(button(acceptLabel, 'btn primary', () => { close(); accept(); }),
      button('取消', 'btn ghost', cancel));
    body.append(actions);
  }

  function slots() {
    const canSave = api.isReading() && Boolean(api.getRun());
    show('SAVE / LOAD', canSave ? '存读档' : '读取存档', slots);
    const auto = api.getAuto();
    const saved = api.getSlots();
    function addSlot(name, run, index) {
      const row = el('div', 'slot');
      const text = el('div');
      text.append(el('h3', '', name), el('p', '', describeRun(run)));
      const controls = el('div');
      const load = button('读取', 'minor', () => { if (run) { close(); api.load(run); } });
      load.disabled = !run;
      load.setAttribute('aria-label', '读取' + name);
      if (canSave && index !== null) {
        const save = () => {
          api.storeSlot(index);
          slots();
        };
        const write = button('存入', 'minor', () => {
          if (run) confirm('覆盖' + name + '？', '将用此刻的故事进度替换该档位。', '确认覆盖', save);
          else save();
        });
        write.setAttribute('aria-label', '存入' + name);
        controls.append(write);
      }
      controls.append(load);
      row.append(text, controls);
      body.append(row);
    }
    addSlot('自动存档', auto, null);
    for (let i = 0; i < 3; i++) addSlot('档位 ' + (i + 1), saved[i], i);
    if (auto) {
      const actions = el('div', 'panel-actions');
      actions.append(button('从序章重新开始', 'btn ghost', () => {
        confirm('从序章重新开始？', '新的故事将写入自动存档，手动存档和已收录的回忆磁带仍可读取。', '从序章开始', () => api.restart());
      }));
      body.append(actions);
    }
    if (!canSave && !auto && !saved.some(Boolean)) {
      body.append(el('p', 'panel-note', '开始故事后会自动保存进度，也可以在阅读时手动存档。'));
    }
  }

  function settings() {
    show('PLAYBACK', '播放设置', settings);
    const prefs = api.getPrefs();
    function setting(name, content) {
      const row = el('div', 'setting');
      row.append(el('strong', '', name), content);
      body.append(row);
    }
    const music = button('', 'minor', () => {
      api.setPrefs({music: !api.getPrefs().music});
      showMusic();
    });
    function showMusic() {
      const on = api.getPrefs().music;
      music.textContent = on ? '已开启' : '已关闭';
      music.classList.toggle('selected', on);
      music.setAttribute('aria-pressed', String(on));
      music.setAttribute('aria-label', '背景音乐，' + music.textContent);
    }
    showMusic();
    setting('背景音乐', music);
    const volumeBox = el('div');
    const volume = el('input');
    volume.type = 'range';
    volume.min = '0'; volume.max = '100'; volume.step = '1';
    volume.value = String(Math.round(prefs.volume * 100));
    volume.setAttribute('aria-label', '音量');
    const output = el('output', 'mono', volume.value + '%');
    volume.addEventListener('input', () => {
      output.textContent = volume.value + '%';
      volume.setAttribute('aria-valuetext', output.textContent);
      api.setPrefs({volume: Number(volume.value) / 100});
    });
    volume.setAttribute('aria-valuetext', output.textContent);
    volumeBox.append(volume, output);
    setting('音量', volumeBox);
    const speeds = el('div');
    speeds.setAttribute('role', 'group');
    speeds.setAttribute('aria-label', '文字速度');
    const choices = [['slow','慢速'],['normal','标准'],['instant','即显']];
    function showSpeed() {
      [...speeds.children].forEach((node, i) => {
        const selected = choices[i][0] === api.getPrefs().speed;
        node.classList.toggle('selected', selected);
        node.setAttribute('aria-pressed', String(selected));
      });
    }
    for (const [speed, name] of choices) {
      speeds.append(button(name, 'minor', () => { api.setPrefs({speed}); showSpeed(); }));
    }
    showSpeed();
    setting('文字速度', speeds);
  }

  function logEntry(speaker, text) {
    const line = el('div', 'log-entry');
    line.append(el('b', '', speaker || '旁白'), el('p', '', text));
    return line;
  }

  function log() {
    show('TRANSCRIPT', '对白回看', log);
    const lines = api.logLines();
    if (!lines.length) {
      body.append(el('p', 'panel-note', '读过的对白会出现在这里。'));
      return;
    }
    for (const entry of lines) body.append(logEntry(entry.speaker, entry.text));
    dialog.scrollTop = dialog.scrollHeight;
  }

  function init(game) {
    api = game;
    if (dialog) return;
    dialog = document.getElementById('panel');
    title = document.getElementById('panel-title');
    title.tabIndex = -1;
    label = document.getElementById('panel-label');
    body = document.getElementById('panel-body');
    closeButton = document.getElementById('panel-close');
    closeButton.addEventListener('click', dismiss);
    dialog.addEventListener('cancel', event => { event.preventDefault(); dismiss(); });
    function onBackdrop(e) {
      if (e.target !== dialog) return false;
      const rect = dialog.getBoundingClientRect();
      return e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom;
    }
    dialog.addEventListener('pointerdown', e => { dismissedFromBackdrop = onBackdrop(e); });
    dialog.addEventListener('click', e => {
      if (dismissedFromBackdrop && onBackdrop(e)) dismiss();
      dismissedFromBackdrop = false;
    });
  }

  window.NightPanels = {init, profile, pick, archive, ending, slots, settings, log, confirm, close};
})();
