(() => {
  'use strict';

  const winders = { rose: '玫瑰', moon: '月亮', star: '星星' };
  const parts = ['rose', 'moon', 'star'];
  const stations = { rose: '玫瑰茶室', moon: '月影琴房', star: '星星育婴室' };
  const windingOrder = ['moon', 'rose', 'star'];
  const archiveKey = 'goodnight-melody.watch.v1';
  const places = {
    portrait: ['长廊入口', '兔子画像'], clock: ['长廊尽头', '挂钟'],
    cup: ['玫瑰茶室', '茶具车'], ledger: ['玫瑰茶室', '座位簿'],
    score: ['月影琴房', '谱架'], piano: ['月影琴房', '玩具钢琴'],
    crib: ['星星育婴室', '摇篮'], mirror: ['星星育婴室', '镜子']
  };
  // The same physical objects hold different memories after each chime.
  const investigations = [
    [
      ['ledger','查一查座位簿上少了谁。','第七把椅子','餐桌只有六个名字。第七张椅子底下写着“小兔等哥哥回来”。'],
      ['portrait','看看长廊入口的画像。','被盖住的耳朵','相框边露出半只白耳朵。新画的粉兜帽下面，还有一只更小的兔子。'],
      ['cup','翻看茶具车上最小的杯子。','温热的空杯','杯底贴着一行稚拙的字。“如果我睡着了，记得替我喝掉。”里面的茶还温着。'],
      ['crib','到育婴室听一听摇篮。','摇篮的第七拍','前六下是木板摩擦。第七下出自摇篮底下。你跟着轻敲一下，它便安静了。'],
      ['piano','去琴房按下玩具钢琴的琴键。','一架不会唱的琴','唯独最小的琴键没有声音。拔开里面的纸条，上面画着一把罩着粉布的座钟。'],
      ['clock','到长廊尽头核对挂钟。','缺口','钟盘上第五分钟的位置刻着一道缺口。缺口里藏着一根断掉的琴弦。']
    ],[
      ['score','在琴房的谱架找缺掉的那一页。','休止符','铅笔写着“最后一个音让给屋外的人”。纸边有一排像缝线的针孔。'],
      ['mirror','举起育婴室镜子后的谱纸。','反着读的信','只有从镜面看，针孔才组成一句话。“她听得到走动，听不见站着的人。”'],
      ['piano','把手放在玩具钢琴的白键上。','迟到的回音','你刚把手拿开，琴槌才落下。房门外有人把同一个音哼低了半拍。'],
      ['cup','检查茶具车上颤动的杯盖。','第三只杯子','几只杯子都随着琴声轻抖。第三只纹丝不动，里面垫着一片写了晚安的毡。'],
      ['portrait','看看相框背后的曲名。','练习曲','写曲的人先写了《捉迷藏》，又用力涂去，改成《等你回来》。'],
      ['ledger','翻到座位簿最后一页。','签退','最后三行都是同一种笔迹。同一个小孩每天都回来，替一个名字签退。']
    ],[
      ['crib','翻看育婴室摇篮上的被角。','空出来的一半','被角各绣着一朵白花，其中一朵的花瓣被剪下了。一系上发条，另一朵便轻轻晃动。'],
      ['cup','找茶具车里绣白花的餐巾。','藏起来的花瓣','餐巾里面裹着一片小小的花瓣。花瓣背面是一道月牙形的压痕。'],
      ['clock','去长廊尽头查看挂钟的背板。','钟摆上系着线','一根细细的丝线从钟摆牵向育婴室。原来每次晃动摇篮，整座屋子都会报时。'],
      ['mirror','在育婴室镜前看清两只兔子。','一大一小','你举高手电，两团白色的影子便分开了。小的那只一直躲在大的身后。'],
      ['score','到谱架上辨认两份笔迹。','她的和声','第二个声部只有一句。“你可以走，只要你教会我自己唱。”'],
      ['ledger','再查一次座位簿封底。','两人的约定','旧封底留着三幅小画。先是夜里的月亮，然后是花，最后是一床星星。']
    ],[
      ['clock','听一听长廊尽头的报时。','四下钟声','钟舌上有四道磨痕。只有第四幕结束，正门的锁舌才会跟着钟声抬起。'],
      ['piano','去玩具钢琴确认上弦的首音。','第一句','第一句谱子描出月牙。从月影琴房开始上弦，门后的孩子才能跟上。'],
      ['cup','读茶具车杯沿上的第二句。','第二句','杯沿上爬着一枝玫瑰。第二回上弦该轮到茶室。'],
      ['crib','听育婴室摇篮里的结束音。','第三句','最后一个音藏在摇篮的星形扣子里。第三回上弦属于星星。'],
      ['mirror','再去育婴室的镜子前告别。','告别','镜中的白兔终于把头靠在你肩膀上。你听见很轻的一句“晚安”。'],
      ['portrait','回长廊入口，看看画像的变化。','天亮以前','新的油彩已经干了。画里的两只兔子各自闭着眼睛，小的那只松开了手。']
    ]
  ];
  const actAt = seconds => Math.min(4, Math.floor(seconds / 300) + 1);
  const formatTime = seconds => {
    const left = Math.max(0, Math.ceil(seconds));
    return Math.floor(left / 60) + '分' + String(left % 60).padStart(2, '0') + '秒';
  };
  const controls = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown',
    'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'KeyE', 'KeyF', 'Escape']);
  const limit = (number, low, high) => Math.max(low, Math.min(high, number));
  const active = phase => phase === 'playing' || phase === 'chase';

  class MelodyGame {
    constructor(canvas, onState = () => {}) {
      this.canvas = canvas;
      this.onState = onState;
      this.audio = window.MelodyAudio;
      this.phase = 'title';
      this.keysDown = new Set();
      this.keys = [];
      this.room = '';
      this.target = null;
      this.elapsed = 0;
      this.threat = 0;
      this.message = '';
      this.flashlight = true;
      this.hidden = false;
      this.ritual = 0;
      this.powerStage = 0;
      this.slitSeen = false;
      this.clues = [];
      this.wards = 0;
      this.puzzle = null;
      this.runSnapshot = this.readSave();
      this.recordingUnlocked = false;
      try { this.recordingUnlocked = window.localStorage.getItem('melody.house.last-track') === '1'; } catch {}
      this.frame = this.frame.bind(this);
      this.canvas.style.touchAction = 'none';
      this.clearInput();
      this.bindInput();
    }

    emit() {
      const chapter = actAt(this.elapsed);
      this.onState({
        phase: this.phase,
        keys: [...this.keys],
        room: this.room,
        hidden: this.hidden,
        flashlight: this.flashlight,
        threat: this.threat,
        pursuit: this.phase === 'chase' ? this.hidden ? 'hidden' : this.hunterSeen ? 'seen' : this.hunterHeard ? 'heard' : 'searching' : null,
        target: this.target,
        message: this.message,
        elapsed: this.elapsed,
        warning: Boolean(this.warned && this.phase === 'playing'),
        chapter, objective: this.objective(), ritual: this.ritual,
        powerStage: this.powerStage, slitSeen: this.slitSeen,
        saved: this.hasSave(), puzzle: this.puzzle, clues: [...this.clues],
        investigation: this.investigation(), wards: this.wards, clockReady: this.elapsed >= 1200
      });
      this.uiDue = 0.09;
    }

    readSave() {
      try {
        const raw = JSON.parse(window.localStorage.getItem(archiveKey));
        if (!raw || ![1,2].includes(raw.version) || !Number.isFinite(raw.elapsed) || raw.elapsed < 0 ||
            !Array.isArray(raw.keys) || !Array.isArray(raw.clueIds)) return null;
        return raw;
      } catch { return null; }
    }

    save() {
      if (this.phase === 'title' || this.phase === 'won') return;
      this.runSnapshot = {
        version: 2, elapsed: this.elapsed, keys: [...this.keys], ritual: this.ritual,
        powerStage: this.powerStage, slitSeen: this.slitSeen,
        clueIds: this.clues.map(c => c.chapter + '/' + c.id), wards: this.wards,
        puzzleProgress: window.MelodyPuzzles?.snapshot?.(),
        echoStepsHeard: this.echoStepsHeard === true
      };
      this.nextSave = this.elapsed + 5;
      try { window.localStorage.setItem(archiveKey, JSON.stringify(this.runSnapshot)); } catch {}
    }

    hasSave() { return Boolean(this.runSnapshot); }

    continueRun() {
      if (!this.runSnapshot) return false;
      this.begin(this.runSnapshot);
      return true;
    }

    retry() { if (!this.continueRun()) this.start(); }

    start() { this.begin(null); }

    begin(saved) {
      this.stopLoop();
      clearTimeout(this.audioTail);
      this.clearInput();
      this.scene = this.scene || new window.MelodyScene(this.canvas);
      this.scene.reset();
      this.audio?.init();
      this.audio?.reset();
      this.audio?.setPaused(false);
      this.phase = 'playing';
      this.elapsed = saved?.elapsed || 0;
      this.keys = parts.filter((id, index) => index < actAt(this.elapsed) && saved?.keys.includes(id));
      this.ritual = this.keys.length === 3 ? limit(Math.floor(Number(saved?.ritual) || 0),0,3) : 0;
      // Older watches may already have passed the nursery before the blackout existed.
      if (saved?.version === 2 && Number.isInteger(saved.powerStage)) {
        this.powerStage = limit(saved.powerStage,0,3);
      } else if (saved && (this.keys.includes('star') || actAt(this.elapsed) === 4)) {
        this.powerStage = 3;
      } else {
        this.powerStage = this.keys.includes('moon') ? 1 : 0;
      }
      this.slitSeen = saved?.slitSeen === true;
      this.echoStepsHeard = saved?.echoStepsHeard === true;
      this.echoSource = null;
      this.echoWalk = this.echoStill = 0;
      this.audio?.setPower?.(this.powerStage === 0 || this.powerStage === 3);
      window.MelodyPuzzles?.restore?.(saved?.puzzleProgress);
      this.clues = [];
      const chapterCounts = [0, 0, 0, 0];
      for (const stamp of saved?.clueIds || []) {
        if (typeof stamp !== 'string') continue;
        const [number, id] = stamp.split('/');
        const chapter = Number(number);
        if (!Number.isInteger(chapter) || chapter < 1 || chapter > actAt(this.elapsed)) continue;
        const next = investigations[chapter - 1][chapterCounts[chapter - 1]];
        if (next && next[0] === id) {
          this.clues.push(this.clueEntry(chapter, next));
          chapterCounts[chapter - 1]++;
        }
      }
      this.wards = limit(Math.floor(Number(saved?.wards) || 0), 0, 2);
      this.puzzle = null;
      this.previousChapter = actAt(this.elapsed);
      this.midnight = this.elapsed >= 1200;
      this.threat = 0;
      this.flashlight = true;
      this.hidden = false;
      this.target = null;
      this.room = '';
      this.snapshot = {};
      this.pan = 0;
      this.huntCount = 0;
      this.hunterAware = this.hunterSeen = this.hunterHeard = false;
      this.hunterTarget = null;
      this.nextHunt = this.elapsed + (saved ? 43 : 82);
      this.nextAmbient = this.elapsed + 9;
      this.warned = false;
      this.stepClock = 0;
      this.lastDoor = this.elapsed - 3;
      this.uiDue = 0;
      this.audio?.cue('start');
      this.note(saved ? '你在玄关醒来。发条、手记和守夜时长都还在。' : '左手第一扇门通往玫瑰茶室。门后的嘀嗒声，来自第一枚发条。', 8);
      this.save();
      this.drawWorld(0, this.input(0));
      this.emit();
      this.runLoop();
    }

    pause() {
      if (!active(this.phase) && this.phase !== 'scare' && this.phase !== 'puzzle') return;
      this.beforePause = this.phase;
      this.phase = 'paused';
      this.stopLoop();
      this.clearInput();
      this.releasePointer();
      this.audio?.setPaused(true);
      this.save();
      this.emit();
    }

    resume() {
      if (this.phase !== 'paused') return;
      this.phase = this.beforePause;
      this.clearInput();
      this.audio?.init();
      this.audio?.setPaused(false);
      this.emit();
      this.runLoop();
    }

    home() {
      this.save();
      this.stopLoop();
      this.clearInput();
      clearTimeout(this.audioTail);
      this.phase = 'title';
      this.releasePointer();
      this.audio?.setThreat(0, 0);
      this.audio?.setPaused(true);
      this.keys = [];
      this.room = '';
      this.target = null;
      this.hidden = false;
      this.flashlight = true;
      this.elapsed = 0;
      this.threat = 0;
      this.message = '';
      this.puzzle = null;
      this.ritual = this.wards = 0;
      this.powerStage = 0;
      this.slitSeen = false;
      this.clues = [];
      this.emit();
    }

    clueEntry(chapter, row) {
      const [id,,title,text] = row;
      return { chapter, id, title, text, location: places[id].join(' · ') };
    }

    investigation() {
      const current = actAt(this.elapsed);
      const counts = [0, 0, 0, 0];
      for (const clue of this.clues) counts[clue.chapter - 1]++;
      let chapter = current;
      if (current === 4 && counts[3] === investigations[3].length) {
        const missing = counts.findIndex((count, i) => count < investigations[i].length);
        if (missing >= 0) chapter = missing + 1;
      }
      const rows = investigations[chapter - 1];
      const done = counts[chapter - 1];
      const next = rows[done];
      return {
        chapter, catchUp: chapter !== current, id: next?.[0] || null,
        hint: next ? next[1] : this.clues.length === 24 ? '两只兔子的声音都录下了。' : '本幕六段回声均已记下。',
        location: next ? places[next[0]].join(' · ') : '', done, total: rows.length
      };
    }

    objective() {
      const chapter = actAt(this.elapsed);
      if (this.powerStage === 1) return '停电了 · 用手电照琴房谱架，辨认保险丝标记';
      if (this.powerStage === 2) return '用手电照长廊尽头的挂钟，合上三角保险盒';
      const missing = parts.find(id => !this.keys.includes(id));
      if (missing) {
        const unlock = parts.indexOf(missing) * 300;
        if (this.elapsed >= unlock) return '去' + stations[missing] + '解开' + winders[missing] + '机关';
        return '调查宅邸回声 · 下一幕还有' + formatTime(unlock - this.elapsed);
      }
      if (chapter < 4) return '调查宅邸回声 · 第四幕还有' + formatTime(900 - this.elapsed);
      if (this.ritual < 3) return '到' + stations[windingOrder[this.ritual]] + '给八音盒上弦（' + (this.ritual + 1) + '/3）';
      if (this.elapsed < 1200) return '调查最后的回声 · 开门钟声还有' + formatTime(1200 - this.elapsed);
      return this.clues.length === 24 ? '带着完整的录音，推开南端玄关大门' : '南端大门已开 · 可以离开，也可留下补录回声';
    }

    setMove(forward = 0, strafe = 0) {
      this.touchForward = limit(Number(forward) || 0, -1, 1);
      this.touchStrafe = limit(Number(strafe) || 0, -1, 1);
    }

    look(yaw, pitch) {
      if (!active(this.phase)) return;
      this.yaw += Number(yaw) || 0;
      this.pitch += Number(pitch) || 0;
    }

    toggleLight() {
      if (!active(this.phase) || this.hidden) return;
      this.flashlight = !this.flashlight;
      this.audio?.cue('light');
      const mark = this.powerTarget();
      if (this.phase === 'playing' && !this.warned && mark && this.target?.id === mark) {
        this.note(this.flashlight ? '手电亮了。把光束移到三角刻痕上。' : '手电熄了，检修标记隐入黑暗。', 3);
      }
      this.emit();
    }

    interact() {
      if (!active(this.phase)) return;
      if (this.hidden) {
        this.hidden = false;
        this.flashlight = this.lightBeforeHide;
        this.hideTime = 0;
        this.audio?.cue('unhide');
        this.note(this.phase === 'chase' ? '鞋跟还在敲地板。她还在这里。' : '柜门开了。', 3);
      } else if (this.target?.kind === 'hide') {
        this.lightBeforeHide = this.flashlight;
        this.flashlight = false;
        this.hidden = true;
        this.hideTime = 0;
        this.audio?.cue('hide');
        this.note('门缝外还有动静。听见脚步走远，再离开。', 5);
      } else if (this.target?.kind === 'inspect') {
        this.inspect(this.target.id);
      } else if (this.target?.kind === 'key' || this.target?.kind === 'station') {
        this.visitStation(this.target.id);
      } else if (this.target?.kind === 'exit') {
        if (this.keys.length === 3 && this.ritual === 3 && this.powerStage === 3 && this.elapsed >= 1200) {
          this.finish(true);
          return;
        }
        this.audio?.cue('locked', 0);
        const remaining = 3 - this.keys.length;
        this.note(this.powerStage === 1 || this.powerStage === 2 ? '门闩没有电。' + this.objective() + '。' :
          remaining ? '门锁上还空着 ' + remaining + ' 个发条孔。' :
          this.ritual < 3 ? '门锁没有转动。三只八音盒还没按顺序上弦。' :
          '门后的钟仍在走。再过' + formatTime(1200 - this.elapsed) + '，锁舌才会松开。', 5);
      } else {
        return;
      }
      this.emit();
    }

    inspect(id) {
      if (!places[id]) return;
      const investigation = this.investigation();
      const chapter = investigation.chapter;
      const row = investigations[chapter - 1][investigation.done];
      let powerNote = '';
      if (id === this.powerTarget()) {
        if (!this.flashlight) {
          this.note('这里太暗了。打开手电，再照一照' + places[id][1] + '。', 6);
          return;
        }
        if (this.snapshot.powerMarkLit === false) {
          this.note('把手电光束对准' + (id === 'score' ? '谱页角落' : '挂钟下方') + '的标记，再按互动。', 6);
          return;
        }
        this.powerStage++;
        if (id === 'score') {
          this.audio?.cue('pickup',this.pan);
          powerNote = '光束照出三角刻痕。记下了，它对应长廊尽头挂钟下的保险盒。';
        } else {
          this.audio?.cue('powerOn',this.pan);
          powerNote = '三角保险丝卡入槽内，电流沿着长廊一盏盏接通。';
        }
      }
      if (row && row[0] === id) {
        const clue = this.clueEntry(chapter,row);
        this.clues.push(clue);
        if (!powerNote) this.audio?.cue('pickup', this.pan);
        if (this.clues.length % 2 === 0) {
          this.wards = Math.min(2, this.wards + 1);
          this.audio?.cue('box', -this.pan);
        }
        this.note(powerNote ? powerNote + '这件证物的回声也已记入手记。' : clue.title + '。' + clue.text, 11);
        this.save();
      } else if (powerNote) {
        this.note(powerNote, 9);
        this.save();
      } else {
        const previous = this.clues.find(c => c.chapter === chapter && c.id === id);
        this.note(previous ? previous.text : investigation.hint, 7);
      }
    }

    powerTarget() {
      if (this.powerStage === 1) return 'score';
      if (this.powerStage === 2) return 'clock';
      return null;
    }

    visitStation(id) {
      if (!parts.includes(id)) return;
      if (!this.keys.includes(id)) {
        if (this.phase === 'chase' || this.warned) {
          this.note('脚步声已经响起。先藏好，等她走远再开这只盒子。', 5);
          return;
        }
        if (id === 'star' && this.powerTarget()) {
          this.note('星星机关的马达没有电。' + this.objective() + '。', 6);
          return;
        }
        const threshold = parts.indexOf(id) * 300;
        if (this.elapsed < threshold) {
          this.audio?.cue('locked', this.pan);
          this.note('这只盒子仍在沉睡。距离它醒来还有' + formatTime(threshold - this.elapsed) + '。', 5);
          return;
        }
        if (id !== parts.find(part => !this.keys.includes(part))) {
          this.note('盒盖内刻着顺序。' + this.objective() + '。', 5);
          return;
        }
        this.beforePuzzle = this.phase;
        this.phase = 'puzzle';
        this.puzzle = { id };
        this.clearInput();
        this.releasePointer();
        this.audio?.setThreat(0.04,0);
        this.audio?.cue('box',this.pan * 0.5);
        return;
      }
      if (this.keys.length < 3 || this.elapsed < 900 || this.ritual === 3) {
        this.note(this.objective() + '。',5);
        return;
      }
      if (id !== windingOrder[this.ritual]) {
        this.audio?.cue('locked', this.pan);
        this.note('发条纹丝不动。顺序是月亮、玫瑰、星星。', 6);
        return;
      }
      this.ritual++;
      this.audio?.cue(this.ritual === 3 ? 'unlock' : 'box', this.pan);
      this.note('给' + winders[id] + '上好了弦。' + this.objective() + '。', 7);
      this.save();
    }

    finishPuzzle(success) {
      if (this.phase !== 'puzzle' || !this.puzzle) return;
      const id = this.puzzle.id;
      this.phase = this.beforePuzzle;
      this.puzzle = null;
      this.clearInput();
      if (success === true && id === 'star' && this.powerStage !== 3) {
        this.note('星星机关的马达没有电。' + this.objective() + '。',6);
        this.emit();
        return;
      }
      if (success === true && !this.keys.includes(id)) {
        this.keys.push(id);
        this.target = null;
        this.audio?.cue('pickup',this.pan);
        if (id === 'moon' && this.powerStage === 0) {
          this.powerStage = 1;
          this.audio?.cue('powerCut');
          this.note('啪。整层楼的灯全灭了。用手电照一照琴房的谱架。',9);
          if (this.phase === 'playing' && !this.warned) this.nextHunt = Math.max(this.nextHunt,this.elapsed + 40);
        } else {
          this.note(winders[id] + '发条落进手心。' + this.objective() + '。',7);
        }
        if (id !== 'moon' && this.phase === 'playing' && !this.warned) {
          this.nextHunt = Math.min(this.nextHunt, this.elapsed + 28);
        }
        this.save();
      }
      this.emit();
    }

    note(text, seconds) {
      this.message = text;
      this.messageUntil = this.elapsed + seconds;
      this.uiDue = 0;
    }

    clearInput() {
      this.keysDown.clear();
      this.setMove(0, 0);
      this.yaw = 0;
      this.pitch = 0;
      this.drag = null;
    }

    releasePointer() {
      if (document.pointerLockElement === this.canvas) document.exitPointerLock?.();
    }

    lockPointer() {
      if (!active(this.phase) || !this.canvas.requestPointerLock) return;
      try {
        this.canvas.requestPointerLock()?.catch?.(() => {});
      } catch { /* Drag-to-look works in browsers without pointer lock. */ }
    }

    bindInput() {
      window.addEventListener('keydown', event => {
        if (!controls.has(event.code) || event.ctrlKey || event.altKey || event.metaKey ||
          event.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target?.tagName || '')) return;
        if (event.code === 'Escape' && this.phase === 'puzzle' && !event.repeat) {
          event.preventDefault();
          this.finishPuzzle(false);
          return;
        }
        if (event.code === 'Escape' && this.phase === 'paused' && !event.repeat) {
          event.preventDefault();
          if (performance.now() - (this.unlockTime ?? -1000) > 220) this.resume();
          return;
        }
        if (!active(this.phase)) return;
        event.preventDefault();
        this.keysDown.add(event.code);
        if (event.repeat) return;
        if (event.code === 'KeyE') this.interact();
        if (event.code === 'KeyF') this.toggleLight();
        if (event.code === 'Escape') this.pause();
      });
      window.addEventListener('keyup', event => this.keysDown.delete(event.code));
      window.addEventListener('blur', () => this.pause());
      window.addEventListener('pagehide', () => this.pause());
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) this.pause();
      });
      document.addEventListener('pointerlockchange', () => {
        if (this.wasLocked && document.pointerLockElement !== this.canvas) {
          this.unlockTime = performance.now();
          if (active(this.phase)) this.pause();
        }
        this.wasLocked = document.pointerLockElement === this.canvas;
      });
      this.canvas.addEventListener('dblclick', () => {
        if (!this.target && !this.hidden) this.lockPointer();
      });
      this.canvas.addEventListener('pointerdown', event => {
        if (!active(this.phase) || event.button !== 0 || this.drag) return;
        if (document.pointerLockElement === this.canvas) {
          this.interact();
          return;
        }
        this.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: 0 };
        this.canvas.setPointerCapture?.(event.pointerId);
      });
      this.canvas.addEventListener('pointermove', event => {
        if (!this.drag || this.drag.id !== event.pointerId) return;
        const dx = event.clientX - this.drag.x;
        const dy = event.clientY - this.drag.y;
        this.drag.travel += Math.hypot(dx, dy);
        this.drag.x = event.clientX;
        this.drag.y = event.clientY;
        const sensitivity = event.pointerType === 'touch' ? 0.0053 : 0.0036;
        this.look(dx * sensitivity, -dy * sensitivity);
      });
      document.addEventListener('mousemove', event => {
        if (document.pointerLockElement === this.canvas) this.look(event.movementX * 0.0022, -event.movementY * 0.0022);
      });
      this.canvas.addEventListener('pointerup', event => {
        if (this.drag?.id !== event.pointerId) return;
        const tap = this.drag.travel < 7;
        this.drag = null;
        if (tap && !this.hidden && this.target) this.interact();
      });
      const cancel = event => {
        if (this.drag?.id === event.pointerId) this.drag = null;
      };
      this.canvas.addEventListener('pointercancel', cancel);
      this.canvas.addEventListener('lostpointercapture', cancel);
    }

    input(dt) {
      const held = key => this.keysDown.has(key) ? 1 : 0;
      const axes = {
        forward: limit(this.touchForward + Math.max(held('KeyW'), held('ArrowUp'))
          - Math.max(held('KeyS'), held('ArrowDown')), -1, 1),
        strafe: limit(this.touchStrafe + held('KeyD') - held('KeyA'), -1, 1),
        yaw: this.yaw + (held('ArrowRight') - held('ArrowLeft')) * dt * 1.75,
        pitch: this.pitch + (held('PageUp') - held('PageDown')) * dt * 1.15
      };
      this.yaw = 0;
      this.pitch = 0;
      if (this.hidden || this.phase === 'scare') axes.forward = axes.strafe = 0;
      return axes;
    }

    drawWorld(dt, axes) {
      const snapshot = this.scene.update(dt, axes, {
        phase: this.phase, keys: this.keys, flashlight: this.flashlight,
        hidden: this.hidden, elapsed: this.elapsed, threat: this.threat,
        chapter: actAt(this.elapsed), ritual: this.ritual, investigation: this.investigation(),
        powerStage: this.powerStage, slitSeen: this.slitSeen,
        hunterAware: this.hunterAware && !this.hidden, hunterTarget: this.hunterTarget
      }) || {};
      if (snapshot.slitScare && !this.slitSeen) {
        this.slitSeen = true;
        this.save();
      }
      if (active(this.phase) && this.room && snapshot.room && this.room !== snapshot.room && this.elapsed - this.lastDoor > 2.5) {
        this.audio?.cue('door', snapshot.pan || 0);
        this.lastDoor = this.elapsed;
      }
      this.snapshot = snapshot;
      this.room = snapshot.room || '宅邸长廊';
      this.pan = limit(snapshot.hunterPan ?? snapshot.pan ?? 0, -1, 1);
      this.target = this.hidden ? { id: 'leave', kind: 'hide', label: '离开衣柜' } : snapshot.target || null;
      if (this.target?.kind === 'exit' && this.elapsed >= 1200 && this.keys.length === 3 && this.ritual === 3 && this.powerStage === 3) {
        this.target = {...this.target, label:'推开大门 · 结束本夜'};
      } else if (this.target?.kind === 'key') {
        this.target = { ...this.target, label: '查看' + winders[this.target.id] + '机关' };
      } else if (this.target?.kind === 'inspect' && this.target.id === this.powerTarget()) {
        const label = this.target.id === 'score' ? '辨认保险丝标记' : '接通保险盒';
        this.target = { ...this.target, label: this.flashlight ? label : '打开手电查看标记' };
      } else if (this.target?.kind === 'station') {
        const activeStation = actAt(this.elapsed) === 4 && this.keys.length === 3 && this.ritual < 3;
        this.target = { ...this.target, label: activeStation ? '给' + winders[this.target.id] + '上弦' : '查看八音盒' };
      }
    }

    beginHunt() {
      this.phase = 'chase';
      this.huntCount++;
      this.huntTime = this.contactTime = this.hideTime = this.lostTime = this.stalledTime = 0;
      this.hunterAware = this.hunterSeen = this.hunterHeard = false;
      this.hunterTarget = null;
      this.reportedApproach = this.reportedSearch = false;
      this.nextHuntSound = 1.25;
      const warnings = ['她进来了。躲进衣柜，或绕到墙后关灯站定。','八音盒停了。她正听鞋底擦过地板的声音。','她在找亮着的房间。躲到墙后，再关灯停下。','鞋跟声进了长廊。拐进侧室甩掉她，或者躲进衣柜。'];
      this.note(this.hidden ? '你屏住呼吸，听着柜门外。' : warnings[actAt(this.elapsed) - 1], 7);
    }

    endHunt() {
      this.phase = 'playing';
      this.threat = 0.05;
      this.hunterAware = this.hunterSeen = this.hunterHeard = false;
      this.hunterTarget = null;
      const delay = [98,86,76,70][actAt(this.elapsed) - 1];
      this.nextHunt = this.elapsed + delay + Math.random() * 32;
      this.nextAmbient = this.elapsed + 8;
      this.warned = false;
      this.audio?.cue('door', this.pan);
      this.note(this.hidden ? '鞋跟声绕过拐角。现在可以离开衣柜了。' : '她走远了。可以继续调查。', 5);
    }

    updateDirector(dt) {
      if (this.phase === 'playing') {
        const remaining = this.nextHunt - this.elapsed;
        this.corridorEcho(dt, remaining);
        if (remaining <= 5.5 && !this.warned) {
          this.warned = true;
          this.audio?.cue('knock', this.pan);
          this.note('三声敲门。她进了这一层，先看好最近的衣柜。', 5.2);
        } else if (!this.warned && this.elapsed >= this.nextAmbient) {
          this.nextAmbient = this.elapsed + 10 + Math.random() * 5;
          this.audio?.cue('ambient-' + this.room, this.pan);
        }
        this.threat = remaining > 5.5 ? Math.max(0.035, this.threat - dt * 0.28) :
          0.15 + limit(1 - remaining / 5.5, 0, 1) * 0.28;
        if (remaining <= 0) this.beginHunt();
        return;
      }

      const scene = this.snapshot;
      const distance = scene.hunterDistance ?? Infinity;
      const sight = scene.hunterHasSight === true;
      const chapter = actAt(this.elapsed);
      const sheltered = !this.flashlight && !scene.moving && scene.inSideRoom;
      const sightRange = this.flashlight ? (chapter === 3 ? 19 : 17.5) : sheltered ? 1.02 : scene.moving ? 3.6 : 1.8;
      const occlusion = limit(scene.hunterOcclusion ?? (sight ? 0 : 0.85), 0, 1);
      const footRange = (scene.surface === 'wood' ? 7.0 : 4.6) * (chapter === 2 ? 1.2 : 1);
      this.hunterSeen = !this.hidden && sight && distance <= sightRange;
      this.hunterHeard = !this.hidden && scene.moving && distance <= footRange * (1 - 0.7 * occlusion);
      this.hunterAware = this.hunterSeen || this.hunterHeard;
      if (this.hunterAware && Number.isFinite(scene.playerX) && Number.isFinite(scene.playerZ)) {
        // When perception stops the pursuer keeps this last known location.
        this.hunterTarget = { x: scene.playerX, z: scene.playerZ };
      }

      this.huntTime += dt;
      this.hideTime = this.hidden ? this.hideTime + dt : 0;
      this.lostTime = this.hunterAware ? 0 : this.lostTime + dt;
      this.stalledTime = this.hunterAware && scene.hunterMoving === false && distance > 1.5 ?
        this.stalledTime + dt : 0;
      const proximity = Number.isFinite(distance) ? 1 / (1 + (Math.max(0,distance) / 4.2) ** 1.7) : 0;
      const pressure = this.hidden ? 0.12 + proximity * 0.38 :
        0.13 + proximity * (0.78 - 0.33 * occlusion) + (this.hunterSeen ? 0.10 : this.hunterHeard ? 0.045 : 0);
      this.threat += (limit(pressure,0,0.99) - this.threat) * (1 - Math.exp(-dt * (pressure > this.threat ? 4.5 : 2.3)));

      if (!this.hidden && !this.reportedApproach && this.huntTime >= 1.35 && distance <= 5.3) {
        this.reportedApproach = true;
        const side = this.pan > 0.24 ? '右边' : this.pan < -0.24 ? '左边' : '近处';
        this.note(side + (occlusion > 0.5 ? '传来隔墙的闷响，鞋跟在找门。' : '的鞋跟声越来越近。'), 4);
      } else if (!this.hidden && this.hunterTarget && !this.reportedSearch && this.lostTime >= 2.6) {
        this.reportedSearch = true;
        this.note('她在你消失的地方停了下来。藏好，别出声。', 4);
      }
      const searchLimit = sheltered ? 5.6 : (chapter === 4 ? 8.2 : 7.2);
      if (this.hideTime >= 5.6 || this.lostTime >= searchLimit || this.stalledTime >= 12) {
        this.endHunt();
        return;
      }

      // Only physical contact with an unobstructed player can trigger the jumpscare.
      // Disjoint glimpses on opposite sides of a wall never add up to a capture.
      const touching = !this.hidden && sight && distance <= 1.02 && this.huntTime >= 2.8;
      this.contactTime = touching ? this.contactTime + dt : 0;
      if (this.contactTime < 0.52) return;
      if (this.wards > 0) {
        this.wards--;
        this.endHunt();
        this.audio?.cue('box', -this.pan);
        this.note('你放出一段收集的回声。她循声追进了别的房间。', 7);
        this.save();
        return;
      }
      this.phase = 'scare';
      this.scareLeft = 1.1;
      this.threat = 1;
      this.target = null;
      this.clearInput();
      this.audio?.cue('scare', this.pan * 0.4);
      this.note('', 1);
    }

    updateSpatialSound() {
      const scene = this.snapshot;
      const chasing = this.phase === 'chase';
      const distance = chasing ? scene.hunterDistance ?? Infinity : Infinity;
      this.audio?.setThreat(this.threat, this.pan, {
        distance, occlusion: scene.hunterOcclusion ?? (scene.hunterHasSight ? 0 : 0.85),
        hasSight: scene.hunterHasSight === true, heard: Boolean(this.hunterHeard),
        searching: chasing && !this.hunterAware, hidden: this.hidden, moving: Boolean(scene.hunterMoving),
        footfall: chasing && scene.hunterFootfall
      });
      if (chasing && this.huntTime >= this.nextHuntSound && distance < 4.4 &&
          (this.hunterAware || (this.hidden && distance < 2.6))) {
        this.audio?.cue('whisper',this.pan);
        this.nextHuntSound = this.huntTime + 9;
      }
    }

    corridorEcho(dt, secondsToHunt) {
      if (this.echoStepsHeard && !this.echoSource) return;
      const s = this.snapshot;
      if (this.elapsed < 12 || this.elapsed >= 300 || secondsToHunt < 12 ||
          this.hidden || s.inSideRoom || !Number.isFinite(s.playerX) || !Number.isFinite(s.playerZ)) {
        this.echoSource = null;
        this.echoStill = this.echoWalk = 0;
        return;
      }
      if (this.echoSource && this.elapsed < this.echoSource.againAt) return;
      if (this.echoSource && this.elapsed > this.echoSource.againAt + 0.8) {
        this.echoSource = null;
        return;
      }
      const yaw = this.scene.yaw;
      const rightX = Math.cos(yaw), rightZ = Math.sin(yaw);
      if (!this.echoSource) {
        if (s.moving) {
          this.echoWalk += dt;
          this.echoStill = 0;
          return;
        }
        this.echoStill += dt;
        if (this.echoStill > 1.3) this.echoWalk = 0;
        if (this.echoWalk < 1.8 || this.echoStill < 0.42) return;
        const side = s.playerX > 0 ? -1 : 1;
        this.echoSource = {
          x: limit(s.playerX - 2.4 * rightZ + 1.1 * side * rightX, -1.7, 1.7),
          z: limit(s.playerZ + 2.4 * rightX + 1.1 * side * rightZ, -8.4, 9.1),
          againAt: this.elapsed + 0.59
        };
      }
      const dx = this.echoSource.x - s.playerX, dz = this.echoSource.z - s.playerZ;
      const pan = limit((dx * rightX + dz * rightZ) / Math.max(.1, Math.hypot(dx, dz)), -1, 1);
      this.audio?.cue('echoStep', pan);
      if (this.echoStepsHeard) {
        this.echoSource = null;
        if (!this.message) this.note('你刚才停步的地方，又响了两下鞋跟声。', 4.5);
      } else {
        this.echoStepsHeard = true;
        this.save();
      }
    }

    finish(won) {
      this.phase = won ? 'won' : 'lost';
      this.stopLoop();
      this.releasePointer();
      this.clearInput();
      this.target = null;
      this.threat = 0;
      this.audio?.setThreat(0, 0);
      this.audio?.cue(won ? 'escape' : 'fail');
      this.note(won ? '三枚发条同时咬合，大门终于开了。' : '下次听见三声敲门，就靠近衣柜。', 10);
      if (won) {
        this.runSnapshot = null;
        try { window.localStorage.removeItem(archiveKey); } catch {}
        if (this.clues.length === 24) {
          this.recordingUnlocked = true;
          try { window.localStorage.setItem('melody.house.last-track', '1'); } catch {}
        }
      } else this.save();
      this.audioTail = setTimeout(() => this.audio?.setPaused(true), 2800);
      this.emit();
    }

    playRecording() {
      if (!this.recordingUnlocked || !['title', 'won'].includes(this.phase)) return 0;
      clearTimeout(this.audioTail);
      this.audio?.setPaused(false);
      const seconds = this.audio?.cue('lullaby') || 0;
      this.audioTail = setTimeout(() => this.audio?.setPaused(true), seconds * 1000);
      return seconds;
    }

    stopRecording() {
      clearTimeout(this.audioTail);
      this.audio?.setPaused(true);
    }

    frame(now) {
      this.frameId = null;
      if (!active(this.phase) && this.phase !== 'scare' && this.phase !== 'puzzle') return;
      // A suspended laptop can resume without a visibility event. Never credit a whole sleep.
      const clockDelta = this.lastFrame == null ? 0 : limit((now - this.lastFrame) / 1000, 0, 1);
      const dt = Math.min(clockDelta,0.1);
      this.lastFrame = now;
      if (this.phase !== 'scare') this.elapsed += clockDelta;
      if (this.elapsed > this.messageUntil) this.message = '';
      if (this.elapsed >= this.nextSave) this.save();
      if (this.phase === 'puzzle') {
        this.nextHunt += clockDelta;
        this.nextAmbient += clockDelta;
        this.uiDue -= clockDelta;
        if (this.uiDue <= 0) this.emit();
        if (this.phase === 'puzzle') this.frameId = requestAnimationFrame(this.frame);
        return;
      }
      if (active(this.phase) && actAt(this.elapsed) !== this.previousChapter) {
        this.previousChapter = actAt(this.elapsed);
        this.audio?.cue('chime');
        this.note('钟响了。' + this.objective() + '。', 8);
        this.save();
      }
      if (active(this.phase) && !this.midnight && this.elapsed >= 1200) {
        this.midnight = true;
        this.audio?.cue('midnight');
        this.note('挂钟敲响了第二十分钟。' + this.objective() + '。', 9);
        this.save();
      }
      this.drawWorld(dt, this.input(dt));
      if (this.phase === 'scare') {
        this.scareLeft -= dt;
        if (this.scareLeft <= 0) {
          this.finish(false);
          return;
        }
      } else {
        if (this.snapshot.moving && !this.hidden) {
          this.stepClock -= dt;
          if (this.stepClock <= 0) {
            this.audio?.step(this.snapshot.surface || 'wood');
            this.stepClock = 0.47;
          }
        } else this.stepClock = Math.min(0.12, this.stepClock);
        this.updateDirector(dt);
      }
      this.updateSpatialSound();
      this.uiDue -= dt;
      if (this.uiDue <= 0) this.emit();
      if (active(this.phase) || this.phase === 'scare' || this.phase === 'puzzle') this.frameId = requestAnimationFrame(this.frame);
    }

    runLoop() {
      this.lastFrame = null;
      if (this.frameId == null) this.frameId = requestAnimationFrame(this.frame);
    }

    stopLoop() {
      if (this.frameId != null) cancelAnimationFrame(this.frameId);
      this.frameId = null;
      this.lastFrame = null;
    }
  }

  window.MelodyGame = MelodyGame;
})();
