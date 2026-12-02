const drapes = stageArchitecture(model)
box(model, 0, 0.55, -0.08, 5.78, 0.79, 2.55, wood)
for (const [y, w, h, d, m] of [
  [0.18, 6.15, 0.21, 2.97, ebony],
  [0.3, 6.12, 0.045, 2.94, brass],
  [0.91, 6.03, 0.08, 2.88, antique],
  [1.01, 6.15, 0.13, 3.02, wood],
  [1.09, 6.17, 0.035, 3.04, brass],
])
  box(model, 0, y, -0.01, w, h, d, m)
for (const s of [-1, 1])
  for (const z of [-1.12, 1.12]) {
    ball(model, s * 2.64, 0.095, z, 0.22, 0.11, 0.18, antique)
    box(model, s * 2.8, 0.58, z, 0.13, 0.58, 0.2, brass)
    for (const y of [0.37, 0.78])
      ball(model, s * 2.8, y, z + 0.102, 0.036, 0.036, 0.014, gold)
  }
box(model, 0, 0.61, 1.242, 5.42, 0.54, 0.13, black)
const drawer = moving(model, 0, 0, 0)
box(drawer, 0, 0.54, 0.29, 5.24, 0.19, 2.07, green)
box(drawer, 0, 0.61, 1.36, 5.41, 0.49, 0.16, wood)
box(drawer, 0, 0.62, 1.45, 5.16, 0.32, 0.032, green)
for (const y of [0.49, 0.75])
  box(drawer, 0, y, 1.477, 5.09, 0.018, 0.019, antique)
for (const x of [-2.43, 2.43])
  ball(drawer, x, 0.62, 1.49, 0.04, 0.04, 0.021, gold)
for (const x of [-0.41, 0.41]) {
  ball(drawer, x, 0.63, 1.49, 0.094, 0.094, 0.04, antique)
  rod(drawer, [x, 0.63, 1.49], [x, 0.63, 1.65], 0.043, gold)
}
cord(
  drawer,
  [
    [-0.41, 0.63, 1.63],
    [-0.34, 0.52, 1.69],
    [0, 0.49, 1.71],
    [0.34, 0.52, 1.69],
    [0.41, 0.63, 1.63],
  ],
  0.048,
  brass,
)
sign(drawer, 1.53, 0.62, 1.479, 1.01, 0.18, ['海鏡 · 伍號'])
const openingCrank = moving(model, -2.09, 0.61, 1.54)
ring(openingCrank, 0, 0, 0.07, 0.26, 0.041, brass)
for (let i = 0; i < 5; i++) {
  const a = (i / 5) * TAU
  rod(
    openingCrank,
    [0, 0, 0.07],
    [0.245 * Math.cos(a), 0.245 * Math.sin(a), 0.07],
    0.021,
    antique,
  )
}
ball(openingCrank, 0, 0, 0.075, 0.087, 0.087, 0.041, gold)
rod(openingCrank, [0.22, 0.14, 0.08], [0.22, 0.14, 0.29], 0.035, brass)
ball(openingCrank, 0.22, 0.14, 0.3, 0.058, 0.058, 0.095, ebony)
// The cutaway sits proud of the right wall. A common yoke carries the weight and locking pin.
const side = group(model, 2.97, 0, 0.07)
side.rotation.y = Math.PI / 2
box(side, 0, 1.17, 0, 2.24, 1.67, 0.12, wood)
box(side, 0, 1.19, 0.073, 2.1, 1.5, 0.055, green)
box(side, 0, 1.24, 0.105, 1.79, 1.24, 0.025, black)
for (const x of [-1.01, 1.01])
  box(side, x, 1.19, 0.125, 0.052, 1.53, 0.06, brass)
for (const y of [0.43, 1.95]) box(side, 0, y, 0.125, 2.05, 0.048, 0.06, brass)
for (const x of [-0.92, 0.92])
  for (const y of [0.54, 1.83]) {
    ball(side, x, y, 0.151, 0.045, 0.045, 0.022, brass)
    box(side, x, y, 0.174, 0.055, 0.009, 0.007, dark).rotation.z = 0.48
  }
rod(side, [0.56, 0.65, 0.18], [0.56, 1.8, 0.18], 0.035, iron)
rod(side, [-0.43, 1.39, 0.18], [-0.43, 1.83, 0.18], 0.035, iron)
box(side, -0.43, 0.85, 0.21, 0.3, 0.1, 0.16, antique)
const lock = moving(side)
box(lock, 0.05, 1.25, 0.225, 1.1, 0.077, 0.085, brass)
cyl(lock, -0.43, 1.055, 0.26, 0.075, 0.064, 0.46, gold)
cyl(lock, 0.56, 1.23, 0.22, 0.19, 0.17, 0.36, brass)
for (const y of [1.045, 1.39])
  cyl(lock, 0.56, y, 0.22, 0.197, 0.197, 0.045, antique)
