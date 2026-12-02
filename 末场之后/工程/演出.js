const $ = (s) => document.querySelector(s),
  clamp = (x, min = 0, max = 1) => Math.min(max, Math.max(min, x))
const defaults = {
  crank: 0,
  weight: 0,
  drawer: 0,
  lit: false,
  aim: 0,
  ended: false,
  view: 'front',
}
const saveKey = 'haijing.after-curtain.act1.v1'
let state = { ...defaults },
  stored = false,
  playing = false,
  sound = true
try {
  const s = JSON.parse(localStorage.getItem(saveKey))
  if (s && typeof s === 'object') {
    for (const k of ['crank', 'weight', 'drawer'])
      state[k] = clamp(Number(s[k]) || 0)
    state.lit = !!s.lit && state.drawer >= 0.9
    state.ended = !!s.ended && state.lit
    state.aim = clamp(Math.round(Number(s.aim) || 0), 0, 2)
    state.view = ['front', 'side', 'room'].includes(s.view) ? s.view : 'front'
    stored = true
  }
  sound = localStorage.getItem(saveKey + '.sound') !== 'off'
} catch {}
const soft = {
  crank: state.crank,
  weight: state.weight,
  drawer: state.drawer,
  aim: state.aim,
  door: state.ended ? 1 : 0,
}
function save() {
  try {
    localStorage.setItem(saveKey, JSON.stringify(state))
    stored = true
  } catch {}
}
function phase() {
  if (state.ended) return 5
  if (state.lit) return 4
  if (state.drawer >= 0.9) return 3
  if (state.weight >= 0.9 || state.drawer > 0.16) return 2
  if (state.crank >= 0.96) return 1
  return 0
}
let audio, master
function audioOn() {
  if (!sound) return
  try {
    if (!audio) {
      audio = new (window.AudioContext || window.webkitAudioContext)()
      master = audio.createGain()
      master.gain.value = 0.45
      master.connect(audio.destination)
    }
    if (audio.state === 'suspended') audio.resume().catch(() => {})
  } catch {}
}
function note(f, t = 0.15, amp = 0.09, pan = 0, type = 'sine', delay = 0) {
  if (!audio || !sound) return
  const now = audio.currentTime + delay,
    o = audio.createOscillator(),
    g = audio.createGain()
  o.type = type
  o.frequency.setValueAtTime(f, now)
  o.frequency.exponentialRampToValueAtTime(f * 0.92, now + t)
  g.gain.setValueAtTime(0.0001, now)
  g.gain.exponentialRampToValueAtTime(amp, now + 0.009)
  g.gain.exponentialRampToValueAtTime(0.0001, now + t)
  o.connect(g)
  if (audio.createStereoPanner) {
    const p = audio.createStereoPanner()
    p.pan.value = pan
    g.connect(p)
    p.connect(master)
  } else g.connect(master)
  o.start(now)
  o.stop(now + t + 0.01)
}
function clack(pan = 0) {
  note(620, 0.055, 0.065, pan, 'triangle')
  note(165, 0.07, 0.08, pan)
}
function chime() {
  ;[349.23, 440, 523.25].forEach((f, i) =>
    note(f, 0.84, 0.07, 0, 'sine', i * 0.15),
  )
}
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
let yaw = 0,
  pitch = 0,
  zoom = 1,
  camSnap = true,
  changing = false,
  hold = null,
  dragScene = null,
  frameId = 0
let noticeUntil = 0,
  hintDepth = 0,
  lastPhase = -1,
  lastTick = '',
  endTimer
