'use strict'
const FISH = {
  silver: {
    name: '银梭鱼',
    depth: '浅礁 · 上层',
  },
  bream: {
    name: '金边鲷',
    depth: '浅礁 · 中层',
  },
  mint: {
    name: '青纹鲭',
    depth: '浅礁 · 下层',
  },
  rose: {
    name: '绯羽鲷',
    depth: '两处海域 · 下层',
  },
  moon: {
    name: '月灯鲳',
    depth: '沉舟湾 · 中层',
  },
  grouper: {
    name: '蓝点石斑',
    depth: '沉舟湾 · 深层',
  },
}
const CROPS = {
  radish: { name: '海萝卜', days: 1, yield: 2, price: 3 },
  onion: { name: '青葱', days: 2, yield: 3, price: 4 },
  tomato: { name: '金番茄', days: 3, yield: 4, price: 6 },
}
const RECIPES = [
  { name: '码头鲜鱼汤', fish: 'any', crop: null, price: 14 },
  { name: '萝卜煨银梭', fish: 'silver', crop: 'radish', price: 26 },
  { name: '葱油金边鲷', fish: 'bream', crop: 'onion', price: 35 },
  { name: '番茄青鲭锅', fish: 'mint', crop: 'tomato', price: 44 },
  { name: '绯羽萝卜烧', fish: 'rose', crop: 'radish', price: 40 },
  { name: '月灯葱香饭', fish: 'moon', crop: 'onion', price: 49 },
  { name: '石斑番茄煲', fish: 'grouper', crop: 'tomato', price: 64 },
]
const SITES = [
  { name: '风铃浅礁', depth: 26 },
  { name: '沉舟湾', depth: 46 },
  { name: '比奇堡水母田', depth: 18 },
]
const GOALS = [
  ['caught', 4, '带四尾野鱼回港', 18],
  ['harvested', 4, '收获四份蔬菜', 18],
  ['bred', 3, '育成三尾新鱼', 30],
  ['served', 8, '为八位客人出餐', 40],
]
const GEAR = {
  air: {
    name: '气瓶',
    desc: '每级多 25 秒基础氧气，一级开通沉舟湾。',
    cost: [32, 67],
  },
  bag: { name: '活鱼篓', desc: '每级增加 3 尾容量。', cost: [24, 53] },
  net: { name: '抄网', desc: '每级扩大网口，增加捕获距离。', cost: [28, 58] },
}
const WORLD = { w: 1620, h: 940 }
const KEY = 'chaoting.tidal-table.v1',
  BACKUP = KEY + '.previous'
const $ = (s) => document.querySelector(s),
  clamp = (v, a, b) => Math.max(a, Math.min(v, b))
const zeros = (table) =>
  Object.fromEntries(Object.keys(table).map((key) => [key, 0]))
function fresh() {
  return {
    day: 1,
    coins: 24,
    trips: 0,
    servedToday: 0,
    fish: zeros(FISH),
    discover: zeros(FISH),
    produce: { radish: 1, onion: 0, tomato: 0 },
    seeds: { radish: 4, onion: 3, tomato: 2 },
    feed: 3,
    bikini: { jars: 0, orders: 0, stack: [], grill: null },
    gear: { air: 0, bag: 0, net: 0 },
    plots: Array.from({ length: 6 }, () => null),
    pens: Array.from({ length: 3 }, () => null),
    stats: { caught: 0, bred: 0, harvested: 0, served: 0 },
    claimed: [],
    dive: null,
  }
}
let state = fresh(),
  hasSave = false,
  baseline = null,
  revision = 0,
  saveTime = '',
  saveIssue = '',
  recovered = false,
  conflict = false,
  active = false,
  page = 'title',
  place = '',
  seedChoice = 'radish'
const airMax = () => 85 + state.gear.air * 25,
  bagMax = () => 6 + state.gear.bag * 3,
  netRange = () => 83 + state.gear.net * 17
const dailySpecial = () => 1 + ((state.day - 1) % 6),
  orderLimit = () => 6
const whole = (x, lo = 0, hi = 99999999) =>
  Number.isSafeInteger(x) && x >= lo && x <= hi
