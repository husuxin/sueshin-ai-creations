// All coordinates are in the miniature theatre's local frame; its audience faces -Z.
'use strict'
const T = THREE,
  TAU = Math.PI * 2,
  V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const canvas = document.querySelector('#world')
let renderer
try {
  renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
} catch (error) {
  document.querySelector('#error').hidden = false
  document.querySelector('#start').disabled = true
  throw error
}
renderer.outputColorSpace = T.SRGBColorSpace
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.1
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFSoftShadowMap
renderer.shadowMap.autoUpdate = false
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(38, 1, 0.045, 120)
scene.background = new T.Color(0x191a20)
scene.fog = new T.FogExp2(0x24212a, 0.037)
let seed = 1927
function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
function paint(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  return t
}
function surface(color, metalness = 0, roughness = 0.68, map = null) {
  return new T.MeshStandardMaterial({ color, metalness, roughness, map })
}
function grain(dark, mid, light) {
  return paint(768, 256, (g, w, h) => {
    const wash = g.createLinearGradient(0, 0, 0, h)
    wash.addColorStop(0, mid)
    wash.addColorStop(0.28, dark)
    wash.addColorStop(0.65, light)
    wash.addColorStop(1, mid)
    g.fillStyle = wash
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 2200; i++) {
      let y = rand() * h,
        x = rand() * w,
        amp = rand() * 2.6,
        len = 10 + rand() * 390
      g.beginPath()
      g.strokeStyle =
        rand() > 0.47 ? 'rgba(16,6,10,.19)' : 'rgba(239,192,131,.12)'
      g.lineWidth = 0.2 + rand() * 0.8
      g.moveTo(x, y)
      g.bezierCurveTo(
        x + len * 0.33,
        y - amp,
        x + len * 0.68,
        y + amp * 2,
        x + len,
        y - amp,
      )
      g.stroke()
    }
    for (let i = 0; i < 140; i++) {
      const x = rand() * w,
        y = rand() * h
      g.fillStyle = 'rgba(246,204,148,.24)'
      g.fillRect(x, y, 1 + rand() * 4, 0.7)
    }
  })
}
const wood = surface(
  0xffffff,
  0.04,
  0.42,
  grain('#492a25', '#6c4434', '#85573b'),
)
const ebony = surface(
  0xffffff,
  0.06,
  0.48,
  grain('#1f2527', '#28302f', '#3c4841'),
)
const tableWood = surface(
  0xffffff,
  0.05,
  0.55,
  grain('#31272c', '#443435', '#524239'),
)
const brass = surface(0xdfad5a, 0.7, 0.28),
  antique = surface(0x987047, 0.61, 0.4),
  gold = surface(0xf1c775, 0.62, 0.26)
const green = surface(0x324c49, 0.29, 0.33),
  dark = surface(0x26252a, 0.2, 0.49),
  black = surface(0x16191b, 0.09, 0.65),
  iron = surface(0x778385, 0.65, 0.31)
const velvet = surface(0x862e3c, 0.04, 0.83),
  velvetShade = surface(0x481b2b, 0.02, 0.85),
  cream = surface(0xab9876, 0.05, 0.7)
