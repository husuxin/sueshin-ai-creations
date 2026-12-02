// Fan-event cooking station. Ingredients are charged only when an order is accepted.
const PARTS = {
  bottom: '底包',
  patty: '蔬菜饼',
  golden: '金边蔬菜饼',
  jam: '水母酱',
  tomato: '番茄片',
  onion: '青葱圈',
  top: '上盖',
}
const TICKETS = [
  {
    guest: '海绵宝宝',
    portrait: 0,
    name: '开张试味堡',
    line: '我负责递铲子，你来给第一块菜饼翻面！',
    jars: 1,
    crops: { radish: 1 },
    price: 46,
    layers: ['bottom', 'patty', 'jam', 'top'],
  },
  {
    guest: '派大星',
    portrait: 1,
    name: '双份水母酱堡',
    line: '要是酱在菜饼上面和下面各有一层，我从哪边咬都有酱！',
    jars: 2,
    crops: { radish: 1, tomato: 1 },
    price: 74,
    layers: ['bottom', 'jam', 'patty', 'tomato', 'jam', 'top'],
  },
  {
    guest: '章鱼哥',
    portrait: 2,
    name: '演出前的青葱堡',
    line: '青葱放菜饼下面。等我吹完这一小节，就来取。',
    jars: 1,
    crops: { radish: 1, onion: 1 },
    price: 65,
    layers: ['bottom', 'onion', 'patty', 'jam', 'top'],
  },
]
function currentTicket() {
  return TICKETS[state.bikini.orders % TICKETS.length]
}
function inStock(ticket) {
  return (
    state.bikini.jars >= ticket.jars &&
    Object.entries(ticket.crops).every(([k, n]) => state.produce[k] >= n)
  )
}
function guestPic(i) {
  return '<div class="portrait portrait-' + i + '" aria-hidden="true"></div>'
}
function grillDoor() {
  const ticket = currentTicket()
  return (
    '<div class="guest-card">' +
    guestPic(ticket.portrait) +
    '<div><small>比奇堡 · 驻港快闪</small><h3>蟹堡王煎台</h3><p>' +
    ticket.guest +
    '的单 · ' +
    ticket.name +
    '</p></div>' +
    action('去煎台', 'griddle') +
    '</div>'
  )
}
function ticketNeeds(ticket) {
  const b = state.bikini
  return [
    '水母酱 ' + b.jars + '/' + ticket.jars,
    ...Object.entries(ticket.crops).map(
      ([k, n]) => CROPS[k].name + ' ' + state.produce[k] + '/' + n,
    ),
  ].join('　')
}
function griddle() {
  const b = state.bikini,
    ticket = currentTicket()
  let html =
    '<div class="guest-card">' +
    guestPic(ticket.portrait) +
    '<div><small>手写餐单 ' +
    String(b.orders + 1).padStart(3, '0') +
    '　·　' +
    ticket.guest +
    '</small><h3>' +
    ticket.name +
    '</h3><p>' +
    ticket.line +
    '</p></div></div>'
  html +=
    '<div class="order-slip"><small>从下往上叠</small><strong>' +
    ticket.layers.map((k) => PARTS[k]).join(' → ') +
    '</strong><small>' +
    ticketNeeds(ticket) +
    '　·　交单时扣料</small></div>'
  html +=
    '<div class="burger-view"><canvas id="burger-art" width="380" height="156" aria-label="当前蟹堡层次"></canvas><span>' +
    (b.stack.length ? b.stack.map((k) => PARTS[k]).join(' · ') : '空餐盘') +
    '</span></div>'
  if (b.grill !== null) {
    html +=
      '<div class="cookbox"><p>煎饼火候 <b id="heat-label"></b></p><div class="heat-track"><i id="heat-cursor"></i></div><div class="actions">' +
      action('翻面起锅', 'lift', '', { style: 'primary' }) +
      action('收起煎铲', 'stopgrill') +
      '</div></div>'
  } else {
    html +=
      '<div class="layers">' +
      ['bottom', 'patty', 'jam', 'tomato', 'onion', 'top']
        .map((k) =>
          action(k === 'patty' ? '煎蔬菜饼' : PARTS[k], 'layer', k, {
            disabled: b.stack.length >= 6,
          }),
        )
        .join('') +
      '</div>'
  }
  html +=
    '<div class="actions">' +
    action('递给客人 · ' + ticket.price + ' 贝', 'deliver', '', {
      style: 'primary',
      disabled:
        b.grill !== null ||
        !b.stack.length ||
        !inStock(ticket) ||
        state.servedToday >= orderLimit(),
    }) +
    action('撤下一层', 'undo', '', {
      disabled: b.grill !== null || !b.stack.length,
    }) +
    '</div>'
  if (!inStock(ticket))
    html +=
      '<p class="fine">缺的蔬菜可在菜园收获，水母酱从水母田返航后入库。</p>'
  if (state.servedToday >= orderLimit())
    html += '<p class="fine">今天的餐位已满，这张单子可以留到明天。</p>'
  html +=
    '<div class="boss-note">' +
    guestPic(3) +
    '<p><b>蟹老板的账本</b><br>已交 ' +
    b.orders +
    ' 单 · 菜饼煎出金边另加 6 贝。</p></div>' +
    action('回普通菜单', 'menu')
  return html
}
function grillHeat() {
  const p = state.bikini.grill ?? 0
  return 1 - Math.abs(1 - p)
}
function grillTick(dt) {
  const b = state.bikini
  if (b.grill === null) return
  b.grill = (b.grill + dt * 0.55) % 2
}
function griddleAction(act, arg) {
  const b = state.bikini,
    t = currentTicket()
  if (
    act === 'layer' &&
    known(PARTS, arg) &&
    arg !== 'golden' &&
    b.grill === null &&
    b.stack.length < 6
  ) {
    if (arg === 'patty') {
      b.grill = 0
      updated('等指针进金色区，点「翻面起锅」。')
    } else {
      b.stack.push(arg)
      sound(400 + b.stack.length * 35)
      updated()
    }
    return
  }
  if (act === 'stopgrill' && b.grill !== null) {
    b.grill = null
    updated()
    return
  }
  if (act === 'lift' && b.grill !== null && b.stack.length < 6) {
    const h = grillHeat()
    if (h < 0.32) {
      toast('还没定型，等指针再往右一点。')
      return
    }
    const gold = h >= 0.55 && h <= 0.8
    b.stack.push(gold ? 'golden' : 'patty')
    b.grill = null
    sound(gold ? 755 : 470)
    updated(gold ? '边缘焦香，金边菜饼出锅。' : '菜饼熟了，放到餐盘上。')
    return
  }
  if (act === 'undo' && b.grill === null && b.stack.length) {
    b.stack.pop()
    updated()
    return
  }
  if (
    act === 'deliver' &&
    b.grill === null &&
    inStock(t) &&
    state.servedToday < orderLimit()
  ) {
    const actual = b.stack.map((k) => (k === 'golden' ? 'patty' : k))
    const mismatch = t.layers.findIndex((k, i) => actual[i] !== k)
    if (mismatch !== -1 || actual.length !== t.layers.length) {
      toast(
        mismatch < 0
          ? '多叠了一层，看看餐单。'
          : '餐单第 ' +
              (mismatch + 1) +
              ' 层需要' +
              PARTS[t.layers[mismatch]] +
              '。',
      )
      return
    }
    const tip = b.stack.includes('golden') ? 6 : 0
    b.jars -= t.jars
    for (const [k, n] of Object.entries(t.crops)) state.produce[k] -= n
    state.coins += t.price + tip
    state.servedToday++
    state.stats.served++
    b.orders++
    b.stack = []
    updated()
    chirp()
    showDialog(
      '蟹堡王 · 取餐铃',
      t.guest + '收到了蟹堡',
      '<div class="guest-card">' +
        guestPic(t.portrait) +
        '<div><h3>' +
        t.name +
        '</h3><p>' +
        [
          '连港口的风里都有水母酱的味道了！',
          '这次我从两边都咬了一口。',
          '好，下一首就叫《青葱小调》。',
        ][t.portrait] +
        '</p></div></div><div class="receipt">蟹老板结账　' +
        t.price +
        ' 贝' +
        (tip ? '　＋ 金边小费 6 贝' : '') +
        '</div>',
      [['收下餐票', null, 'primary']],
    )
  }
}
function drawBurger() {
  const c = $('#burger-art')
  if (!c) return
  const ctx = c.getContext('2d'),
    b = state.bikini
  ctx.clearRect(0, 0, 380, 156)
  ctx.save()
  ctx.translate(190, 137)
  ellipse(ctx, 0, 6, 93, 10, '#a88d68')
  ellipse(ctx, 0, 2, 93, 10, '#f9ecd6')
  ellipse(ctx, 0, 0, 80, 6, '#a5b2a5')
  b.stack.forEach((k, i) => {
    const y = -i * 16 - 6
    ctx.save()
    ctx.translate(0, y)
    if (k === 'top') {
      ctx.fillStyle = '#daa34c'
      ctx.beginPath()
      ctx.moveTo(-59, 0)
      ctx.bezierCurveTo(-54, -40, 54, -40, 59, 0)
      ctx.quadraticCurveTo(0, 14, -59, 0)
      ctx.fill()
      for (let j = 0; j < 10; j++)
        ellipse(
          ctx,
          ((j % 5) - 2) * 15 + (j > 4 ? 3 : 0),
          -8 - Math.floor(j / 5) * 10 - Math.sin(j % 5) * 2,
          2.5,
          1,
          '#fff0ba',
          j * 0.4,
        )
    } else if (k === 'onion') {
      for (let j = -2; j <= 2; j++) {
        ctx.strokeStyle = '#80a256'
        ctx.lineWidth = 4
        ctx.beginPath()
        ctx.ellipse(j * 18, -1 + (j % 2) * 2, 16, 5, j * 0.08, 0, Math.PI * 2)
        ctx.stroke()
      }
    } else {
      const tones = {
        bottom: ['#b87842', '#e9b767'],
        patty: ['#704e3c', '#ae774d'],
        golden: ['#984e2c', '#df9e42'],
        jam: ['#a23e77', '#de6cab'],
        tomato: ['#a34836', '#e96d43'],
      }[k]
      ellipse(ctx, 0, 3, 58, 9, tones[0])
      ellipse(ctx, 0, -1, 58, 9, tones[1])
      if (k === 'jam') {
        ellipse(ctx, -27, 5, 6, 6, tones[1])
        ellipse(ctx, 21, 5, 4, 4, tones[1])
      }
      if (k === 'golden' || k === 'patty')
        for (let j = 0; j < 7; j++)
          ellipse(ctx, (j - 3) * 12, -2 + Math.sin(j) * 2, 2.5, 1, '#75553c')
    }
    ctx.restore()
  })
  ctx.restore()
  if (b.grill !== null) {
    const h = grillHeat(),
      cursor = $('#heat-cursor'),
      label = $('#heat-label')
    if (cursor) {
      cursor.style.left = h * 100 + '%'
      label.textContent =
        h < 0.32 ? '未定型' : h >= 0.55 && h <= 0.8 ? '金边 · 现在翻面' : '已熟'
    }
  }
}
// Jellyfish positions and pulsing are derived from the saved dive clock.
let jellyFollow = null,
  jellyCooldown = -10