const viewNames = { front: '桌上的戏箱', side: '锁销侧窗', room: '观众席' }
const cues = [
  [
    '手轮',
    '幕布底下露出了一点海色。',
    '试着转动箱体左下方的黄铜手轮。',
    '拖动手轮向右，或点按几次，直到幕布完全收起。',
  ],
  [
    '锁销',
    '拉手只能出来一指宽。箱子右壁里有金属碰响。',
    '绕到锁销侧窗，试着让砣和销钉一起上升。',
    '在侧窗把右侧黄铜砣向上提到顶端的长刻线。',
  ],
  [
    '抽板',
    '那声轻响来自抽板后面。',
    '回到戏箱正面，握住铜把手。',
    '把舞台抽板向下拖出，直到露出脚灯和灯号牌。',
  ],
  [
    '脚灯',
    '抽板上藏着一盏背朝观众的小灯。',
    '灯座旁刻着一个弯月，像是道具师留的灯号。',
    '点一下脚灯上的铜钮，然后抬头看看真戏台。',
  ],
  [
    '月门',
    '转动模型脚灯，真戏台上的光也会移动。',
    '抽板的灯号是弯月。把真舞台上带这个记号的门照亮。',
    '在戏箱正面拨动灯头。光落在右侧月门时，去真戏台拉铜环。',
  ],
  [
    '散场',
    '月门已经打开了。',
    '你可以继续端详戏箱，也可以重新开场。',
    '本幕已结束。',
  ],
]
function say(t, ms = 4300) {
  $('#message').textContent = t
  noticeUntil = performance.now() + ms
}
function sheet(k, title, body, buttons) {
  if ($('#sheet').open) $('#sheet').close()
  $('#sheet-kicker').textContent = k
  $('#sheet-title').textContent = title
  $('#sheet-text').textContent = body
  const area = $('#sheet-buttons')
  area.replaceChildren()
  buttons.forEach(([label, fn], i) => {
    const b = document.createElement('button')
    b.textContent = label
    if (!i) b.className = 'gold'
    b.onclick = () => {
      $('#sheet').close()
      fn?.()
    }
    area.append(b)
  })
  $('#sheet').showModal()
}
function soundLabel() {
  const b = $('#sound')
  b.textContent = '声音 · ' + (sound ? '开' : '关')
  b.setAttribute('aria-pressed', sound)
}
$('#sound').onclick = () => {
  sound = !sound
  if (sound) {
    audioOn()
    note(440, 0.21)
  }
  if (master) master.gain.value = sound ? 0.45 : 0
  try {
    localStorage.setItem(saveKey + '.sound', sound ? 'on' : 'off')
  } catch {}
  soundLabel()
}
soundLabel()
const actuators = {
  crank: {
    label: '幕帘手轮',
    node: openingCrank,
    at: [0, 0, 0.23],
    axis: '横向转动',
    v: () => state.crank,
  },
  weight: {
    label: '黄铜配重',
    node: lock,
    at: [0.56, 1.22, 0.31],
    axis: '向上提起',
    v: () => state.weight,
  },
  drawer: {
    label: '舞台抽板',
    node: drawer,
    at: [0, 0.51, 1.72],
    axis: '向外抽出',
    v: () => state.drawer,
  },
  side: {
    label: '观察侧窗',
    node: side,
    at: [0.47, 1.85, 0.19],
    axis: '',
    v: null,
  },
  lamp: {
    label: '脚灯',
    node: lampPivot,
    at: [0, 0.16, 0.03],
    axis: '',
    v: null,
  },
  dial: {
    label: '灯头转盘',
    node: lampPivot,
    at: [0, 0.14, 0.06],
    axis: '左右转动',
    v: () => state.aim / 2,
  },
  ring: {
    label: '月门铜环',
    node: door,
    at: [0.62, 1.55, 0.15],
    axis: '拉开',
    v: null,
  },
}
for (const [key, a] of Object.entries(actuators)) {
  const b = document.createElement('button')
  b.className = 'mark'
  b.dataset.key = key
  b.innerHTML = '<i aria-hidden="true"></i><span></span>'
  b.querySelector('span').textContent = a.label
  b.setAttribute('aria-label', a.label + (a.axis ? '，' + a.axis : ''))
  if (a.v) b.setAttribute('aria-describedby', 'message')
  $('#marks').append(b)
  a.el = b
}
function available(k) {
  if (!playing || changing) return false
  switch (k) {
    case 'crank':
      return state.view === 'front' && phase() === 0
    case 'drawer':
      return state.view === 'front' && phase() <= 2
    case 'side':
      return state.view === 'front' && phase() === 1
    case 'weight':
      return state.view === 'side' && state.crank >= 0.96
    case 'lamp':
      return state.view === 'front' && phase() === 3
    case 'dial':
      return state.view === 'front' && phase() === 4
    case 'ring':
      return (
        state.view === 'room' && state.lit && !state.ended && state.aim === 2
      )
  }
}
function refresh() {
  const p = phase()
  if (lastPhase !== p) {
    hintDepth = 0
    lastPhase = p
  }
  document.body.dataset.phase = p
  document.body.dataset.view = state.view
  $('#scene-name').textContent = state.ended
    ? '第一幕 · 散场'
    : '第一幕 · 最后一束光'
  $('#place').textContent = viewNames[state.view]
  for (const b of document.querySelectorAll('[data-view]:not(body)'))
    b.setAttribute('aria-pressed', b.dataset.view === state.view)
  for (const [key, a] of Object.entries(actuators)) {
    a.el.hidden = !available(key)
    a.el.title = a.label + (a.axis ? ' · ' + a.axis : '')
    if (a.v) a.el.dataset.position = String(Math.round(100 * a.v()))
  }
}
function goView(view) {
  if (changing || view === state.view) return
  changing = true
  hold = null
  dragScene = null
  $('#veil').classList.add('on')
  refresh()
  setTimeout(
    () => {
      state.view = view
      yaw = 0
      pitch = 0
      zoom = 1
      camSnap = true
      changing = false
      $('#veil').classList.remove('on')
      save()
      refresh()
      const p = phase()
      if (view === 'room')
        say(
          state.ended
            ? '月门后漏进了天光。'
            : state.lit
              ? '一束暖光落在布景门上。铜环要在灯下才看得清。'
              : '黑暗里，三扇布景门静静立着。',
        )
      else if (view === 'side')
        say(
          p === 0
            ? '卷幕鼓还压着配重的棘爪。'
            : p < 3
              ? '铜砣和锁销被同一根黄铜横梁连在一起。'
              : '抬起或放下配重，可以看清横梁的动作。',
        )
      else
        say(
          p === 2
            ? '铜把手松开了。'
            : p === 4
              ? '脚灯座上刻着月牙。左右拨动灯头，或点按换档。'
              : '拖动空白处环顾，轻点菱形可以拨动机关。',
        )
    },
    reduce ? 0 : 175,
  )
}
document.querySelectorAll('nav button').forEach(
  (b) =>
    (b.onclick = () => {
      audioOn()
      goView(b.dataset.view)
    }),
)
function ending() {
  if (state.ended || !available('ring')) return
  state.ended = true
  chime()
  save()
  refresh()
  say('铜环转开，门缝里落下了一线晨光。', 5500)
  endTimer = setTimeout(
    () =>
      sheet(
        '海镜剧院 · 第一幕完',
        '最后一束光',
        '月门后传来潮声。\n道具师在门背写着：「灯灭以后，总得有人把月亮送回去。」',
        [['留在剧场'], ['重新开场', restartConfirm]],
      ),
    reduce ? 250 : 1700,
  )
}
function setPart(k, value) {
  const p = phase(),
    old = state[k],
    previousAim = state.aim
  if (k === 'crank') {
    state.crank = clamp(value)
    if (state.crank >= 0.96) {
      state.crank = 1
      if (p === 0) {
        clack(-0.6)
        say('幕布收起。抽板后面响了一声。')
      }
    }
  }
  if (k === 'weight') {
    state.weight = clamp(value)
    if (state.weight >= 0.9) {
      state.weight = 1
      if (old < 0.9) {
        clack(0.72)
        say('咔。锁销脱开，正面的抽板滑出了一点。')
        state.drawer = Math.max(0.13, state.drawer)
      }
    } else if (old >= 0.9 && state.drawer <= 0.14) {
      state.drawer = 0.065
      say('销钉又落进了槽。')
    }
  }
  if (k === 'drawer') {
    if (p === 0 || (state.weight < 0.9 && state.drawer <= 0.16)) {
      state.drawer = clamp(value, 0, 0.066)
      if (old < 0.06 || !hold) {
        clack(0.5)
        say(
          p === 0
            ? '把手碰到了止挡。左侧手轮还能转动。'
            : '抽板只肯走一指宽。右壁里传来一声轻响。',
        )
      }
    } else {
      state.drawer = clamp(value, 0.13, 1)
      if (state.drawer >= 0.9) {
        state.drawer = 1
        clack()
        say('脚灯从暗格里露出来。旁边的铜牌上刻着一弯月。')
      }
    }
  }
  if (k === 'dial') {
    state.aim = clamp(Math.round(value), 0, 2)
    if (state.aim !== previousAim) {
      clack()
      say(
        '灯头停在第' +
          ['一', '二', '三'][state.aim] +
          '档。抬头看看光落在哪里。',
      )
    }
  }
  const tick = k + Math.floor((k === 'dial' ? state.aim : state[k]) * 12)
  if (tick !== lastTick) {
    lastTick = tick
    if (k === 'crank' || k === 'weight')
      note(
        k === 'crank' ? 240 : 320,
        0.036,
        0.034,
        k === 'weight' ? 0.65 : -0.55,
        'triangle',
      )
    if (k === 'drawer') note(94, 0.1, 0.036, 0, 'triangle')
  }
  refresh()
  save()
}
function activate(k, direction = 1) {
  if (!available(k)) return
  audioOn()
  switch (k) {
    case 'side':
      goView('side')
      break
    case 'lamp':
      state.lit = true
      chime()
      say('灯丝亮了。远处的戏台也被照亮了一角。')
      refresh()
      save()
      break
    case 'ring':
      ending()
      break
    case 'dial':
      setPart(k, (state.aim + direction + 3) % 3)
      break
    default:
      setPart(
        k,
        state[k] +
          direction * (k === 'crank' ? 0.26 : k === 'weight' ? 0.34 : 0.36),
      )
  }
}
const dragScale = () => clamp(Math.min(innerHeight, innerWidth) * 0.24, 75, 174)
for (const [k, a] of Object.entries(actuators)) {
  const b = a.el
  b.addEventListener('pointerdown', (e) => {
    if (hold || !available(k)) return
    e.preventDefault()
    audioOn()
    b.focus({ preventScroll: true })
    b.setPointerCapture(e.pointerId)
    hold = {
      k,
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      start: k === 'dial' ? state.aim : state[k],
      moved: false,
    }
    b.classList.add('live')
  })
  b.addEventListener('pointermove', (e) => {
    if (hold?.k !== k || e.pointerId !== hold.id || !a.v) return
    const dx = e.clientX - hold.x,
      dy = e.clientY - hold.y
    if (Math.hypot(dx, dy) < 5 && !hold.moved) return
    hold.moved = true
    if (!available(k)) return
    const delta = k === 'weight' ? -dy : k === 'drawer' ? dy : dx
    setPart(k, hold.start + (delta / dragScale()) * (k === 'dial' ? 2 : 1))
  })
  const release = (e) => {
    if (!hold || hold.k !== k || hold.id !== e.pointerId) return
    const click = !hold.moved && e.type === 'pointerup'
    hold = null
    b.classList.remove('live')
    if (click) activate(k)
  }
  b.addEventListener('pointerup', release)
  b.addEventListener('pointercancel', release)
  b.addEventListener('lostpointercapture', release)
  b.onclick = (e) => {
    if (e.detail === 0) activate(k)
  }
  b.onkeydown = (e) => {
    if (['ArrowUp', 'ArrowRight', 'ArrowLeft', 'ArrowDown'].includes(e.key)) {
      e.preventDefault()
      activate(k, ['ArrowUp', 'ArrowRight'].includes(e.key) ? 1 : -1)
    }
  }
}
$('#help').onclick = () =>
  sheet(
    '海镜剧院 · 后台须知',
    '把玩戏箱',
    '拖动空白处可稍稍绕看，滚轮可拉近。菱形标出能拿捏的部件，拖动机关或轻点几次都可以。\n\n键盘可用 Tab 选择部件，回车拨动，方向键微调。下方可切换观察位置。',
    [['继续观察'], ['重新开场', restartConfirm]],
  )