for (let i = 0; i < 6; i++)
  box(
    side,
    0.815,
    1.15 + i * 0.12,
    0.158,
    i === 5 ? 0.13 : 0.07,
    0.018,
    0.026,
    cream,
  )
const catchPlate = moving(side)
box(catchPlate, -0.44, 0.85, 0.31, 0.41, 0.12, 0.09, iron)
box(catchPlate, -0.44, 0.85, 0.361, 0.09, 0.073, 0.012, black)
sign(side, 0, 0.53, 0.165, 1.21, 0.14, ['吊 重 ｜ 閂 銷'])
function markerIcon(g, x, y, s, kind) {
  g.save()
  g.translate(x, y)
  g.strokeStyle = '#dfc991'
  g.fillStyle = '#eadcae'
  g.lineWidth = s * 0.078
  g.beginPath()
  if (kind === 0) {
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5,
        r = i % 2 ? s * 0.22 : s * 0.5
      const xx = Math.cos(a) * r,
        yy = Math.sin(a) * r
      if (i === 0) g.moveTo(xx, yy)
      else g.lineTo(xx, yy)
    }
    g.closePath()
    g.stroke()
  }
  if (kind === 1) {
    for (let j = -1; j <= 1; j++) {
      g.moveTo(-s * 0.5, j * s * 0.24)
      g.bezierCurveTo(
        -s * 0.18,
        -s * 0.31 + j * s * 0.24,
        s * 0.17,
        s * 0.31 + j * s * 0.24,
        s * 0.5,
        j * s * 0.24,
      )
    }
    g.stroke()
  }
  if (kind === 2) {
    g.moveTo(s * 0.22, -s * 0.44)
    g.bezierCurveTo(
      -s * 0.55,
      -s * 0.37,
      -s * 0.55,
      s * 0.37,
      s * 0.22,
      s * 0.44,
    )
    g.bezierCurveTo(
      -s * 0.1,
      s * 0.22,
      -s * 0.1,
      -s * 0.22,
      s * 0.22,
      -s * 0.44,
    )
    g.fill()
  }
  g.restore()
}
function iconPlate(parent, x, y, z, size, kind) {
  const tex = paint(144, 144, (g) => {
    g.fillStyle = '#263a38'
    g.fillRect(0, 0, 144, 144)
    g.strokeStyle = '#b8965a'
    g.lineWidth = 3
    g.beginPath()
    g.arc(72, 72, 64, 0, TAU)
    g.stroke()
    markerIcon(g, 72, 72, 85, kind)
  })
  const m = surface(0xffffff, 0.08, 0.52, tex)
  mesh(parent, new T.CircleGeometry(size, 40), m, x, y, z)
  ring(parent, x, y, z - 0.005, size, 0.018, antique)
  return m
}
const cue = iconPlate(drawer, 0.81, 0.652, 0.97, 0.235, 2)
const cueMesh = drawer.children[drawer.children.length - 2],
  cueRing = drawer.children[drawer.children.length - 1]
for (const o of [cueMesh, cueRing]) o.rotation.x = -Math.PI / 2
const lampPivot = moving(drawer, 0, 0.79, 0.94)
cyl(drawer, 0, 0.663, 0.94, 0.32, 0.37, 0.08, antique)
for (let i = -2; i <= 2; i++) {
  const a = i * 0.38
  const x = Math.sin(a) * 0.44,
    z = 0.94 + Math.cos(a) * 0.44
  box(drawer, x, 0.65, z, 0.025, 0.015, 0.09, gold).rotation.y = a
}
const lampLens = surface(0xb1bfa8, 0.21, 0.22)
lampLens.emissive.set(0xffce78)
lampLens.emissiveIntensity = 0
function lantern(parent, m) {
  const body = cyl(parent, 0, 0.015, 0, 0.186, 0.154, 0.32, green)
  body.rotation.x = -Math.PI / 2
  const face = mesh(parent, new T.CircleGeometry(0.145, 32), m, 0, 0.018, -0.17)
  face.rotation.y = Math.PI
  ring(parent, 0, 0.018, -0.176, 0.159, 0.027, brass)
  ring(parent, 0, 0.018, 0.143, 0.146, 0.022, antique)
  box(parent, 0, 0.17, 0.07, 0.074, 0.05, 0.2, brass)
}
lantern(lampPivot, lampLens)
const roomDrapes = stageArchitecture(theatre, true)
// Full-size stage uses the same backcloth and curtain drum, with an auditorium beyond the proscenium.
box(theatre, 0, 0.56, 0.4, 8.3, 0.9, 3.2, wood)
box(theatre, 0, 1.03, 0.42, 8.4, 0.08, 3.28, antique)
for (const s of [-1, 1]) {
  box(theatre, s * 3.64, 2.94, -0.16, 1.35, 5.55, 0.55, ebony)
  for (const y of [1.32, 3.17, 4.91]) {
    box(theatre, s * 3.66, y - 0.17, 0.15, 1.2, 0.29, 0.24, wood)
    box(theatre, s * 3.66, y - 0.01, 0.2, 1.22, 0.055, 0.28, brass)
    for (let k = 0; k < 7; k++)
      cyl(
        theatre,
        s * 3.66 + (k - 3) * 0.15,
        y + 0.16,
        0.26,
        0.024,
        0.027,
        0.31,
        antique,
        10,
      )
    box(theatre, s * 3.66, y + 0.32, 0.23, 1.22, 0.055, 0.15, brass)
  }
  for (let k = 0; k < 4; k++) {
    const z = 2.1 + k * 1.25
    box(theatre, s * 4.56, 2.22, z, 0.32, 4.5, 1.24, wood)
    ball(theatre, s * 4.36, 2.93, z, 0.085, 0.135, 0.085, gold)
  }
}
for (let i = 0; i < 4; i++)
  for (let j = -4; j <= 4; j++) {
    if (!j) continue
    const x = j * 0.79,
      z = 3.3 + i * 0.94
    const y = 0.15 + i * 0.1
    ball(theatre, x, y, z, 0.35, 0.1, 0.34, velvetShade)
    ball(theatre, x, y + 0.16, z + 0.18, 0.35, 0.28, 0.095, velvet)
  }