const real = (x, lo, hi) => Number.isFinite(x) && x >= lo && x <= hi
const known = (obj, k) => typeof k === 'string' && Object.hasOwn(obj, k)
function validCounts(data, defs, max = 99999999) {
  return data && Object.keys(defs).every((k) => whole(data[k], 0, max))
}
function memberIds(list, count) {
  return (
    Array.isArray(list) &&
    list.length <= count &&
    list.every((x) => whole(x, 0, count - 1)) &&
    new Set(list).size === list.length
  )
}
function readRecord(raw) {
  if (typeof raw !== 'string' || raw.length > 250000)
    throw Error('档案大小或格式有误')
  const r = JSON.parse(raw),
    s = r?.state
  if (
    r?.game !== '潮汀小馆' ||
    ![1, 2].includes(r.version) ||
    !s ||
    !whole(r.revision) ||
    typeof r.at !== 'string' ||
    !Number.isFinite(Date.parse(r.at))
  )
    throw Error('无法识别这个游戏存档')
  if (r.version === 1) {
    s.bikini = { jars: 0, orders: 0, stack: [], grill: null }
    if (s.dive) s.dive.sampled = []
  }
  const b = s.bikini
  if (
    !b ||
    !whole(b.jars) ||
    !whole(b.orders) ||
    !Array.isArray(b.stack) ||
    b.stack.length > 6 ||
    !b.stack.every((k) => known(PARTS, k)) ||
    !(b.grill === null || real(b.grill, 0, 2)) ||
    (b.grill !== null && b.stack.length >= 6)
  )
    throw Error('快闪摊数据有误')
  if (
    !whole(s.day, 1) ||
    !whole(s.coins) ||
    !whole(s.trips, 0, 2) ||
    !whole(s.servedToday, 0, 6) ||
    !whole(s.feed) ||
    !validCounts(s.fish, FISH) ||
    !validCounts(s.discover, FISH) ||
    !validCounts(s.produce, CROPS) ||
    !validCounts(s.seeds, CROPS) ||
    !validCounts(s.gear, GEAR, 2) ||
    !validCounts(s.stats, { caught: 1, bred: 1, harvested: 1, served: 1 }) ||
    !memberIds(s.claimed, GOALS.length)
  )
    throw Error('经营数据不完整')
  if (
    !Array.isArray(s.pens) ||
    s.pens.length !== 3 ||
    !s.pens.every(
      (p) =>
        p === null ||
        (p &&
          known(FISH, p.type) &&
          whole(p.count, 1, 8) &&
          typeof p.fed === 'boolean'),
    )
  )
    throw Error('网箱数据有误')
  if (
    !Array.isArray(s.plots) ||
    s.plots.length !== 6 ||
    !s.plots.every(
      (p) =>
        p === null ||
        (p &&
          known(CROPS, p.crop) &&
          whole(p.age, 0, CROPS[p.crop].days) &&
          typeof p.water === 'boolean'),
    )
  )
    throw Error('菜园数据有误')
  const d = s.dive
  if (
    d !== null &&
    (!d ||
      !whole(d.site, 0, 2) ||
      (d.site === 1 && s.gear.air < 1) ||
      !memberIds(d.sampled, 10) ||
      (d.site !== 2 && d.sampled.length > 0) ||
      !whole(d.seed, 0, 0xffffffff) ||
      !real(d.t, 0, 99999) ||
      !real(d.x, 0, WORLD.w) ||
      !real(d.y, 0, WORLD.h) ||
      ![1, -1].includes(d.face) ||
      !real(d.air, 0, 85 + s.gear.air * 25) ||
      !memberIds(d.caught, 32) ||
      d.caught.length > 6 + s.gear.bag * 3 ||
      !memberIds(d.pearls, 2) ||
      s.trips < 1)
  )
    throw Error('航次数据有误')
  return r
}
function applyRecord(r) {
  state = r.state
  revision = r.revision
  saveTime = r.at
  hasSave = true
}
function loadLocal() {
  try {
    baseline = localStorage.getItem(KEY)
    if (baseline) {
      try {
        applyRecord(readRecord(baseline))
        return
      } catch {
        recovered = true
      }
    }
    const older = localStorage.getItem(BACKUP)
    if (older) applyRecord(readRecord(older))
  } catch {
    saveIssue = '本机存档不可读，可导入备份。'
  }
}
function record() {
  return {
    game: '潮汀小馆',
    version: 2,
    revision: revision + 1,
    at: new Date().toISOString(),
    state,
  }
}
function store() {
  if (!active || conflict) return false
  try {
    const current = localStorage.getItem(KEY)
    if (current !== baseline) {
      setConflict()
      return false
    }
    const r = record(),
      raw = JSON.stringify(r)
    if (current && current !== raw) {
      let ok = false
      try {
        readRecord(current)
        ok = true
      } catch {}
      if (ok) {
        try {
          localStorage.setItem(BACKUP, current)
        } catch {}
      }
    }
    localStorage.setItem(KEY, raw)
    baseline = raw
    revision = r.revision
    saveTime = r.at
    hasSave = true
    saveIssue = ''
    return true
  } catch {
    saveIssue = '本机无法写入，请导出备份。'
    return false
  }
}
function seeded(n) {
  return () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return n / 4294967296
  }
}
function population(d) {
  const r = seeded(d.seed),
    school = []
  const palette =
    d.site === 2
      ? ['silver', 'bream', 'rose']
      : d.site === 1
        ? ['silver', 'bream', 'moon', 'rose', 'grouper']
        : ['silver', 'bream', 'mint', 'rose']
  for (let i = 0; i < 32; i++) {
    let type, x, y
    if (i < 5) {
      type = i < 3 ? 'silver' : 'bream'
      x = 340 + i * 44
      y = 186 + (i % 2) * 33
    } else {
      const band = Math.floor(r() * palette.length)
      type = palette[band]
      x = 115 + r() * 1380
      y = 130 + band * (585 / (palette.length - 1)) + r() * 120
    }
    school.push({
      id: i,
      type,
      x,
      y,
      angle: r() * 6.28,
      swim: 0.24 + r() * 0.29,
      reach: 30 + r() * 71,
      scale: 0.83 + r() * 0.33,
    })
  }
  return school
}
function fishPosition(f, t) {
  const a = t * f.swim + f.angle
  return {
    x: f.x + Math.sin(a) * f.reach,
    y: f.y + Math.sin(t * 0.7 + f.angle) * 12 + Math.sin(a * 0.64) * 12,
    face: Math.cos(a) >= 0 ? 1 : -1,
  }
}
const pearlSites = [
  { x: 545, y: 736 },
  { x: 1265, y: 837 },
]
function overnight() {
  let grown = 0,
    ready = 0
  for (const p of state.plots) {
    if (!p) continue
    const c = CROPS[p.crop]
    if (p.water && p.age < c.days) {
      p.age++
      if (p.age === c.days) ready++
    }
    p.water = false
  }
  for (const p of state.pens) {
    if (!p) continue
    if (p.fed && p.count >= 2 && p.count < 8) {
      const add = Math.min(8 - p.count, p.count >= 4 ? 2 : 1)
      p.count += add
      state.stats.bred += add
      grown += add
    }
    p.fed = false
  }
  state.trips = 0
  state.servedToday = 0
  state.feed += 2
  state.day++
  return { grown, ready }
}
function eligibleFish(r) {
  return r.fish === 'any'
    ? Object.keys(FISH).find((k) => state.fish[k] > 0)
    : r.fish
}
function canServe(r) {
  const f = eligibleFish(r)
  return (
    state.servedToday < orderLimit() &&
    f &&
    state.fish[f] > 0 &&
    (!r.crop || state.produce[r.crop] > 0)
  )
}
function dishPrice(i) {
  return RECIPES[i].price + (dailySpecial() === i ? 8 : 0)
}
function ledgerText(obj, defs) {
  return (
    Object.entries(obj)
      .filter(([k, v]) => known(defs, k) && v > 0)
      .map(([k, v]) => defs[k].name + ' ×' + v)
      .join('、') || '无'
  )
}