$('#hint').onclick = () => {
  const cue = cues[phase()]
  const d = Math.min(3, ++hintDepth)
  sheet('道具师的手记', '关于' + cue[0], cue[d], [
    ['收好手记'],
    ...(d < 3 ? [['再翻一页', () => $('#hint').click()]] : []),
  ])
}
function restartConfirm() {
  sheet(
    '海镜剧院 · 重新开场',
    '让机关归位？',
    '这会重置本幕在这台浏览器里的进度。',
    [
      ['继续当前进度'],
      [
        '重新开场',
        () => {
          clearTimeout(endTimer)
          state = { ...defaults }
          Object.assign(soft, {
            crank: 0,
            weight: 0,
            drawer: 0,
            aim: 0,
            door: 0,
          })
          start()
        },
      ],
    ],
  )
}
function start() {
  playing = true
  document.body.dataset.screen = 'play'
  yaw = 0
  pitch = 0
  zoom = 1
  camSnap = true
  audioOn()
  refresh()
  save()
  say(
    state.ended
      ? '你回到了已经亮起的戏台。'
      : phase() === 0
        ? '幕布半掩。左侧的手轮还留着指印。'
        : '戏箱还停在上次离开的位置。',
    5100,
  )
}
$('#start').textContent = stored
  ? state.ended
    ? '重访剧场　⟶'
    : '继续观察　⟶'
  : '进入后台　⟶'