// Three shutters have different medallions. Only the crescent carries a working release.
const targetXs = [-1.68, 0, 1.68],
  doorX = targetXs[2],
  door = moving(theatre, doorX - 0.4, 0, -0.52)
const lightBehind = new T.MeshBasicMaterial({ color: 0xffdf98 })
box(theatre, doorX, 1.68, -0.69, 0.8, 1.2, 0.08, lightBehind)
for (const [x, i] of targetXs.map((x, i) => [x, i])) {
  const p = i === 2 ? door : theatre,
    dx = i === 2 ? 0.4 : x,
    dz = i === 2 ? 0 : -0.52
  box(p, dx, 1.68, dz, 0.79, 1.22, 0.12, green)
  for (const s of [-1, 1])
    box(p, dx + s * 0.354, 1.68, dz + 0.071, 0.027, 1.12, 0.028, brass)
  for (const y of [1.14, 2.22])
    box(p, dx, y, dz + 0.08, 0.72, 0.032, 0.028, antique)
  iconPlate(p, dx, 1.83, dz + 0.085, 0.22, i)
}
ring(door, 0.64, 1.52, 0.116, 0.082, 0.015, gold)
const stageLamp = moving(theatre, 0, 1.15, 1.5)
lantern(stageLamp, lampLens)
const beamMat = new T.MeshBasicMaterial({
  color: 0xffdc89,
  transparent: true,
  opacity: 0.095,
  depthWrite: false,
  side: T.DoubleSide,
  blending: T.AdditiveBlending,
})
const beam = mesh(scene, new T.ConeGeometry(1, 1, 40, 1, true), beamMat)
const glowMap = paint(96, 96, (g) => {
  const a = g.createRadialGradient(48, 48, 0, 48, 48, 48)
  a.addColorStop(0, 'rgba(255,238,166,.72)')
  a.addColorStop(0.67, 'rgba(255,214,142,.34)')
  a.addColorStop(1, 'rgba(255,207,100,0)')
  g.fillStyle = a
  g.fillRect(0, 0, 96, 96)
})
const halo = mesh(
  scene,
  new T.PlaneGeometry(0.97, 0.97),
  new T.MeshBasicMaterial({
    map: glowMap,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
)
const modelGlow = mesh(scene, new T.PlaneGeometry(0.85, 0.56), halo.material)
modelGlow.position.set(0, 1.7, -1.075)
const focusLight = new T.PointLight(0xffc772, 0, 4, 1.5)
scene.add(focusLight)
function beamTo(from, to) {
  const v = from.clone().sub(to)
  beam.position.copy(from).lerp(to, 0.5)
  beam.scale.set(0.39, v.length(), 0.39)
  beam.quaternion.setFromUnitVectors(V(0, 1, 0), v.normalize())
}
box(bench, 0, -0.32, 0.2, 15, 0.63, 8.7, tableWood)
shadow(bench, 0, 0.003, 0, 8.4, 4.7)
for (let i = -3; i <= 3; i++)
  box(bench, 0, -0.001, i * 1.07, 15, 0.012, 0.016, black)
// Workbench props and the fly loft give the model a physical scale.
function spool(x, y, z) {
  cyl(bench, x, y, z, 0.16, 0.16, 0.32, antique)
  for (const dy of [-0.16, 0.16])
    cyl(bench, x, y + dy, z, 0.21, 0.21, 0.04, wood)
  for (let i = 0; i < 8; i++)
    cyl(bench, x, y - 0.125 + i * 0.035, z, 0.17, 0.17, 0.014, cream)
}
spool(-3.82, 0.19, 0.32)
spool(3.86, 0.19, -1.25)
const book = group(bench, -3.75, 0.045, 1.55)
book.rotation.y = 0.34
box(book, 0, 0.04, 0, 0.99, 0.075, 0.7, cream)
box(book, 0, 0.09, 0, 1.03, 0.031, 0.74, green)
for (let i = 0; i < 6; i++) {
  const backs = group(bench, (i - 2.5) * 3.1, 0, -6.5)
  box(backs, 0, 2.4, 0, 3.07, 5.1, 0.2, ebony)
  for (const x of [-1.32, 1.32])
    box(backs, x, 2.4, 0.125, 0.08, 4.36, 0.06, antique)
  for (const y of [0.27, 4.55])
    box(backs, 0, y, 0.14, 2.69, 0.08, 0.06, antique)
}
const practical = surface(0xffdb8a, 0.1, 0.3)
practical.emissive.set(0xffbe62)
practical.emissiveIntensity = 1.2
for (const x of [-5.3, 4.7]) {
  rod(bench, [x, 1.75, -5.62], [x, 2.35, -5.48], 0.044, antique)
  ball(bench, x, 2.45, -5.48, 0.15, 0.23, 0.15, practical)
}
box(theatre, 0, -0.19, 3, 11, 0.24, 16, ebony)
scene.add(new T.HemisphereLight(0xffecdb, 0x746776, 0.78))
const mainLight = new T.DirectionalLight(0xffdeaa, 2.6)
mainLight.position.set(-4, 8, 5)
scene.add(mainLight, mainLight.target)
mainLight.castShadow = true
Object.assign(mainLight.shadow.camera, {
  left: -6,
  right: 6,
  top: 6,
  bottom: -6,
  near: 0.4,
  far: 23,
})
mainLight.shadow.camera.updateProjectionMatrix()
mainLight.shadow.mapSize.set(1536, 1536)
mainLight.shadow.bias = -0.00032
mainLight.shadow.normalBias = 0.012
const rim = new T.DirectionalLight(0xbddce1, 1.06)
rim.position.set(4, 3, -4)
scene.add(rim)
const fill = new T.DirectionalLight(0xbfd2e0, 0.55)
fill.position.set(5, 1, 6)
scene.add(fill)
// The ratchet turns with the yoke; the brass pawl rests on the saw teeth.
const ratchet = moving(side, -0.04, 1.53, 0.175)
ring(ratchet, 0, 0, 0.04, 0.14, 0.021, antique)
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * TAU
  box(
    ratchet,
    Math.sin(a) * 0.147,
    Math.cos(a) * 0.147,
    0.04,
    0.055,
    0.063,
    0.037,
    brass,
  ).rotation.z = -a + 0.17
}
for (let i = 0; i < 4; i++) {
  const a = (i / 4) * TAU
  rod(
    ratchet,
    [0, 0, 0.049],
    [Math.sin(a) * 0.135, Math.cos(a) * 0.135, 0.049],
    0.012,
    brass,
  )
}
ball(ratchet, 0, 0, 0.06, 0.038, 0.038, 0.025, iron)
rod(side, [-0.27, 1.76, 0.21], [-0.14, 1.6, 0.22], 0.028, iron)
for (const x of [-0.8, 0.81])
  for (const y of [0.73, 1.72]) {
    ring(side, x, y, 0.139, 0.032, 0.006, antique)
    box(side, x, y, 0.149, 0.035, 0.006, 0.007, brass).rotation.z = -0.35
  }
for (const s of [-1, 1])
  for (const y of [1.59, 3.47]) {
    const plate = group(theatre, s * 3.65, y, 0.38)
    ball(plate, 0, 0.04, 0, 0.14, 0.19, 0.032, antique)
    rod(plate, [0, 0, 0.02], [0, 0.05, 0.17], 0.029, brass)
    ball(plate, 0, 0.19, 0.17, 0.077, 0.13, 0.077, practical)
  }
cyl(theatre, 0, 1.1, 1.5, 0.21, 0.26, 0.08, antique)
for (const x of [-0.2, 0.2])
  rod(theatre, [x, 1.06, 1.5], [x, 1.25, 1.5], 0.027, brass)
batch(model)
batch(theatre)
batch(bench)
for (const p of [model, theatre, bench])
  p.traverse((o) => {
    if (o.isMesh && !o.material.transparent) {
      o.castShadow = true
      o.receiveShadow = true
    }
  })