const JELLY_ANCHORS = [
  [371, 170],
  [525, 234],
  [690, 321],
  [255, 423],
  [840, 472],
  [1030, 215],
  [1150, 610],
  [620, 650],
  [1315, 440],
  [1460, 750],
]
function jellyAt(id, d) {
  const [x, y] = JELLY_ANCHORS[id],
    a = d.t * 0.76 + id * 2 + (d.seed % 31) * 0.12
  const phase = (d.t * 0.29 + id * 0.21 + 0.32) % 1
  return {
    id,
    x: x + Math.sin(a) * 26,
    y: y + Math.cos(a * 0.81) * 22,
    phase,
    safe: phase > 0.32 && phase < 0.79,
  }
}
function nearestJelly(d, x, y, range) {
  let best = null
  for (let id = 0; id < JELLY_ANCHORS.length; id++) {
    if (d.sampled.includes(id)) continue
    const p = jellyAt(id, d),
      distance = Math.hypot(p.x - x, p.y - y)
    if (distance < range) {
      best = p
      range = distance
    }
  }
  return best
}
function drawJellies(d) {
  for (let i = 0; i < JELLY_ANCHORS.length; i++) {
    const p = jellyAt(i, d)
    if (!inView(p.x, p.y)) continue
    g.save()
    g.translate(p.x, p.y)
    const collected = d.sampled.includes(i),
      r = p.safe ? 15 : 21
    g.globalAlpha = collected ? 0.36 : 1
    for (let j = -2; j <= 2; j++) {
      g.strokeStyle = p.safe ? '#e8afd4' : '#b1a7ff'
      g.lineWidth = 2.2
      g.beginPath()
      g.moveTo(j * 5, 0)
      const len = p.safe ? 14 : 27
      g.bezierCurveTo(
        j * 5 - 9,
        7,
        j * 5 + Math.sin(d.t * 3 + i + j) * 10,
        len - 6,
        j * 5 + Math.sin(d.t * 2 + j) * 5,
        len,
      )
      g.stroke()
    }
    const dome = g.createLinearGradient(0, -20, 0, 4)
    dome.addColorStop(0, '#ffe3ef')
    dome.addColorStop(0.53, '#ed9fcf')
    dome.addColorStop(1, '#bd6ba7')
    g.fillStyle = dome
    g.beginPath()
    g.moveTo(-r, 1)
    g.bezierCurveTo(-r, -25, r, -25, r, 1)
    g.quadraticCurveTo(0, 9, -r, 1)
    g.fill()
    for (let j = 0; j < 3; j++)
      ellipse(g, (j - 1) * 7, -6 - Math.cos(j) * 2, 2.4, 1.8, '#cb70a7')
    if (!collected) {
      g.strokeStyle = p.safe ? '#ffe298' : '#9caff2'
      g.lineWidth = 1.4
      g.beginPath()
      g.ellipse(0, 1, r + 4, 6, 0, 0, Math.PI * 2)
      g.stroke()
    }
    if (!p.safe && !collected) {
      stroke(g, '#cdd9ff', 1.8, [
        [r + 4, -11],
        [r + 9, -17],
        [r + 7, -11],
        [r + 13, -14],
      ])
    }
    g.restore()
  }
}
function sampleJelly() {
  const d = state.dive
  if (!d || d.site !== 2 || d.t - jellyCooldown < 0.8) return
  jellyCooldown = d.t
  const p =
    jellyFollow !== null && !d.sampled.includes(jellyFollow)
      ? jellyAt(jellyFollow, d)
      : nearestJelly(d, d.x, d.y, netRange())
  if (!p || Math.hypot(p.x - d.x, p.y - d.y) > netRange()) {
    toast('再游近一点，点水母可以追踪。')
    return
  }
  netEffect = { x: p.x, y: p.y, time: performance.now() }
  if (!p.safe) {
    d.air = Math.max(0, d.air - 4)
    sound(125, 0.19, 0, 'triangle')
    if (d.air === 0) {
      land(true)
      return
    }
    persist()
    toast('蓝电跳了一下，损失 4 秒氧气。等金色光圈再采。')
    return
  }
  d.sampled.push(p.id)
  jellyFollow = null
  aim = null
  fx.push({ x: p.x, y: p.y, label: '水母酱 +1', time: performance.now() })
  persist()
  chirp()
  toast('取到一罐水母酱，小水母游开了。')
}
function makeBadges() {
  const shades = ['#f2cf7c', '#f2baab', '#a5d3bf', '#edb285']
  for (let i = 0; i < 4; i++) {
    const c = document.createElement('canvas')
    c.width = c.height = 120
    const k = c.getContext('2d')
    k.translate(60, 60)
    ellipse(k, 0, 0, 54, 54, shades[i])
    k.strokeStyle = '#ffefd1'
    k.lineWidth = 2
    k.setLineDash([3, 5])
    k.beginPath()
    k.arc(0, 0, 48, 0, Math.PI * 2)
    k.stroke()
    k.setLineDash([])
    if (i === 0) {
      k.rotate(0.42)
      stroke(k, '#466b6a', 7, [
        [0, 3],
        [0, 31],
      ])
      stroke(k, '#a96541', 8, [
        [0, 17],
        [0, 37],
      ])
      k.fillStyle = '#688783'
      k.fillRect(-15, -30, 30, 34)
      for (const x of [-8, 0, 8])
        stroke(k, '#d7dddd', 3, [
          [x, -23],
          [x, -5],
        ])
    }
    if (i === 1) {
      for (let j = 0; j < 2; j++) {
        k.save()
        k.translate(-12 + j * 23, 3 + j * 4)
        k.rotate(j ? -0.12 : 0.15)
        k.fillStyle = '#934d78'
        k.fillRect(-11, -12, 22, 29)
        k.fillStyle = '#ffebb8'
        k.fillRect(-10, -17, 20, 5)
        k.fillStyle = '#f6c7cf'
        k.fillRect(-8, -4, 16, 13)
        ellipse(k, 0, 1, 4, 3, '#c86f9e')
        k.restore()
      }
    }
    if (i === 2) {
      k.rotate(0.43)
      stroke(k, '#265653', 8, [
        [0, -31],
        [0, 22],
      ])
      k.fillStyle = '#36645f'
      k.beginPath()
      k.moveTo(-3, 15)
      k.lineTo(-10, 31)
      k.lineTo(10, 31)
      k.lineTo(3, 15)
      k.fill()
      for (let j = 0; j < 5; j++)
        ellipse(k, 3, -16 + j * 7, 3.5, 2.5, '#ddd9a3')
    }
    if (i === 3) {
      k.fillStyle = '#3f7364'
      k.fillRect(-25, -22, 41, 47)
      stroke(k, '#c9c6a4', 2, [
        [-17, -21],
        [-17, 23],
      ])
      for (let j = 0; j < 3; j++) {
        ellipse(k, 15, 17 - j * 6, 15, 6, '#a57538')
        ellipse(k, 15, 15 - j * 6, 15, 5, '#f7cd65')
      }
    }
    document.documentElement.style.setProperty(
      '--guest' + i,
      'url(' + c.toDataURL() + ')',
    )
  }
}