$('#fresh').hidden = !stored
$('#fresh').onclick = restartConfirm
$('#start').onclick = start
canvas.onpointerdown = (e) => {
  if (!playing || changing || dragScene) return
  audioOn()
  dragScene = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch }
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove = (e) => {
  if (!dragScene || dragScene.id !== e.pointerId) return
  yaw = clamp(dragScene.yaw - (e.clientX - dragScene.x) * 0.003, -0.34, 0.34)
  pitch = clamp(
    dragScene.pitch + (e.clientY - dragScene.y) * 0.002,
    -0.12,
    0.21,
  )
}
canvas.onpointerup = canvas.onpointercancel = () => (dragScene = null)
canvas.addEventListener(
  'wheel',
  (e) => {
    if (!playing) return
    e.preventDefault()
    zoom = clamp(zoom + e.deltaY * 0.0006, 0.72, 1.24)
  },
  { passive: false },
)
const look = V(),
  wanted = V(),
  point = V(),
  project = V(),
  beamStart = V(40, 1.17, 1.42),
  beamEnd = V()
let w = 1,
  h = 1,
  lastTime = performance.now(),
  lastPose = '',
  lastLightPose = ''
function resize() {
  w = canvas.clientWidth
  h = canvas.clientHeight
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.65))
  renderer.setSize(w, h, false)
  camera.aspect = w / h
  camSnap = true
}
addEventListener('resize', resize)
resize()
function frame(now) {
  const dt = clamp((now - lastTime) / 1000, 0.002, 0.09)
  lastTime = now
  const blend = reduce ? 1 : 1 - Math.exp(-dt * 12)
  for (const k of ['crank', 'weight', 'drawer', 'aim', 'door'])
    soft[k] = T.MathUtils.lerp(
      soft[k],
      k === 'door' ? (state.ended ? 1 : 0) : state[k],
      blend,
    )
  const view = playing ? state.view : 'front',
    room = view === 'room',
    sideView = view === 'side',
    portrait = w / h < 0.91
  const fov = sideView ? 36 : room ? 39 : 35
  camera.fov = fov
  const factor = 2 * Math.tan((fov * Math.PI) / 360)
  let range,
    azimuth,
    elevation,
    shiftX = 0,
    shiftY = 0
  if (room) {
    point.set(40, 1.99, 0.03)
    range = Math.max(10.25, 8.7 / ((factor * w) / h))
    azimuth = -0.068
    elevation = 0.05
  } else if (sideView) {
    point.set(3.0, 1.32, 0.1)
    range = Math.max(3.8, 2.75 / ((factor * w) / h))
    azimuth = 1.4
    elevation = 0.16
  } else {
    point.set(0, 2.0, 0.08)
    azimuth = playing ? 0.23 : 0.33
    elevation = playing ? 0.235 : 0.22
    const share = !playing && !portrait ? 0.68 : 0.92
    range = Math.max(playing ? 8.75 : 9.3, 7.43 / (((factor * w) / h) * share))
    if (!playing) {
      shiftX = portrait ? 0 : -w * 0.145
      shiftY = portrait ? h * 0.17 : 0
    } else if (portrait) shiftY = h * 0.025
  }
  const idle = playing || reduce ? 0 : Math.sin(now * 0.00014) * 0.026
  azimuth += yaw + idle
  elevation += pitch
  range *= zoom
  wanted.set(
    point.x + Math.sin(azimuth) * Math.cos(elevation) * range,
    point.y + Math.sin(elevation) * range,
    point.z + Math.cos(azimuth) * Math.cos(elevation) * range,
  )
  camera.setViewOffset(w, h, shiftX, shiftY, w, h)
  camera.position.lerp(wanted, camSnap ? 1 : blend)
  look.lerp(point, camSnap ? 1 : blend)
  camera.lookAt(look)
  camera.updateMatrixWorld()
  camSnap = false
  model.visible = !room
  bench.visible = !room
  theatre.visible = room
  for (const o of [...drapes, ...roomDrapes])
    o.scale.x = 0.8 - 0.56 * soft.crank
  openingCrank.rotation.z = -soft.crank * Math.PI * 2.65
  lock.position.y = soft.weight * 0.43
  catchPlate.position.x = -Math.min(soft.drawer, 0.83) * 0.55
  ratchet.rotation.z = soft.weight * 2.27
  drawer.position.z = soft.drawer * 1.49
  const a = (soft.aim - 1) * 0.67
  lampPivot.rotation.y = -a
  stageLamp.rotation.y = -a
  door.rotation.y = -soft.door * 1.37
  lampLens.emissiveIntensity = state.lit ? 1.9 : 0
  beam.visible = halo.visible = room && state.lit
  modelGlow.visible = !room && state.lit
  if (state.lit) {
    const x = (soft.aim - 1) * 1.68
    modelGlow.position.x = x
    beamEnd.set(40 + x, 1.82, -0.38)
    halo.position.copy(beamEnd)
    halo.position.z += 0.011
    beamTo(beamStart, beamEnd)
    focusLight.position.set(room ? 40 + x : x, 1.76, room ? 0.23 : -0.25)
    focusLight.intensity = 1.1
  } else focusLight.intensity = 0
  const articulated = [
    view,
    soft.crank.toFixed(3),
    soft.weight.toFixed(3),
    soft.drawer.toFixed(3),
    soft.aim.toFixed(3),
    soft.door.toFixed(3),
  ].join('|')
  if (articulated !== lastLightPose) {
    mainLight.position.set((room ? 40 : 0) - 4, 8, 5)
    mainLight.target.position.set(room ? 40 : 0, 1.15, 0)
    renderer.shadowMap.needsUpdate = true
    lastLightPose = articulated
  }
  const pose = [
    articulated,
    w,
    h,
    playing,
    state.lit,
    paintedTex.version,
    camera.position.x.toFixed(3),
    camera.position.y.toFixed(3),
    camera.position.z.toFixed(3),
  ].join('|')
  if (pose !== lastPose) {
    renderer.render(scene, camera)
    lastPose = pose
  }
  for (const a of Object.values(actuators)) {
    if (a.el.hidden) continue
    project.set(...a.at)
    a.node.localToWorld(project)
    project.project(camera)
    a.el.style.left = (project.x * 0.5 + 0.5) * w + 'px'
    a.el.style.top = (0.5 - project.y * 0.5) * h + 'px'
  }
  if (noticeUntil && now > noticeUntil) {
    $('#message').textContent = ''
    noticeUntil = 0
  }
  frameId = requestAnimationFrame(frame)
}
refresh()
frameId = requestAnimationFrame(frame)
