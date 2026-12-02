const PLACES = {
  griddle: ['蟹堡王快闪摊', '比奇堡 · 港口特餐'],
  dock: ['栈桥码头', '出海与装备'],
  pond: ['海上网箱', '活鱼养殖'],
  garden: ['向阳菜园', '播种与收获'],
  kitchen: ['潮汀小馆', '今日菜单'],
  journal: ['经营手账', '图鉴与委托'],
}
function action(label, act, arg = '', options = {}) {
  const { disabled = false, style = '', pressed = null } = options
  return (
    '<button data-act="' +
    act +
    '" data-arg="' +
    arg +
    '"' +
    (disabled ? ' disabled' : '') +
    (style ? ' class="' + style + '"' : '') +
    (pressed === null ? '' : ' aria-pressed="' + pressed + '"') +
    '>' +
    label +
    '</button>'
  )
}
function row(title, detail, control = '') {
  return (
    '<div class="row"><div><h3>' +
    title +
    '</h3><small>' +
    detail +
    '</small></div>' +
    control +
    '</div>'
  )
}
function heading(t) {
  return '<h3 class="section-title">' + t + '</h3>'
}
function info(t) {
  return '<div class="info-line">' + t + '</div>'
}
function bagList(values, defs) {
  const a = Object.entries(defs).filter(([k]) => values[k] > 0)
  return a.length
    ? '<div class="inventory">' +
        a
          .map(([k, d]) => '<span>' + d.name + ' ×' + values[k] + '</span>')
          .join('') +
        '</div>'
    : '<p class="empty">暂时没有库存。</p>'
}
function mini(k, id, w, h, attr = '') {
  return (
    '<canvas data-preview="' +
    k +
    '" data-id="' +
    id +
    '" width="' +
    w +
    '" height="' +
    h +
    '" aria-hidden="true" ' +
    attr +
    '></canvas>'
  )
}
let audio = null,
  enabled = true,
  lastSavedLabel = ''
