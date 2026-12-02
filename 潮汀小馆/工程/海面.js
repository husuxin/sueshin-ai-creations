const sea = $('#sea'),
  g = sea.getContext('2d', { alpha: false }),
  art = {}
for (const [key, url] of Object.entries(PLATES)) {
  const img = new Image()
  img.src = url
  art[key] = img
}
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
let sw = 1,
  sh = 1,
  ratio = 1,
  camera = { x: 0, y: 0, z: 1 },
  school = [],
  aim = null,
  follows = null,
  keys = new Set(),
  fx = [],
  netEffect = null,
  lastNet = -10
let pointer = null,
  lastPaint = 0,
  lastStep = performance.now(),
  lastStore = 0,
  noticeTimer = 0
const orient = {
  harbor: [0.53, 0.49],
  dock: [0.18, 0.58],
  pond: [0.34, 0.78],
  garden: [0.88, 0.62],
  kitchen: [0.4, 0.56],
  journal: [0.52, 0.5],
}
function resize() {
  sw = sea.clientWidth
  sh = sea.clientHeight
  ratio = Math.min(devicePixelRatio || 1, 1.65)
  sea.width = Math.round(sw * ratio)
  sea.height = Math.round(sh * ratio)
  g.setTransform(ratio, 0, 0, ratio, 0, 0)
}
addEventListener('resize', resize)
resize()
function ellipse(c, x, y, rx, ry, color, angle = 0) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, Math.max(rx, 0.01), Math.max(ry, 0.01), angle, 0, Math.PI * 2)
  c.fill()
}
function stroke(c, col, w, pts) {
  c.strokeStyle = col
  c.lineWidth = w
  c.lineCap = 'round'
  c.lineJoin = 'round'
  c.beginPath()
  pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.stroke()
}
// Source rectangles are measured in the original 1536 × 1024 illustration sheets.
const fishCuts = {
  silver: [56, 91, 670, 199, 50],
  bream: [807, 9, 651, 334, 54],
  mint: [14, 388, 740, 222, 58],
  rose: [790, 348, 714, 306, 67],
  moon: [72, 642, 601, 363, 60],
  grouper: [771, 668, 721, 317, 75],
}
function articulatedSprite(ctx, img, cut, width, split, wave) {
  if (!img.naturalWidth) return
  const [sx, sy, iw, ih] = cut,
    rx = img.naturalWidth / 1536,
    ry = img.naturalHeight / 1024
  const height = (width * ih) / iw,
    left = -width / 2,
    top = -height / 2
  const joint = left + width * split
  // The body is rigid; the tail or flippers hinge around the rear joint.
  ctx.save()
  ctx.translate(joint, 0)
  ctx.transform(1, wave, 0, 1, 0, 0)
  ctx.drawImage(
    img,
    sx * rx,
    sy * ry,
    iw * split * rx,
    ih * ry,
    -width * split,
    top,
    width * split + 0.18,
    height,
  )
  ctx.restore()
  ctx.drawImage(
    img,
    (sx + iw * split) * rx,
    sy * ry,
    iw * (1 - split) * rx,
    ih * ry,
    joint,
    top,
    width * (1 - split),
    height,
  )
}
function fishArt(c, type, x, y, scale = 1, face = 1, t = 0) {
  const rect = fishCuts[type]
  c.save()
  c.translate(x, y)
  c.scale(face * scale, scale)
  c.rotate(Math.sin(t * 0.44) * 0.038)
  articulatedSprite(c, art.fish, rect, rect[4], 0.26, Math.sin(t) * 0.12)
  c.restore()
}
function diver(c, x, y, face, t, moving) {
  c.save()
  c.translate(x, y + Math.sin(t * 1.45) * 1.1)
  c.scale(face, 1)
  c.rotate(Math.sin(t * 1.1) * 0.028)
  articulatedSprite(
    c,
    art.diver,
    [7, 253, 1522, 498],
    110,
    0.32,
    Math.sin(t * (moving ? 6.5 : 2.9)) * (moving ? 0.16 : 0.065),
  )
  c.restore()
}
function cropArt(c, k, age, wet) {
  c.clearRect(0, 0, 120, 60)
  ellipse(c, 60, 45, 46, 10, wet ? '#6d6250' : '#98734e')
  ellipse(c, 60, 42, 47, 9, wet ? '#80684d' : '#ad8458')
  for (let i = 0; i < 7; i++)
    stroke(c, '#694f3e70', 1.3, [
      [25 + i * 10, 40 + (i % 2) * 2],
      [31 + i * 10, 43 + (i % 2) * 2],
    ])
  if (!k) return
  const n = age >= CROPS[k].days ? 1 : 0.38 + (age / CROPS[k].days) * 0.45
  for (let i = 0; i < 3; i++) {
    const x = 36 + i * 23,
      y = 42 + (i % 2) * 2
    c.save()
    c.translate(x, y)
    c.scale(n, n)
    if (k === 'radish' && n === 1) {
      ellipse(c, 0, 0, 7, 7, '#e4ad9e')
      ellipse(c, 1, 2, 6, 5, '#f2d4b1')
    }
    for (let j = 0; j < 5; j++) {
      const a = (j - 2) * 0.34
      c.save()
      c.rotate(a)
      ellipse(
        c,
        0,
        -9 - (j % 2) * 3,
        k === 'onion' ? 1.9 : 4.1,
        10 + (j % 2) * 3,
        j % 2 ? '#649660' : '#447950',
      )
      c.restore()
    }
    if (k === 'tomato' && n > 0.52) {
      ellipse(c, -4, -10, 4, 4, '#ebae52')
      ellipse(c, 4, -6, 4, 4, '#de9252')
    }
    c.restore()
  }
}
function artRect(img, focus, zoom = 1) {
  const sc = Math.max(sw / img.naturalWidth, sh / img.naturalHeight) * zoom,
    w = img.naturalWidth * sc,
    h = img.naturalHeight * sc
  return { x: (sw - w) * focus[0], y: (sh - h) * focus[1], w, h }
}
function drawShore(t) {
  const pic =
    (place === 'kitchen' || place === 'griddle') && page === 'panel'
      ? art.kitchen
      : art.harbor
  if (!pic.naturalWidth) {
    g.fillStyle = '#387e81'
    g.fillRect(0, 0, sw, sh)
    return
  }
  const focus =
    page === 'panel' ? orient[place] || orient.harbor : orient.harbor
  const r = artRect(
    pic,
    focus,
    page === 'panel' && place !== 'kitchen' ? 1.2 : 1,
  )
  if (page === 'panel' && sw <= 660 && sh > sw) {
    // Frame the location itself in the short band above the mobile panel.
    const visibleHeight = $('#panel').offsetTop + 2,
      width = sw,
      sceneScale =
        Math.max(width / pic.naturalWidth, visibleHeight / pic.naturalHeight) *
        (place === 'journal' ? 1 : 1.65)
    r.w = pic.naturalWidth * sceneScale
    r.h = pic.naturalHeight * sceneScale
    r.x = clamp(width * 0.5 - focus[0] * r.w, width - r.w, 0)
    r.y = clamp(visibleHeight * 0.58 - focus[1] * r.h, visibleHeight - r.h, 0)
    g.fillStyle = '#2a5757'
    g.fillRect(0, 0, sw, sh)
  }
  g.drawImage(pic, r.x, r.y, r.w, r.h)
  if (pic === art.harbor) {
    g.save()
    for (let i = 0; i < 44; i++) {
      const u = 0.022 + ((i * 73) % 480) / 1000,
        v = 0.684 + ((i * 39) % 140) / 1000
      if (u > 0.21 && v < 0.72) continue
      const f = 0.17 + 0.16 * Math.sin(t * 1.5 + i)
      const x = r.x + r.w * (u + 0.0015 * Math.sin(t * 0.8 + i)),
        y = r.y + r.h * v
      stroke(g, 'rgba(234,251,213,' + f + ')', 1.15, [
        [x, y],
        [x + r.w * 0.007, y - 0.7],
        [x + r.w * 0.012, y],
      ])
    }
    g.restore()
    if (page === 'home')
      for (const el of document.querySelectorAll('.pin')) {
        el.style.left =
          clamp(r.x + r.w * Number(el.dataset.x), 55, sw - 58) + 'px'
        el.style.top =
          clamp(r.y + r.h * Number(el.dataset.y), 100, sh - 70) + 'px'
      }
    if (page !== 'title' && state.trips > 0) {
      g.fillStyle =
        state.trips === 2 ? 'rgba(203,117,56,.13)' : 'rgba(250,191,94,.05)'
      g.fillRect(0, 0, sw, sh)
    }
  } else if (!reduceMotion) {
    for (let i = 0; i < 3; i++) {
      const f = (t * 0.16 + i * 0.33) % 1
      g.strokeStyle = 'rgba(255,243,212,' + 0.23 * (1 - f) + ')'
      g.lineWidth = 2
      g.beginPath()
      const x = r.x + r.w * (0.271 + i * 0.007),
        y = r.y + r.h * (0.52 - f * 0.1)
      g.moveTo(x, y)
      g.bezierCurveTo(x - 6, y - 4, x + 9, y - 12, x, y - 19)
      g.stroke()
    }
  }
  if (page === 'panel' && place === 'kitchen' && service) {
    const elapsed = (performance.now() - service.time) / 1000
    if (elapsed > 2.6) {
      service = null
    } else {
      const px =
        sw <= 660 && sh > sw
          ? sw * 0.43
          : Math.min($('#panel').offsetLeft * 0.52, sw * 0.32)
      const py = sw <= 660 && sh > sw ? $('#panel').offsetTop * 0.85 : sh * 0.77
      g.save()
      g.globalAlpha = Math.min(1, elapsed * 6, (2.6 - elapsed) * 3)
      g.translate(
        px + (reduceMotion ? 0 : Math.max(0, 1 - elapsed * 3) * 55),
        py,
      )
      g.scale(2.6, 2.6)
      drawPlate(g, service.dish, 0, 0)
      g.restore()
    }
  }
}
function updateCamera() {
  const d = state.dive
  if (!d) return
  const worldH = sw / sh < 0.8 ? 615 : 545
  const z = Math.max(sw / WORLD.w, sh / WORLD.h, sh / worldH)
  camera.z = z
  camera.x = clamp(d.x - sw / (2 * z), 0, Math.max(0, WORLD.w - sw / z))
  camera.y = clamp(d.y - (sh * 0.48) / z, 0, Math.max(0, WORLD.h - sh / z))
}
function waterPoint(x, y) {
  return { x: camera.x + x / camera.z, y: camera.y + y / camera.z }
}
function inView(x, y, pad = 65) {
  return (
    x >= camera.x - pad &&
    y >= camera.y - pad &&
    x <= camera.x + sw / camera.z + pad &&
    y <= camera.y + sh / camera.z + pad
  )
}
function reef(t) {
  const d = state.dive
  if (!d) return
  updateCamera()
  const z = camera.z
  g.save()
  g.scale(z, z)
  g.translate(-camera.x, -camera.y)
  const habitat = [art.reef, art.wreck, art.jelly][d.site]
  if (habitat.naturalWidth) g.drawImage(habitat, 0, 0, WORLD.w, WORLD.h)
  else {
    g.fillStyle = '#228d9d'
    g.fillRect(0, 0, WORLD.w, WORLD.h)
  }
  stroke(g, '#d8bf8d', 2.4, [
    [310, 0],
    [310, 100],
    [315, 176],
  ])
  ellipse(g, 315, 179, 6, 7, '#db7957')
  for (let i = 0; i < 52; i++) {
    const bx = (i * 137.94 + Math.sin(t * 0.37 + i) * 9) % WORLD.w,
      by = (i * 73.31 + 1010 - ((t * (5 + (i % 3))) % 1010)) % 1010
    if (inView(bx, by))
      ellipse(g, bx, by, 1 + (i % 3) * 0.45, 1 + (i % 3) * 0.45, '#d9f6d66e')
  }
  for (let i = 0; i < pearlSites.length; i++) {
    const p = pearlSites[i]
    if (d.pearls.includes(i) || !inView(p.x, p.y)) continue
    ellipse(g, p.x, p.y + 3, 13, 6, '#927b99')
    ellipse(g, p.x, p.y - 1, 6, 5, '#f9d8b1')
    const r = 10 + Math.sin(t * 2) * 3
    stroke(g, '#f9e3b4', 1.5, [
      [p.x - r, p.y - 4],
      [p.x + r, p.y - 4],
    ])
    stroke(g, '#f9e3b4', 1.5, [
      [p.x, p.y - r - 4],
      [p.x, p.y + r - 4],
    ])
  }
  if (d.site === 2) drawJellies(d)
  for (const f of school) {
    if (d.caught.includes(f.id)) continue
    const p = fishPosition(f, d.t)
    if (!inView(p.x, p.y)) continue
    fishArt(g, f.type, p.x, p.y, f.scale, p.face, d.t * 5 + f.angle)
    if (f.id === follows) {
      g.setLineDash([5, 6])
      g.strokeStyle = '#ffe7a7'
      g.lineWidth = 1.4
      g.beginPath()
      g.ellipse(p.x, p.y, 48, 29, 0, 0, Math.PI * 2)
      g.stroke()
      g.setLineDash([])
    }
  }
  if (aim && follows === null && jellyFollow === null) {
    const r = 9 + Math.sin(t * 6) * 1.7
    g.strokeStyle = '#ffa'
    g.lineWidth = 1.4
    g.beginPath()
    g.arc(aim.x, aim.y, r, 0, Math.PI * 2)
    g.stroke()
  }
  diver(g, d.x, d.y, d.face, d.t, !!aim || keys.size > 0)
  for (let i = 0; i < 5; i++) {
    const q = (d.t * 0.6 + i * 0.21) % 1
    const x = d.x + d.face * (43 - 7 * q) + Math.sin(q * 8 + i) * 6,
      y = d.y - 10 - q * 43
    g.strokeStyle = 'rgba(215,249,238,' + (0.6 - q * 0.44) + ')'
    g.lineWidth = 1
    g.beginPath()
    g.arc(x, y, 1.7 + q * 2.7, 0, Math.PI * 2)
    g.stroke()
  }
  if (netEffect) {
    const q = clamp((performance.now() - netEffect.time) / 425, 0, 1),
      r = netRange() * (0.3 + 0.7 * q)
    g.strokeStyle = 'rgba(255,229,171,' + (1 - q) + ')'
    g.lineWidth = 2
    g.beginPath()
    g.ellipse(netEffect.x, netEffect.y, r, r * 0.93, 0, 0, Math.PI * 2)
    g.stroke()
    g.save()
    g.clip()
    g.lineWidth = 0.7
    for (let i = -6; i <= 6; i++) {
      stroke(g, 'rgba(245,240,182,' + (0.6 - q * 0.53) + ')', 0.7, [
        [netEffect.x + (i * r) / 4 - r, netEffect.y - r],
        [netEffect.x + (i * r) / 4 + r, netEffect.y + r],
      ])
      stroke(g, 'rgba(245,240,182,' + (0.6 - q * 0.53) + ')', 0.7, [
        [netEffect.x + (i * r) / 4 - r, netEffect.y + r],
        [netEffect.x + (i * r) / 4 + r, netEffect.y - r],
      ])
    }
    g.restore()
    if (q >= 1) netEffect = null
  }
  for (const f of fx) {
    const age = (performance.now() - f.time) / 1050
    if (age >= 1) continue
    g.globalAlpha = 1 - age * 0.76
    g.fillStyle = '#fff4c8'
    g.font = 'bold 14px system-ui'
    g.textAlign = 'center'
    g.strokeStyle = '#1c545e'
    g.lineWidth = 3
    g.strokeText(f.label, f.x, f.y - 13 - age * 22)
    g.fillText(f.label, f.x, f.y - 13 - age * 22)
  }
  g.globalAlpha = 1
  fx = fx.filter((f) => performance.now() - f.time < 1100)
  g.restore()
}
let service = null
function drawPlate(c, id, x, y) {
  c.save()
  c.translate(x, y)
  ellipse(c, 0, 3, 25, 9, '#64817a')
  ellipse(c, 0, 0, 25, 9, '#ede8ce')
  ellipse(c, 0, 0, 20, 6.4, '#839a94')
  if (id === 0 || id === 3 || id === 6) {
    ellipse(c, 0, -1, 18.8, 5.6, id === 0 ? '#c9a35d' : '#c56d47')
    ellipse(c, -4, -2, 6, 2, '#f0daa3')
    ellipse(c, 6, -1, 4, 2.4, '#dfab69')
  } else {
    ellipse(c, 0, -1, 18.8, 5.6, '#e4d8ab')
    const slice = ['', '#c88860', '#b8905f', '', '#d88969', '#e5c5a3'][id]
    for (let i = 0; i < 3; i++) {
      ellipse(c, -9 + i * 8, -2 + (i % 2), 6.6, 3.5, slice, 0.25)
      stroke(c, '#f6db9e', 0.7, [
        [-11 + i * 8, -4],
        [-7 + i * 8, -1],
      ])
    }
  }
  for (let i = 0; i < 4; i++)
    ellipse(c, 4 + i * 2, -3 + (i % 2) * 2, 2.4, 1.15, '#678753', i * 0.5)
  c.restore()
}
function renderMini(t) {
  if (page !== 'panel') return
  if (place === 'griddle') drawBurger()
  for (const c of document.querySelectorAll('canvas[data-preview]')) {
    const ctx = c.getContext('2d'),
      k = c.dataset.preview,
      id = Number(c.dataset.id)
    if (k === 'plot') {
      const p = state.plots[id]
      cropArt(ctx, p?.crop, p?.age ?? 0, p?.water)
      continue
    }
    ctx.clearRect(0, 0, c.width, c.height)
    if (k === 'pen') {
      const pen = state.pens[id]
      if (!pen) continue
      for (let i = 0; i < pen.count; i++) {
        const a = t * 0.55 + i * 2.1,
          x = 30 + (i % 4) * 56 + Math.sin(a) * 11,
          y = 16 + Math.floor(i / 4) * 23 + Math.cos(a + i) * 3
        fishArt(ctx, pen.type, x, y, 0.38, Math.cos(a) > 0 ? 1 : -1, t * 3 + i)
      }
    } else if (k === 'fish') {
      fishArt(ctx, c.dataset.kind, 36, 23, 0.77, 1, t * 2)
    } else if (k === 'dish') {
      drawPlate(ctx, id, 32, 24)
    }
  }
}