const burnish = paint(256, 256, (g, w, h) => {
  const im = g.createImageData(w, h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const value =
        207 +
        10 * Math.sin(x * 0.09 + Math.sin(y * 0.032)) +
        7 * Math.sin(y * 0.15) +
        rand() * 28
      const i = (y * w + x) * 4
      im.data[i] = value
      im.data[i + 1] = value - 5
      im.data[i + 2] = value - 12
      im.data[i + 3] = 255
    }
  g.putImageData(im, 0, 0)
  for (let i = 0; i < 250; i++) {
    g.strokeStyle = 'rgba(50,43,32,.16)'
    const x = rand() * w,
      y = rand() * h
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + 1 + rand() * 23, y + rand() * 2)
    g.stroke()
  }
})
for (const m of [brass, antique, gold]) {
  m.map = burnish
  m.bumpMap = burnish
  m.bumpScale = 0.008
}
const velvetWeave = paint(160, 160, (g, w, h) => {
  g.fillStyle = '#dfc9bf'
  g.fillRect(0, 0, w, h)
  for (let i = 0; i < 4200; i++) {
    g.fillStyle = rand() > 0.5 ? '#f0d8cf' : '#c6b1ae'
    g.fillRect(rand() * w, rand() * h, 1, 1.7)
  }
})
velvet.map = velvetWeave
velvet.bumpMap = velvetWeave
velvet.bumpScale = 0.011
const envTex = paint(512, 256, (g, w, h) => {
  const grad = g.createLinearGradient(0, 0, 0, h)
  for (const [k, c] of [
    [0, '#8d9698'],
    [0.32, '#686065'],
    [0.52, '#34333e'],
    [0.54, '#89755e'],
    [0.65, '#39302b'],
    [1, '#242227'],
  ])
    grad.addColorStop(k, c)
  g.fillStyle = grad
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#f8eaca'
  g.fillRect(65, 47, 87, 49)
  g.fillStyle = '#a4c9c9'
  g.fillRect(280, 58, 53, 62)
  g.fillStyle = '#dbc48e'
  g.fillRect(445, 112, 14, 72)
})
envTex.mapping = T.EquirectangularReflectionMapping
scene.environment = envTex
function group(parent, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
function moving(parent, x = 0, y = 0, z = 0) {
  const o = group(parent, x, y, z)
  o.userData.articulated = true
  return o
}
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const o = new T.Mesh(geo, mat)
  o.position.set(x, y, z)
  parent.add(o)
  return o
}
const unitBox = new T.BoxGeometry(1, 1, 1),
  sphereGeo = new T.SphereGeometry(1, 16, 10)