try {
  enabled = localStorage.getItem(KEY + '.audio') !== 'off'
} catch {}
function readyAudio() {
  if (!enabled) return
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)()
    if (audio.state === 'suspended') audio.resume().catch(() => {})
  } catch {}
}
function sound(freq = 490, len = 0.13, delay = 0, type = 'sine') {
  if (!enabled || !audio) return
  try {
    const a = audio.currentTime + delay,
      o = audio.createOscillator(),
      v = audio.createGain()
    o.type = type
    o.frequency.setValueAtTime(freq, a)
    o.frequency.exponentialRampToValueAtTime(freq * 0.91, a + len)
    v.gain.setValueAtTime(0.0001, a)
    v.gain.exponentialRampToValueAtTime(0.064, a + 0.012)
    v.gain.exponentialRampToValueAtTime(0.0001, a + len)
    o.connect(v)
    v.connect(audio.destination)
    o.start(a)
    o.stop(a + len + 0.01)
  } catch {}
}
function chirp() {
  sound(528, 0.13)
  sound(704, 0.24, 0.09)
}
function toast(t, ms = 3000) {
  $('#notice').textContent = t
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => ($('#notice').textContent = ''), ms)
}
function showDialog(k, title, body, buttons) {
  const d = $('#modal')
  if (d.open) d.close()
  keys.clear()
  pointer = null
  $('#modal-kicker').textContent = k
  $('#modal-title').textContent = title
  $('#modal-body').innerHTML = body
  $('#modal-buttons').replaceChildren()
  for (const [label, fn, cls] of buttons) {
    const b = document.createElement('button')
    b.textContent = label
    b.className = cls || ''
    b.onclick = () => {
      d.close()
      fn?.()
    }
    $('#modal-buttons').append(b)
  }
  d.showModal()
}
function setConflict() {
  if (conflict) return
  conflict = true
  keys.clear()
  showDialog(
    '存档 · 多窗口',
    '另一处更新了存档',
    '<p>本窗口已暂停，载入最新进度即可继续。也可以先单独导出本窗口的进度。</p>',
    [
      ['载入最新进度', () => location.reload(), 'primary'],
      [
        '导出本窗口',
        () => {
          downloadSave()
          location.reload()
        },
      ],
    ],
  )
}
$('#modal').addEventListener('cancel', (e) => {
  if (conflict) e.preventDefault()
})
addEventListener('storage', (e) => {
  if (e.key === KEY && e.newValue !== baseline) {
    if (active) setConflict()
    else {
      loadLocal()
      topbar()
    }
  }
})
function topbar() {
  $('#topstats').innerHTML = active
    ? '<span>第 ' +
      state.day +
      ' 天</span><span>·</span><b>' +
      state.coins +
      ' 贝</b>'
    : ''
  $('#sound').textContent = enabled ? '声 ♪' : '静音'
  $('#sound').setAttribute('aria-pressed', enabled)
  $('#play').textContent = hasSave
    ? state.dive
      ? '继续上次潜水'
      : state.bikini.stack.length || state.bikini.grill !== null
        ? '继续做蟹堡'
        : '回到第 ' + state.day + ' 天'
    : '开张营业'
  $('#save-top').textContent = saveIssue ? '存档 !' : '存档'
  $('#save-top').title = saveIssue || '本机自动存档与备份'
}
function show(pageName, locationName = '') {
  clearTimeout(noticeTimer)
  $('#notice').textContent = ''
  if (locationName !== 'kitchen') service = null
  page = pageName
  place = locationName
  $('#game').dataset.page = page
  $('#game').dataset.place = place
  $('#panel').hidden = page !== 'panel'
  $('#divehud').hidden = page !== 'dive'
  $('#fish-tag').hidden = true
  keys.clear()
  pointer = null
  if (page === 'panel') {
    $('#panel-title').textContent = PLACES[place][0]
    $('#kicker').textContent = PLACES[place][1]
    $('#panel-body').scrollTop = 0
    panel()
  }
  if (page === 'home') homeText()
  if (page !== 'dive') drawShore(performance.now() / 1000)
  topbar()
}
function homeText() {
  const dish = RECIPES[dailySpecial()]
  $('#daily-tip').textContent =
    (state.bikini.orders === 0
      ? '蟹堡王快闪开张 · 码头可去水母田'
      : '今日招牌 ' + dish.name) +
    '　·　剩余 ' +
    (2 - state.trips) +
    ' 航次'
}
const pins = [
  ['dock', '上船潜水', '⚓', 0.125, 0.59],
  ['pond', '海上网箱', '≈', 0.35, 0.83],
  ['garden', '向阳菜园', '✿', 0.865, 0.63],
  ['kitchen', '小馆出餐', '♨', 0.61, 0.45],
]
for (const [key, name, symbol, x, y] of pins) {
  const b = document.createElement('button')
  b.className = 'pin'
  b.dataset.act = 'place'
  b.dataset.arg = key
  b.dataset.x = x
  b.dataset.y = y
  b.innerHTML = '<strong aria-hidden="true">' + symbol + '</strong>' + name
  $('#pins').append(b)
  $('#mobile-nav').insertAdjacentHTML('beforeend', action(name, 'place', key))
}
function dock() {
  let s = info(
    '今日剩余 ' +
      (2 - state.trips) +
      ' 个航次。活鱼篓装满后仍可探索，返航会将本次渔获送进仓库。',
  )
  for (const [i, site] of SITES.entries()) {
    const locked = i === 1 && !state.gear.air
    s += row(
      site.name,
      locked
        ? '换一级气瓶后通航。'
        : '最深 ' +
            site.depth +
            ' 米 · ' +
            [
              '银梭常在缆绳旁结群。',
              '沉船附近有稀有鱼群。',
              '粉水母收起触须时，趁金色光圈轻网采酱。',
            ][i],
      action(locked ? '待开通' : '下潜', 'launch', i, {
        style: 'primary',
        disabled: locked || state.trips >= 2,
      }),
    )
  }
  s += heading('船具铺')
  for (const [k, e] of Object.entries(GEAR)) {
    const n = state.gear[k],
      price = e.cost[n]
    s += row(
      e.name + ' · ' + ['基础', '一级', '二级'][n],
      e.desc,
      action(n === 2 ? '已满级' : price + ' 贝升级', 'upgrade', k, {
        disabled: n === 2 || state.coins < price,
      }),
    )
  }
  return s
}
function garden() {
  let s = info('每个浇过水的夜晚生长一格。选择种子，再点空地播种。')
  s +=
    '<div class="seed-list">' +
    Object.entries(CROPS)
      .map(([k, c]) =>
        action(c.name + '种 ×' + state.seeds[k], 'seed', k, {
          style: 'seed-choice',
          pressed: seedChoice === k,
        }),
      )
      .join('') +
    '</div><div class="plots">'
  for (let i = 0; i < 6; i++) {
    const p = state.plots[i],
      c = p && CROPS[p.crop],
      ripe = p && p.age >= c.days
    s +=
      '<div class="plot">' +
      mini('plot', i, 120, 60) +
      '<h3>' +
      (p ? c.name : '空菜畦 ' + (i + 1)) +
      '</h3><small>' +
      (p
        ? ripe
          ? '已成熟 · ' + c.yield + ' 份'
          : p.age + '/' + c.days + ' 天 · ' + (p.water ? '湿润' : '待浇水')
        : CROPS[seedChoice].days + ' 晚成熟') +
      '</small>' +
      action(
        !p ? '播种' : ripe ? '采收' : p.water ? '已浇水' : '浇水',
        'plot',
        i,
        {
          disabled: !p ? !state.seeds[seedChoice] : p.water && !ripe,
          style: ripe ? 'primary' : '',
        },
      ) +
      '</div>'
  }
  s += '</div>'
  s += heading('补充种子')
  for (const [k, c] of Object.entries(CROPS))
    s += row(
      c.name + '种',
      c.days + ' 晚成熟，每畦收 ' + c.yield + ' 份。',
      action(c.price + ' 贝买 1 包', 'buyseed', k, {
        disabled: state.coins < c.price,
      }),
    )
  return s
}
function pond() {
  let s = info(
    '同种鱼至少两尾，投饵后隔夜繁育一尾。四尾以上繁育两尾，每箱最多八尾。每天补给两份饵。',
  )
  s += '<p>现有鱼饵 <b>' + state.feed + '</b> 份</p>'
  for (let i = 0; i < 3; i++) {
    const p = state.pens[i],
      choices = Object.entries(FISH).filter(([k]) => state.fish[k] > 0)
    s +=
      '<div class="pen"><h3>' +
      ['东', '南', '西'][i] +
      '网箱' +
      (p ? ' · ' + FISH[p.type].name : ' · 空箱') +
      '</h3>' +
      mini('pen', i, 245, 52, 'class="swimstrip"')
    if (!p) {
      s +=
        '<small>' +
        (choices.length
          ? '选一尾仓库里的活鱼做亲鱼。'
          : '先带活鱼回港，再放入这里。') +
        '</small>'
      if (choices.length)
        s +=
          '<div class="actions"><select aria-label="选择' +
          (i + 1) +
          '号网箱鱼种" id="stock-' +
          i +
          '">' +
          choices
            .map(
              ([k, f]) =>
                '<option value="' +
                k +
                '">' +
                f.name +
                ' ×' +
                state.fish[k] +
                '</option>',
            )
            .join('') +
          '</select>' +
          action('放入首尾', 'stock', i) +
          '</div>'
    } else {
      s +=
        '<small>' +
        p.count +
        ' / 8 尾　·　' +
        (p.count >= 8
          ? '网箱已满'
          : p.fed
            ? '已投饵'
            : p.count < 2
              ? '还需一尾同种亲鱼'
              : '可投饵繁育') +
        '</small><div class="actions">' +
        action('放入一尾', 'stock', i, {
          disabled: !state.fish[p.type] || p.count >= 8,
        }) +
        action('取回一尾', 'unstock', i) +
        action(p.fed ? '已投饵' : '投饵', 'feed', i, {
          disabled: p.fed || p.count < 2 || p.count >= 8 || state.feed < 1,
        }) +
        '</div>'
    }
    s += '</div>'
  }
  return (
    s +
    row(
      '饵料铺',
      '一包有三份鱼饵。',
      action('4 贝买一包', 'buyfeed', '', { disabled: state.coins < 4 }),
    )
  )
}
function kitchen() {
  let s = info(
    '今日已出餐 ' +
      state.servedToday +
      ' / ' +
      orderLimit() +
      ' 份。客人点到招牌菜会多付 8 贝。',
  )
  s += grillDoor()
  for (const [i, r] of RECIPES.entries()) {
    const f = eligibleFish(r),
      detail =
        r.fish === 'any'
          ? f
            ? '本份用 ' + FISH[f].name
            : '任一仓库鲜鱼'
          : '需 ' + FISH[r.fish].name
    s +=
      '<div class="row"><div class="recipe">' +
      mini('dish', i, 64, 42) +
      '<div><h3>' +
      r.name +
      (dailySpecial() === i ? '<span class="tag">招牌</span>' : '') +
      '</h3><small>' +
      detail +
      ' ×1' +
      (r.crop ? ' + ' + CROPS[r.crop].name + ' ×1' : '') +
      '</small></div></div>' +
      action(dishPrice(i) + ' 贝出餐', 'serve', i, {
        style: 'primary',
        disabled: !canServe(r),
      }) +
      '</div>'
  }
  return (
    s +
    heading('仓库里的鲜鱼') +
    bagList(state.fish, FISH) +
    heading('菜篮') +
    bagList(state.produce, CROPS)
  )
}
function journal() {
  let s = heading('渔社委托')
  GOALS.forEach(([k, n, title, reward], i) => {
    const done = state.claimed.includes(i),
      v = state.stats[k]
    s += row(
      title,
      '进度 ' + Math.min(n, v) + ' / ' + n + '　·　报酬 ' + reward + ' 贝',
      action(done ? '已领取' : '领取报酬', 'claim', i, {
        disabled: done || v < n,
      }),
    )
  })
  s += heading('海湾鱼谱')
  for (const [k, f] of Object.entries(FISH)) {
    const count = state.discover[k]
    s +=
      '<div class="row"><div class="recipe">' +
      mini('fish', 0, 72, 44, 'class="entryfish" data-kind="' + k + '"') +
      '<div><h3>' +
      f.name +
      '</h3><small>' +
      f.depth +
      '</small></div></div><small>' +
      (count ? '野获 ' + count + ' 尾' : '尚未带回') +
      '</small></div>'
  }
  return (
    s +
    heading('仓库') +
    bagList(state.fish, FISH) +
    bagList(state.produce, CROPS)
  )
}
function panel() {
  const b = $('#panel-body'),
    scroll = b.scrollTop
  b.innerHTML = { dock, pond, garden, kitchen, journal, griddle }[place]()
  b.scrollTop = scroll
  renderMini(performance.now() / 1000)
}
function persist() {
  const ok = store()
  topbar()
  if (!ok && saveIssue) toast(saveIssue, 4500)
  return ok
}
function updated(message) {
  persist()
  if (page === 'panel') panel()
  if (page === 'home') homeText()
  if (message) toast(message)
}
function newTrip(site) {
  if (
    state.dive ||
    state.trips >= 2 ||
    !SITES[site] ||
    (site === 1 && state.gear.air < 1)
  )
    return
  state.trips++
  const seed = new Uint32Array(1)
  crypto.getRandomValues(seed)
  state.dive = {
    site,
    seed: seed[0],
    x: 330,
    y: 172,
    air: airMax(),
    t: 0,
    face: 1,
    caught: [],
    pearls: [],
    sampled: [],
  }
  startDive()
  persist()
  toast(
    site === 2
      ? '点粉水母追踪。金圈亮起时，按 E 或点「轻网采酱」。'
      : '靠近鱼群再撒网。点一尾鱼可以跟着它游。',
    4400,
  )
  sound(340, 0.23)
}
function startDive() {
  jellyFollow = null
  jellyCooldown = -10
  school = population(state.dive)
  aim = null
  follows = null
  fx = []
  netEffect = null
  lastNet = -10
  lastStore = performance.now()
  show('dive')
  updateCamera()
  diveMeters()
}
function diveMeters() {
  const d = state.dive
  if (!d) return
  $('#jam-net').hidden = d.site !== 2
  $('#jam-net').disabled = d.t - jellyCooldown < 0.8
  $('#site-tag').textContent =
    SITES[d.site].name +
    (d.site === 2 ? ' · 酱 ' + d.sampled.length + ' 罐' : '')
  $('#depth').textContent =
    Math.round((d.y / WORLD.h) * SITES[d.site].depth) + ' m'
  $('#bag-count').textContent = '活鱼 ' + d.caught.length + ' / ' + bagMax()
  const oxygen = Math.ceil(d.air)
  $('#air-text').textContent = oxygen + ' s'
  $('#air-bar').style.width = clamp((d.air / airMax()) * 100, 0, 100) + '%'
  $('#air-bar').style.background = oxygen < 20 ? '#ff9b68' : '#a8e8b7'
  $('#net').textContent = '撒网'
  $('#net').disabled = d.t - lastNet < 0.65
}
function catchNet() {
  const d = state.dive
  if (!d || page !== 'dive' || d.t - lastNet < 0.65 || $('#modal').open) return
  lastNet = d.t
  netEffect = { x: d.x, y: d.y, time: performance.now() }
  sound(260, 0.12, 0, 'triangle')
  let treasure = false
  pearlSites.forEach((p, i) => {
    if (
      !d.pearls.includes(i) &&
      Math.hypot(p.x - d.x, p.y - d.y) <= netRange()
    ) {
      d.pearls.push(i)
      treasure = true
      fx.push({ ...p, label: '珍珠 +8 贝', time: performance.now() })
    }
  })
  if (d.caught.length >= bagMax()) {
    toast(treasure ? '珍珠已收好。鱼篓已满。' : '鱼篓已满，可以返航了。')
    if (treasure) persist()
    return
  }
  const near = school
    .filter((f) => !d.caught.includes(f.id))
    .map((f) => {
      const p = fishPosition(f, d.t)
      return { f, p, dist: Math.hypot(p.x - d.x, p.y - d.y) }
    })
    .filter((it) => it.dist <= netRange())
    .sort((a, b) =>
      a.f.id === follows ? -1 : b.f.id === follows ? 1 : a.dist - b.dist,
    )
  if (near.length) {
    const { f, p } = near[0]
    d.caught.push(f.id)
    fx.push({ ...p, label: FISH[f.type].name + ' +1', time: performance.now() })
    if (follows === f.id) {
      follows = null
      aim = null
    }
    chirp()
    persist()
    toast('入篓 · ' + FISH[f.type].name, 1400)
  } else if (treasure) {
    chirp()
    persist()
    toast('找到一颗珍珠，返航后可换 8 贝。')
  } else toast('网空了，再靠近一点。', 1300)
  diveMeters()
}
function land(rescue = false) {
  const d = state.dive
  if (!d) return
  const kept = d.caught.slice()
  let missing = ''
  if (rescue && kept.length) missing = FISH[school[kept.pop()].type].name
  const harvest = zeros(FISH)
  for (const id of kept) {
    const k = school[id].type
    harvest[k]++
    state.fish[k]++
    state.discover[k]++
  }
  const jars = d.sampled.length
  state.bikini.jars += jars
  state.stats.caught += kept.length
  state.coins += d.pearls.length * 8
  const site = SITES[d.site].name,
    pearl = d.pearls.length
  state.dive = null
  aim = null
  follows = null
  show('home')
  persist()
  chirp()
  showDialog(
    '航次结算 · ' + site,
    rescue ? '救援艇接你回港' : '这一趟的渔获',
    '<p>' +
      (rescue
        ? missing
          ? '氧气用尽，转移时一尾' + missing + '游走了。'
          : '氧气用尽，救援艇接你回到码头。'
        : '活鱼已经进仓，可以放进网箱，也可以送到小馆。') +
      '</p><div class="receipt">' +
      '活鱼 · ' +
      ledgerText(harvest, FISH) +
      (jars ? '<br>水母酱 ' + jars + ' 罐 · 已入库' : '') +
      (pearl ? '<br>珍珠 ' + pearl + ' 颗 · 收入 ' + pearl * 8 + ' 贝' : '') +
      '</div>',
    [
      ['回到港口', null, 'primary'],
      jars
        ? ['去做蟹堡', () => show('panel', 'griddle')]
        : ['去海上网箱', () => show('panel', 'pond')],
    ],
  )
}
function askAscent() {
  if (!state.dive) return
  showDialog(
    '航次 · 返港',
    '收网回家？',
    '<p>已有 ' +
      state.dive.caught.length +
      ' 尾鱼' +
      (state.dive.site === 2
        ? '、' + state.dive.sampled.length + ' 罐水母酱'
        : '') +
      '。这趟收获将随船回港。</p>',
    [['带渔获返航', () => land(false), 'primary'], ['继续潜水']],
  )
}
function endDay() {
  showDialog(
    '海岛日历 · 第 ' + state.day + ' 天',
    '今天歇业？',
    '<p>尚余 ' +
      (2 - state.trips) +
      ' 个航次和 ' +
      (6 - state.servedToday) +
      ' 份出餐机会。过夜后，湿润菜畦会生长，投过饵的网箱会繁育。</p>',
    [
      [
        '歇业过夜',
        () => {
          const { ready, grown } = overnight()
          show('home')
          persist()
          chirp()
          showDialog(
            '清湾群岛 · 晨间记录',
            '第 ' + state.day + ' 天，开门了',
            '<div class="receipt">成熟菜畦　' +
              ready +
              ' 块<br>网箱新鱼　' +
              grown +
              ' 尾<br>码头补给　鱼饵 ×2</div>',
            [['开始今天', null, 'primary']],
          )
        },
        'primary',
      ],
      ['再等等'],
    ],
  )
}
function savePanel() {
  const age = saveTime
    ? new Date(saveTime).toLocaleString('zh-CN', { hour12: false })
    : '尚未开张'
  const d = state.dive
  const body =
    '<p>最近保存　' +
    age +
    '</p><div class="receipt">第 ' +
    state.day +
    ' 天　·　' +
    state.coins +
    ' 贝<br>' +
    (d
      ? '航次中 · ' + SITES[d.site].name + ' · 活鱼 ' + d.caught.length + ' 尾'
      : '停泊在潮汀港') +
    '</div><p>经营操作后自动保存。潜水时每两秒记录位置、氧气和鱼篓。导出文件可以换浏览器或设备接着玩。</p>' +
    (saveIssue ? '<p>' + saveIssue + '</p>' : '')
  const buttons = []
  if (active)
    buttons.push([
      '立即保存',
      () => {
        if (persist()) toast('已保存当前进度。')
      },
      'primary',
    ])
  if (active || hasSave) buttons.push(['导出备份', downloadSave])
  buttons.push(['导入备份', () => $('#import-file').click()], ['返回游戏'])
  showDialog('潮汀小馆 · 航海存档', '我的存档', body, buttons)
}
function downloadSave() {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(record(), null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = '潮汀小馆-第' + state.day + '天.json'
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  toast('存档备份已生成。')
}
$('#import-file').onchange = async (e) => {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  try {
    if (file.size > 250000) throw Error('档案过大')
    const imported = readRecord(await file.text())
    const s = imported.state
    showDialog(
      '航海存档 · 导入',
      '载入这份进度？',
      '<p>档案记录了第 ' +
        s.day +
        ' 天、' +
        s.coins +
        ' 贝' +
        (s.dive ? '，还有一次进行中的潜水' : '') +
        '。确认后会替换此浏览器的当前进度。</p>',
      [
        [
          '载入备份',
          () => {
            active = true
            state = s
            if (state.dive) startDive()
            else if (state.bikini.grill !== null || state.bikini.stack.length)
              show('panel', 'griddle')
            else show('home')
            updated('已载入备份。')
          },
          'primary',
        ],
        ['取消'],
      ],
    )
  } catch {
    showDialog(
      '航海存档 · 导入',
      '无法读取这份文件',
      '<p>请选择《潮汀小馆》导出的完整 JSON 存档。当前游戏进度已保留。</p>',
      [['收好', null, 'primary']],
    )
  }
}
function guardedAction(act, arg) {
  if (conflict) return
  if (act === 'sound') {
    enabled = !enabled
    try {
      localStorage.setItem(KEY + '.audio', enabled ? 'on' : 'off')
    } catch {}
    readyAudio()
    topbar()
    sound()
    return
  }
  readyAudio()
  if (act === 'saves') {
    if (active) persist()
    if (!conflict) savePanel()
    return
  }
  if (act === 'play') {
    if (active) return
    active = true
    if (state.dive) startDive()
    else if (state.bikini.grill !== null || state.bikini.stack.length)
      show('panel', 'griddle')
    else show('home')
    persist()
    if (recovered) toast('已尝试恢复可用进度，请在存档中导出备份。', 4500)
    else if (state.trips === 0 && state.day === 1)
      toast('点码头开始第一趟潜水，也可以先去菜园播种。', 3800)
    return
  }
  if (!active) return
  if (act === 'home' && page === 'panel') {
    show('home')
    return
  }
  if (act === 'journal' && page === 'home') {
    show('panel', 'journal')
    return
  }
  if (act === 'place' && page === 'home' && Object.hasOwn(PLACES, arg)) {
    show('panel', arg)
    return
  }
  if (act === 'sleep' && page === 'home') {
    endDay()
    return
  }
  if (act === 'ascent' && page === 'dive') {
    askAscent()
    return
  }
  if (act === 'sample' && page === 'dive') {
    sampleJelly()
    return
  }
  if (act === 'net' && page === 'dive') {
    catchNet()
    return
  }
  if (page !== 'panel') return
  if (act === 'griddle' && place === 'kitchen') {
    show('panel', 'griddle')
    return
  }
  if (place === 'griddle') {
    if (act === 'menu') {
      show('panel', 'kitchen')
      return
    }
    griddleAction(act, arg)
    return
  }
  const i = Number(arg)
  if (place === 'dock') {
    if (act === 'launch') return newTrip(i)
    if (act === 'upgrade' && known(GEAR, arg)) {
      const n = state.gear[arg],
        price = GEAR[arg].cost[n]
      if (n < 2 && state.coins >= price) {
        state.coins -= price
        state.gear[arg]++
        chirp()
        updated(
          GEAR[arg].name +
            '已升级。' +
            (arg === 'air' && n === 0 ? '沉舟湾已开通。' : ''),
        )
      }
    }
    return
  }
  if (place === 'garden') {
    if (act === 'seed' && known(CROPS, arg)) {
      seedChoice = arg
      panel()
      return
    }
    if (
      act === 'buyseed' &&
      known(CROPS, arg) &&
      state.coins >= CROPS[arg].price
    ) {
      state.coins -= CROPS[arg].price
      state.seeds[arg]++
      updated('买到一包' + CROPS[arg].name + '种子。')
      return
    }
    if (act === 'plot' && whole(i, 0, 5)) {
      const p = state.plots[i]
      if (!p) {
        if (state.seeds[seedChoice] < 1) return
        state.seeds[seedChoice]--
        state.plots[i] = { crop: seedChoice, age: 0, water: false }
        sound(380)
        updated('种好了，记得给这畦浇水。')
      } else if (p.age >= CROPS[p.crop].days) {
        const c = CROPS[p.crop]
        state.produce[p.crop] += c.yield
        state.stats.harvested += c.yield
        state.plots[i] = null
        chirp()
        updated('收获' + c.name + ' ×' + c.yield + '。')
      } else if (!p.water) {
        p.water = true
        sound(590, 0.19)
        updated('这块菜畦浇透了。')
      }
    }
    return
  }
  if (place === 'pond') {
    if (act === 'buyfeed' && state.coins >= 4) {
      state.coins -= 4
      state.feed += 3
      updated('收到三份鱼饵。')
      return
    }
    if (!whole(i, 0, 2)) return
    const p = state.pens[i]
    if (act === 'stock') {
      const k = p?.type || $('#stock-' + i)?.value
      if (!known(FISH, k) || state.fish[k] < 1 || p?.count >= 8) return
      state.fish[k]--
      if (p) p.count++
      else state.pens[i] = { type: k, count: 1, fed: false }
      updated('放入一尾' + FISH[k].name + '。')
    }
    if (act === 'unstock' && p) {
      state.fish[p.type]++
      p.count--
      if (!p.count) state.pens[i] = null
      updated('一尾活鱼已送回仓库。')
    }
    if (
      act === 'feed' &&
      p &&
      !p.fed &&
      p.count >= 2 &&
      p.count < 8 &&
      state.feed > 0
    ) {
      p.fed = true
      state.feed--
      sound(480)
      updated('已投饵，过夜后看新鱼。')
    }
    return
  }
  if (
    place === 'kitchen' &&
    act === 'serve' &&
    RECIPES[i] &&
    canServe(RECIPES[i])
  ) {
    const r = RECIPES[i]
    state.fish[eligibleFish(r)]--
    if (r.crop) state.produce[r.crop]--
    state.coins += dishPrice(i)
    state.servedToday++
    state.stats.served++
    service = { dish: i, time: performance.now() }
    chirp()
    updated(r.name + '上桌，收入 ' + dishPrice(i) + ' 贝。')
    return
  }
  if (
    place === 'journal' &&
    act === 'claim' &&
    GOALS[i] &&
    !state.claimed.includes(i)
  ) {
    const [k, need, , reward] = GOALS[i]
    if (state.stats[k] >= need) {
      state.claimed.push(i)
      state.coins += reward
      chirp()
      updated('委托结清，收到 ' + reward + ' 贝。')
    }
  }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-act]')
  if (b && !b.disabled) guardedAction(b.dataset.act, b.dataset.arg)
})
function pointTo(e, selectFish) {
  const r = sea.getBoundingClientRect(),
    wp = waterPoint(e.clientX - r.left, e.clientY - r.top)
  let best = null,
    dist = 44 / camera.z + 13
  if (selectFish)
    for (const f of school) {
      if (state.dive.caught.includes(f.id)) continue
      const p = fishPosition(f, state.dive.t),
        dd = Math.hypot(wp.x - p.x, wp.y - p.y)
      if (dd < dist) {
        best = f
        dist = dd
      }
    }
  const jelly =
    selectFish && state.dive.site === 2
      ? nearestJelly(state.dive, wp.x, wp.y, dist)
      : null
  jellyFollow = jelly?.id ?? null
  follows = jelly ? null : (best?.id ?? null)
  aim = { x: clamp(wp.x, 45, WORLD.w - 45), y: clamp(wp.y, 53, WORLD.h - 43) }
}
sea.onpointerdown = (e) => {
  if (page !== 'dive' || $('#modal').open) return
  readyAudio()
  pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }
  sea.setPointerCapture(e.pointerId)
  pointTo(e, true)
}
sea.onpointermove = (e) => {
  if (
    pointer?.id === e.pointerId &&
    Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) > 8
  )
    pointTo(e, false)
}
sea.onpointerup = sea.onpointercancel = () => (pointer = null)
const dirs = [
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
]
document.addEventListener('keydown', (e) => {
  if (page !== 'dive' || $('#modal').open || conflict) return
  if (dirs.includes(e.code)) {
    e.preventDefault()
    jellyFollow = null
    keys.add(e.code)
    aim = null
    follows = null
  } else if (e.code === 'KeyE' && !e.repeat) {
    e.preventDefault()
    readyAudio()
    sampleJelly()
  } else if (
    e.code === 'Space' &&
    !e.repeat &&
    !e.target.closest('button:focus-visible')
  ) {
    e.preventDefault()
    readyAudio()
    catchNet()
  }
})
document.addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  keys.clear()
  pointer = null
  if (active && !conflict) store()
})
document.addEventListener('visibilitychange', () => {
  lastStep = performance.now()
  if (document.hidden) {
    keys.clear()
    pointer = null
    if (active && !conflict) store()
  }
})
addEventListener('pagehide', () => {
  if (active && !conflict) store()
})
function step(dt, now) {
  const d = state.dive
  if (!d) return
  d.t += dt
  d.air = Math.max(0, d.air - dt * (0.9 + (0.22 * d.y) / WORLD.h))
  if (d.air <= 0) {
    land(true)
    return
  }
  let dx = 0,
    dy = 0
  if (keys.has('ArrowLeft') || keys.has('KeyA')) dx--
  if (keys.has('ArrowRight') || keys.has('KeyD')) dx++
  if (keys.has('ArrowUp') || keys.has('KeyW')) dy--
  if (keys.has('ArrowDown') || keys.has('KeyS')) dy++
  if (jellyFollow !== null) aim = jellyAt(jellyFollow, d)
  if (follows !== null) {
    const f = school[follows]
    if (f && !d.caught.includes(f.id)) aim = fishPosition(f, d.t)
    else {
      follows = null
      aim = null
    }
  }
  if (aim && !dx && !dy) {
    const ax = aim.x - d.x,
      ay = aim.y - d.y,
      dist = Math.hypot(ax, ay)
    if (dist > (follows === null && jellyFollow === null ? 3 : 29)) {
      const speed = Math.min(1, dist / Math.max(1, dt * 187))
      dx = (ax / dist) * speed
      dy = (ay / dist) * speed
    } else if (follows === null && jellyFollow === null) aim = null
  }
  const norm = Math.max(1, Math.hypot(dx, dy))
  d.x = clamp(d.x + (187 * dt * dx) / norm, 40, WORLD.w - 40)
  d.y = clamp(d.y + (187 * dt * dy) / norm, 45, WORLD.h - 42)
  if (Math.abs(dx) > 0.08) d.face = dx >= 0 ? 1 : -1
  if (now - lastStore >= 2000) {
    lastStore = now
    store()
    if (saveIssue && saveIssue !== lastSavedLabel) {
      lastSavedLabel = saveIssue
      toast(saveIssue)
    }
    topbar()
  }
}
function updateTargetLabel() {
  const d = state.dive
  if (!d) return
  const label = $('#fish-tag')
  if (d.site === 2) {
    const jelly =
      jellyFollow === null
        ? nearestJelly(d, d.x, d.y, netRange())
        : jellyAt(jellyFollow, d)
    if (jelly) {
      const near = Math.hypot(jelly.x - d.x, jelly.y - d.y) <= netRange()
      label.hidden = false
      label.textContent =
        '粉水母 · ' +
        (!near ? '追踪中' : jelly.safe ? '金圈 · 可采酱' : '蓝电 · 等一等')
      label.style.left =
        clamp((jelly.x - camera.x) * camera.z, 65, sw - 65) + 'px'
      label.style.top =
        clamp((jelly.y - camera.y - 27) * camera.z, 65, sh - 45) + 'px'
      return
    }
  }
  let nearest = null,
    min = netRange()
  for (const f of school) {
    if (d.caught.includes(f.id)) continue
    const p = fishPosition(f, d.t),
      dist = Math.hypot(p.x - d.x, p.y - d.y)
    if (f.id === follows) {
      nearest = { f, p, dist }
      break
    }
    if (dist < min) {
      min = dist
      nearest = { f, p, dist }
    }
  }
  if (!nearest) {
    label.hidden = true
    return
  }
  label.hidden = false
  label.textContent =
    FISH[nearest.f.type].name +
    ' · ' +
    (nearest.dist <= netRange() ? '可撒网' : '追踪中')
  label.style.left =
    clamp((nearest.p.x - camera.x) * camera.z, 60, sw - 60) + 'px'
  label.style.top =
    clamp((nearest.p.y - camera.y - 25) * camera.z, 64, sh - 47) + 'px'
}
function loop(now) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.12, Math.max(0, (now - lastStep) / 1000))
  lastStep = now
  if (document.hidden) return
  if (page === 'dive' && !$('#modal').open && !conflict) step(dt, now)
  if (
    page === 'panel' &&
    place === 'griddle' &&
    state.bikini.grill !== null &&
    !$('#modal').open &&
    !conflict
  ) {
    grillTick(dt)
    if (now - lastStore > 2000) {
      store()
      lastStore = now
    }
  }
  const cooking = page === 'panel' && place === 'griddle' && state.bikini.grill !== null
  const interval = page === 'dive' ? 1000 / 52 : cooking ? 1000 / 30 : reduceMotion ? 550 : 1000 / 16
  if (now - lastPaint < interval) return
  lastPaint = now
  if (page === 'dive') {
    reef(now / 1000)
    diveMeters()
    updateTargetLabel()
  } else {
    drawShore(reduceMotion ? 0 : now / 1000)
    renderMini(reduceMotion ? 0 : now / 1000)
  }
}
loadLocal()
makeBadges()
topbar()
requestAnimationFrame(loop)