function box(p, x, y, z, w, h, d, m) {
  const o = mesh(p, unitBox, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
function ball(p, x, y, z, rx, ry, rz, m) {
  const o = mesh(p, sphereGeo, m, x, y, z)
  o.scale.set(rx, ry, rz)
  return o
}
function cyl(p, x, y, z, rt, rb, h, m, s = 24) {
  return mesh(p, new T.CylinderGeometry(rt, rb, h, s), m, x, y, z)
}
function ring(p, x, y, z, r, t, m) {
  return mesh(p, new T.TorusGeometry(r, t, 7, 40), m, x, y, z)
}
function rod(p, a, b, r, m) {
  const v = V(...a),
    u = V(...b),
    mid = v.clone().lerp(u, 0.5)
  const o = cyl(p, mid.x, mid.y, mid.z, r, r, v.distanceTo(u), m, 10)
  o.quaternion.setFromUnitVectors(V(0, 1, 0), u.sub(v).normalize())
  return o
}
function cord(p, pts, r, m) {
  return mesh(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(pts.map((a) => V(...a))),
      Math.max(8, pts.length * 3),
      r,
      6,
      false,
    ),
    m,
  )
}
function sign(p, x, y, z, w, h, lines, bg = '#233b3b', ink = '#e6c58c') {
  const t = paint(768, 192, (g, cw, ch) => {
    g.fillStyle = bg
    g.fillRect(0, 0, cw, ch)
    g.strokeStyle = ink
    g.globalAlpha = 0.76
    g.lineWidth = 3
    g.strokeRect(8, 8, cw - 16, ch - 16)
    g.lineWidth = 1
    g.strokeRect(15, 15, cw - 30, ch - 30)
    g.globalAlpha = 1
    g.fillStyle = ink
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    lines.forEach((s, i) => {
      g.font = (i ? '22px' : '58px') + ' Georgia, "Songti SC", serif'
      g.fillText(s, cw / 2, i ? 144 : lines.length > 1 ? 81 : 97)
    })
  })
  return mesh(
    p,
    new T.PlaneGeometry(w, h),
    surface(0xffffff, 0.08, 0.48, t),
    x,
    y,
    z,
  )
}
function scroll(p, cx, cy, z, size, flip = 1) {
  const pts = []
  for (let i = 0; i <= 28; i++) {
    const t = i / 28,
      a = t * Math.PI * 2.15,
      r = size * (1 - t * 0.9)
    pts.push([cx + flip * Math.cos(a) * r, cy + Math.sin(a) * r * 0.7, z])
  }
  cord(p, pts, 0.021, brass)
}
// Baking rigid pieces keeps the engraved decoration cheap to draw on small screens.
function batch(root) {
  root.updateWorldMatrix(true, true)
  const inv = root.matrixWorld.clone().invert(),
    sets = new Map(),
    remove = [],
    children = []
  function collect(o) {
    if (o.userData.articulated) {
      children.push(o)
      return
    }
    if (o.isMesh && !Array.isArray(o.material)) {
      const g = o.geometry.index
        ? o.geometry.toNonIndexed()
        : o.geometry.clone()
      g.applyMatrix4(inv.clone().multiply(o.matrixWorld))
      let set = sets.get(o.material)
      if (!set) {
        set = { pos: [], norm: [], uv: [] }
        sets.set(o.material, set)
      }
      const push = (a, b) => {
        for (let i = 0; i < b.length; i++) a.push(b[i])
      }
      push(set.pos, g.attributes.position.array)
      push(set.norm, g.attributes.normal.array)
      push(set.uv, g.attributes.uv.array)
      g.dispose()
      remove.push(o)
    }
    for (const child of o.children) collect(child)
  }
  for (const child of root.children) collect(child)
  for (const o of remove) o.removeFromParent()
  for (const [m, a] of sets) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(a.pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(a.norm, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(a.uv, 2))
    mesh(root, g, m)
  }
  children.forEach(batch)
}
const model = group(scene),
  theatre = group(scene, 40, 0, 0),
  bench = group(scene)
function shadow(p, x, y, z, w, d) {
  const tex = paint(160, 160, (g) => {
    const a = g.createRadialGradient(80, 80, 8, 80, 80, 80)
    a.addColorStop(0, 'rgba(10,5,7,.82)')
    a.addColorStop(0.45, 'rgba(12,7,9,.65)')
    a.addColorStop(1, 'rgba(5,4,5,0)')
    g.fillStyle = a
    g.fillRect(0, 0, 160, 160)
  })
  const m = new T.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  })
  const o = mesh(p, new T.PlaneGeometry(w, d), m, x, y, z)
  o.rotation.x = -Math.PI / 2
  return o
}
const paintedTex = new T.TextureLoader().load(SCENIC_PLATE)
paintedTex.colorSpace = T.SRGBColorSpace
paintedTex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
const sceneryMat = surface(0xffffff, 0, 0.92, paintedTex)
sceneryMat.emissive.set(0x695e55)
sceneryMat.emissiveMap = paintedTex
sceneryMat.emissiveIntensity = 0.45
function curtain(p, sgn) {
  const node = moving(p, sgn * 2.48, 0, 0.71)
  const geo = new T.PlaneGeometry(1, 1, 60, 24),
    pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5,
      v = pos.getY(i) + 0.5
    const hem = 0.055 * Math.cos(u * TAU * 6)
    pos.setXYZ(
      i,
      -sgn * u * (2.25 + 0.18 * Math.cos(v * TAU)),
      1.15 + v * 2.45 + hem * (1 - v),
      0.085 * Math.cos(u * TAU * 6) +
        0.022 * Math.sin(v * Math.PI * 1.2 + u * 8),
    )
  }
  if (sgn > 0) {
    const ix = geo.index.array
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i]
      ix[i] = ix[i + 1]
      ix[i + 1] = a
    }
  }
  geo.computeVertexNormals()
  mesh(node, geo, velvet)
  return node
}
function swag(p, x, y, z, width, drop) {
  const geo = new T.PlaneGeometry(1, 1, 42, 10),
    pos = geo.attributes.position
  const edge = []
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) + 0.5,
      v = pos.getY(i) + 0.5
    const wave = Math.sin(u * Math.PI),
      bottom = y - drop * wave - 0.07
    pos.setXYZ(
      i,
      x + (u - 0.5) * width,
      bottom + v * (y + 0.1 - bottom),
      z + 0.08 * Math.sin(v * 18 + wave * 7) * wave,
    )
  }
  geo.computeVertexNormals()
  mesh(p, geo, velvet)
  for (let k = 0; k <= 22; k++) {
    const u = k / 22
    edge.push([
      x + (u - 0.5) * width,
      y - drop * Math.sin(Math.PI * u) - 0.07,
      z + 0.035,
    ])
  }
  cord(p, edge, 0.02, gold)
  for (let k = 1; k < 30; k++) {
    const u = k / 30,
      ey = y - drop * Math.sin(Math.PI * u) - 0.078,
      ex = x + (u - 0.5) * width
    rod(
      p,
      [ex, ey, z + 0.024],
      [ex + 0.006, ey - 0.042, z + 0.028],
      0.009,
      antique,
    )
  }
}
function stageArchitecture(p, full = false) {
  box(p, 0, 1.02, -0.18, 5.7, 0.2, 2.52, wood)
  box(p, 0, 2.44, -1.21, 5.55, 2.86, 0.16, ebony)
  mesh(p, new T.PlaneGeometry(5.27, 2.68), sceneryMat, 0, 2.43, -1.11)
  for (const s of [-1, 1]) {
    box(p, s * 2.72, 2.46, -0.13, 0.2, 2.74, 2.28, wood)
    box(p, s * 2.69, 2.43, 0.97, 0.45, 2.62, 0.3, green)
    for (const y of [1.13, 1.25, 3.55, 3.66])
      box(p, s * 2.69, y, 0.99, 0.58, 0.075, 0.43, brass)
    for (const dx of [-0.14, 0, 0.14]) {
      cyl(p, s * 2.69 + dx, 2.42, 1.135, 0.048, 0.056, 2.22, antique, 12)
      rod(
        p,
        [s * 2.69 + dx, 1.37, 1.184],
        [s * 2.69 + dx, 3.43, 1.184],
        0.012,
        gold,
      )
    }
    for (let k = 0; k < 3; k++) {
      const z = 0.55 - k * 0.54
      box(p, s * (2.46 - k * 0.08), 2.36, z, 0.22, 2.35, 0.1, velvetShade)
      rod(
        p,
        [s * (2.35 - k * 0.08), 1.19, z + 0.07],
        [s * (2.35 - k * 0.08), 3.51, z + 0.07],
        0.023,
        antique,
      )
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 5; j++) {
      const a = (j - 2) * 0.39
      const leaf = ball(
        p,
        s * (2.68 + 0.13 * Math.sin(a)),
        3.4 + 0.1 * Math.cos(a),
        1.175,
        0.037,
        0.15,
        0.035,
        gold,
      )
      leaf.rotation.z = -s * a
    }
    for (const y of [1.31, 3.48]) {
      box(p, s * 2.69, y, 1.14, 0.4, 0.042, 0.09, antique)
      box(p, s * 2.69, y + 0.046, 1.14, 0.36, 0.024, 0.06, gold)
    }
  }
  const drapes = [curtain(p, -1), curtain(p, 1)]
  for (const s of [-1, 0, 1])
    swag(p, s * 1.61, 3.68, 0.94, 1.75, s === 0 ? 0.44 : 0.33)
  box(p, 0, 3.84, 0.85, 5.95, 0.38, 0.52, green)
  for (const [y, w, h] of [
    [3.63, 5.99, 0.055],
    [3.7, 6.04, 0.07],
    [4.0, 6.08, 0.08],
    [4.07, 5.96, 0.055],
  ])
    box(p, 0, y, 0.85, w, h, 0.59, brass)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      scroll(p, s * (0.97 + i * 0.44), 3.85, 1.139, 0.16, s)
      ball(p, s * (1.12 + i * 0.44), 3.85, 1.142, 0.035, 0.035, 0.02, gold)
    }
  }
  sign(p, 0, 3.84, 1.124, 1.45, 0.29, ['海 鏡 劇 院', 'THÉÂTRE DU MIROIR'])
  for (const s of [-1, 1]) {
    cord(
      p,
      [
        [s * 1.4, 4.09, 0.88],
        [s * 0.88, 4.17, 0.88],
        [s * 0.45, 4.35, 0.88],
        [0, 4.38, 0.88],
      ],
      0.039,
      antique,
    )
    scroll(p, s * 0.73, 4.16, 0.92, 0.26, s)
  }
  ring(p, 0, 4.33, 0.94, 0.207, 0.034, brass)
  ball(p, 0, 4.33, 0.94, 0.159, 0.159, 0.037, green)
  for (let i = 0; i < 9; i++) {
    const a = (i / 8 - 0.5) * 2.55
    rod(
      p,
      [Math.sin(a) * 0.23, 4.33 + Math.cos(a) * 0.23, 0.94],
      [Math.sin(a) * 0.39, 4.33 + Math.cos(a) * 0.39, 0.94],
      0.014,
      gold,
    )
  }
  return drapes
}
