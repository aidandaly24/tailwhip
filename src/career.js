import { partyId, partyMask } from './party-rules.js'
import { validLevel } from './difficulty.js'
import { restoreRally } from './weekly.js'
import { awardMastery } from './mastery.js'
import { restoreDuel } from './duel.js'
export const crew = [
  ['Ember', 'Fox', 0],
  ['Reef', 'Shark', 0],
  ['Zippy', 'Bee', 100],
  ['Cinder', 'Dragon', 400],
  ['Pip', 'Frog', 750],
  ['Flurry', 'Hare', 1150],
  ['Bubbles', 'Axolotl', 1650],
  ['Orbit', 'Robot', 2250],
  ['Rook', 'Raven', 0, 'Land 3 tricks in a race'],
  ['Sol', 'Lion', 0, 'Win a Grand Prix cup'],
  ['Miso', 'Calico', 0, 'Finish Chapter 1 · The Runaway Trophy'],
  ['Riff', 'Penguin', 0, 'Finish 3 different Party modes'],
  ['Diesel', 'Elephant', 0, 'Finish Chapter 2 · After Hours'],
  ['Rex', 'Shepherd', 0, 'Beat the officer in Chapter 3'],
  ['Duchess', 'Snow Leopard', 0, 'Finish Chapter 4 · Kingdom Come'],
  ['Atlas', 'Gorilla', 0, 'Finish Chapter 5 · Legends Never Brake'],
  ['Zero', 'Mystery Driver', 0, 'Spot the golden wrench in the crowd'],
].map(([name, species, xp, secret], id) => ({ name, species, xp, id, secret }))
export const prizes = [15, 12, 10, 8, 6, 4, 2, 1]
export const cups = [
  { name: 'Summit Cup', tracks: [0, 2, 3, 1] },
  { name: 'Afterdark Cup', tracks: [6, 7, 8, 4] },
  { name: 'Horizon Cup', tracks: [9, 10, 11, 5] },
]
// Stable course IDs key local ghosts, cloud records and room votes.
export const trackOrder = cups.flatMap((cup) => cup.tracks)
export function trackOpen(p, id) {
  const index = trackOrder.indexOf(id)
  if (index < 0) return false
  return (
    p.testDrive === true ||
    index === 0 ||
    !!(p.legacyTracks & (1 << id)) ||
    p.records[id].some(Boolean) ||
    p.records[trackOrder[index - 1]].some(Boolean)
  )
}
// Old saves awarded access for medals as well as times. Carry those exact
// six-course entitlements forward without fabricating times for the new tracks.
function previousUnlocks(data) {
  if (data?.records?.length > 6) return n(data.legacyTracks, 63)
  const order = [0, 2, 3, 1, 4, 5]
  const old = [order.slice(0, 4), [1, 3, 4, 5], [5, 2, 0, 4]]
  const finished = (id) =>
    (Array.isArray(data?.records?.[id]) &&
      data.records[id].some((t) => Number.isFinite(t) && t > 0 && t < 86400)) ||
    old.some((tracks, i) => n(data?.cups?.[i]) && tracks.includes(id))
  let mask = 0
  for (const [i, id] of order.entries()) if (i && (finished(id) || finished(order[i - 1]))) mask |= 1 << id
  return mask
}
export function cupOpen(p, id, active = null) {
  if (!Number.isInteger(id) || !cups[id]) return false
  // Old profiles could start any cup. Honor earned medals and ongoing entries.
  return (
    p.testDrive === true ||
    id === 0 ||
    (active?.id ?? 0) >= id ||
    (p.cupPass ?? 0) >= id ||
    p.cups.slice(id - 1).some(Boolean)
  )
}
export function raceUnlocks(before, after, active) {
  const cup = cups.findIndex((_, i) => !cupOpen(before, i, active) && cupOpen(after, i))
  const tracks = trackOrder.filter((id) => !trackOpen(before, id) && trackOpen(after, id))
  return { cup, tracks }
}
export const medals = ['', 'Bronze', 'Silver', 'Gold']
export const parts = {
  outfit: ['Team', 'Alpine', 'Night Ops', 'Champion'],
  body: ['Sprint', 'Aero', 'Rally', 'Formula'],
  wheels: ['Steel', 'Snow', 'Carbon', 'Gold'],
  exhaust: ['Ion', 'Flare', 'Plasma', 'Aurora'],
}
export const labels = { outfit: 'Suit', body: 'Body', wheels: 'Wheels', exhaust: 'Exhaust' }
// Looks use the stars already earned for each individual driver.
export const alternate = [
  'Rally',
  'Riptide',
  'Jetstream',
  'Frostfire',
  'Hibiscus',
  'Rosé',
  'Lagoon',
  'Nova',
  'Scarlet',
  'Daybreak',
  'Matcha',
  'Sorbet', 'Foundry', 'Interceptor', 'Aurora', 'Heavyweight', 'Carbon',
]
export function lookNames(id) {
  return ['Signature', 'Classic', alternate[id], 'Gold']
}
export function canWear(p, id, look) {
  return (
    !!unlocked(p, crew[id]) &&
    Number.isInteger(look) &&
    look >= 0 &&
    look <= 3 &&
    (p.testDrive || look < 2 || p.stars[id] >= look)
  )
}
export function driverLooks(p, looks) {
  return crew.map(({ id }) => (canWear(p, id, looks?.[id]) ? looks[id] : 0))
}
export const prices = {
  outfit: [0, 200, 800, 1800],
  body: [0, 300, 1000, 2250],
  wheels: [0, 500, 1200, 2400],
  exhaust: [0, 150, 650, 1450],
}
export function partyCount(p) {
  let n = 0
  for (let bits = p.partyModes & partyMask; bits; bits &= bits - 1) n++
  return n
}
export function stampParty(p, contest) {
  if (p.testDrive || !contest.ended || !contest.target?.done || contest.target.dnf ||
      contest.directors.includes(contest.me) || !partyId(contest.id)) return false
  const bit = 1 << (contest.id - 1)
  if (p.partyModes & bit) return false
  p.partyModes = (p.partyModes || 0) | bit
  return true
}
export function storyProgress(p) {
  return (p.tour || 0) + (p.tour === 5 ? p.journey || 0 : 0)
}
export function storyStars(p) {
  return (p.badges || 0) | ((p.tour === 5 ? p.medallions || 0 : 0) << 5)
}
export function unlocked(p, k) {
  if (k?.id === 16) return !!p.testDrive || p.zero === true
  if (k?.id >= 12) return !!p.testDrive || storyProgress(p) >= (k.id - 10) * 5
  if (k?.id === 10) return !!p.testDrive || p.tour === 5
  if (k?.id === 11) return !!p.testDrive || partyCount(p) >= 3
  return (
    k && (p.testDrive === true || (k.id === 8 ? p.aerial : k.id === 9 ? p.cups.includes(3) : p.xp >= k.xp))
  )
}
export function mystery(p, id) {
  return (id < 10 || id >= 12) && !!crew[id]?.secret && !unlocked(p, crew[id])
}
// Keep the starting field consistent when a saved cup is resumed. A secret
// driver only takes a grid slot when the player explicitly races as them.
export function soloGrid(character) {
  const ids = [character]
  for (let i = 1; ids.length < 8 && i < crew.length; i++) {
    const id = (character + i) % crew.length
    if (!crew[id].secret) ids.push(id)
  }
  return ids
}
export function nextDriver(xp) {
  return crew.find((k) => !k.secret && k.xp > xp)
}
const make = ([title, key, target]) => ({ title, key, target })
const jobs = [
  ['Use 3 items', 'uses', 3],
  ['Get 3 drift boosts', 'slides', 3],
  ['Hit 4 boost strips', 'pads', 4],
  ['Land a trick', 'tricks', 1],
  ['Take a shortcut', 'shortcuts', 1],
  ['Slipstream twice', 'drafts', 2],
  ['Get 6 drift boosts', 'slides', 6],
  ['Use 8 items', 'uses', 8],
].map(make)
export function challenge(p, trial = false) {
  const pool = trial ? [jobs[1], jobs[2], jobs[3], jobs[4], jobs[6]] : jobs
  return pool[p.races % pool.length]
}
export function goals(p, now = new Date()) {
  // Use calendar days rather than fixed 24-hour intervals across DST changes.
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000)
  const week = Math.floor((day + 3) / 7)
  const daily = [
    ['Finish 2 races', 'finishes', 2],
    ['Use 5 items', 'uses', 5],
    ['Land 2 tricks', 'tricks', 2],
    ['Drift boost 5 times', 'slides', 5],
    ['Hit 6 boost strips', 'pads', 6],
  ]
  const weekly = [
    ['Finish 8 races', 'finishes', 8],
    ['Drift boost 32 times', 'slides', 32],
    ['Use 50 items', 'uses', 50],
    ['Land 10 tricks', 'tricks', 10],
  ]
  return [
    [day, daily, 'daily', 100],
    [week, weekly, 'weekly', 350],
  ].map(([id, pool, type, xp]) => {
    const q = make(pool[id % pool.length])
    return { ...q, type, id, xp, n: p[type]?.id === id ? Math.min(p[type].n, q.target) : 0 }
  })
}
const n = (v, max = 1e8) => (Number.isSafeInteger(v) && v > 0 ? Math.min(max, v) : 0)
const array = (v, len, cap) => Array.from({ length: len }, (_, i) => n(v?.[i], cap))
const period = (g) => ({ id: n(g?.id), n: n(g?.n) })
export function profile(data = {}) {
  const legacyTracks = previousUnlocks(data)
  const rally = restoreRally(data?.rally)
  return {
    ...(legacyTracks ? { legacyTracks } : {}),
    ...(n(data?.tour, 5) ? { tour: n(data.tour, 5), badges: n(data.badges, 31) } : {}),
    ...(data?.tour === 5 && n(data.journey,20) ? {
      journey: n(data.journey,20),
      medallions: n(data.medallions,0xfffff) & ((1 << n(data.journey,20))-1)
    } : {}),
    ...(data?.zero === true ? { zero: true } : {}),
    ...(data?.street && typeof data.street === 'object' ? {street: {
      strip:n(data.street.strip,5), highway:n(data.street.highway), pursuit:n(data.street.pursuit),
      drag:n(data.street.drag,120000), vmax:n(data.street.vmax,500),
    }} : {}),
    ...(n(data?.partyModes, partyMask) ? { partyModes: n(data.partyModes, partyMask) } : {}),
    mastery: array(data?.mastery, crew.length, 9999999),
    hiddenGear: n(data?.hiddenGear, (1 << crew.length) - 1),
    xp: n(data?.xp),
    races: n(data?.races),
    stars: array(data?.stars, crew.length, 3),
    cups: array(data?.cups, 3, 3),
    ...(n(data?.cupPass, cups.length - 1) ? { cupPass: n(data.cupPass, cups.length - 1) } : {}),
    aerial: data?.aerial === true,
    daily: period(data?.daily),
    weekly: period(data?.weekly),
    ...(rally ? { rally } : {}),
    records: Array.from({ length: trackOrder.length }, (_, i) =>
      Array.from({ length: data?.records?.[i]?.length > 4 ? 6 : 4 }, (_, j) => {
        const t = data?.records?.[i]?.[j]
        return Number.isFinite(t) && t > 0 && t < 86400 ? t : null
      }),
    ),
  }
}
export function newCup(id, character, level) {
  return {
    id,
    level,
    character,
    round: 0,
    totals: Array(8).fill(0),
    last: [],
    grid: soloGrid(character),
  }
}
export function podiumOrder(series) {
  return series.totals
    .map((_, i) => i)
    .sort((a, b) => series.totals[b] - series.totals[a] || series.last.indexOf(a) - series.last.indexOf(b))
}
export function scoreCup(series, ranking) {
  series.last = ranking.map((k) => k.i)
  ranking.forEach((k, i) => (series.totals[k.i] += prizes[i]))
  series.round++
  return series.round === 4 ? Math.max(0, 3 - podiumOrder(series).indexOf(0)) : 0
}
function gearDrops(before, next) {
  return Object.keys(parts).flatMap((key) =>
    parts[key]
      .map((name, i) =>
        prices[key][i] > before.xp && prices[key][i] <= next.xp
          ? name + ' ' + labels[key].toLowerCase()
          : null,
      )
      .filter(Boolean),
  )
}
// A private room can deliver the rival's finish after the local payout.
// Add only the marginal XP and unlocks, never a second race or daily reward.
export function resolveRevenge(career, reward, match) {
  if (!reward?.match?.pending || !match || match.pending) return
  reward.match = match
  if (!match.revenge) return
  const before = { ...career }
  career.xp += 35
  reward.gain += 35
  reward.bonuses.push(['Revenge', 35])
  reward.next = career
  reward.drops.push(...gearDrops(before, career))
  reward.unlocks.push(...crew.filter((k) => !unlocked(before, k) && unlocked(career, k)))
}
export function settle(before, car, rank, online, job = challenge(before), options = {}) {
  const next = profile(before)
  // This flag only travels in live race state. profile() never trusts it from a save.
  if (before.testDrive) next.testDrive = true
  const mastery = awardMastery(next, car, rank)
  const count = { ...car.stats, finishes: 1 }
  const complete = count[job.key] >= job.target
  const stars =
    online || car.trial
      ? 1 + Number(complete) + Number(complete && count.slides >= 5)
      : rank === 1
        ? 3
        : rank <= 3
          ? 2
          : 1
  const earned = Math.max(0, stars - next.stars[car.character])
  next.stars[car.character] += earned
  const bonuses = [
    ['Finish', 100],
    ['Revenge', online && options.revenge ? 35 : 0],
    ['Items', 5 * Math.min(5, count.uses)],
    ['Drifts', 5 * Math.min(5, count.slides)],
    ['Tricks', 10 * Math.min(3, count.tricks || 0)],
    ['Challenge', complete ? 50 : 0],
    ['Rival beaten', options.rivalWin && options.cup != null ? 25 : 0],
    ['New stars', earned * 20],
  ].filter((b) => b[1])
  if (count.tricks >= 3) next.aerial = true
  if (options.medal) {
    next.cups[options.cup] = Math.max(options.medal, next.cups[options.cup])
    bonuses.push([medals[options.medal], options.medal * 60])
  }
  for (const g of goals(next, options.now)) {
    const value = Math.min(g.target, g.n + (count[g.key] || 0))
    if (value >= g.target && g.n < g.target) bonuses.push([g.type === 'daily' ? 'Daily' : 'Weekly', g.xp])
    next[g.type] = { id: g.id, n: value }
  }
  const gain = bonuses.reduce((a, b) => a + b[1], 0)
  next.xp += gain
  next.races++
  const drops = gearDrops(before, next)
  const styles = [2, 3].filter((i) => before.stars[car.character] < i && next.stars[car.character] >= i)
  return {
    styles,
    mastery,
    driver: car.character,
    next,
    gain,
    bonuses,
    earned,
    job,
    complete,
    drops,
    unlocks: crew.filter((k) => !unlocked(before, k) && unlocked(next, k)),
  }
}
export function encodeSave(p, s, bests, active = null) {
  if (p.testDrive) throw Error('Test drives cannot be synced')
  const equipped = Object.keys(parts).map((k) => s[k] || 0)
  const looks = driverLooks(p, s.looks)
  const data = [profile(p), s.character, s.color, bests, equipped, active]
  if (looks.some(Boolean)) data.push(looks)
  return 'GP2-' + btoa(JSON.stringify(data))
}
export function decodeSave(raw) {
  const code = raw.trim()
  const legacy = code.startsWith('APEX1-')
  if ((!legacy && !code.startsWith('GP2-')) || code.length > 4096) throw Error('Invalid save code')
  const arr = JSON.parse(atob(code.slice(legacy ? 6 : 4)))
  if (!Array.isArray(arr)) throw Error('Invalid save code')
  const [data, character, color, bests, kit, active, looks] = legacy
    ? [{ xp: arr[0], races: arr[1], stars: arr[2] }, ...arr.slice(3)]
    : arr
  const career = profile(data)
  if (
    !data ||
    career.xp !== data.xp ||
    career.races !== data.races ||
    !Number.isInteger(character) ||
    !unlocked(career, crew[character]) ||
    !Number.isInteger(color) ||
    color < 0 ||
    color >= crew.length ||
    !Array.isArray(bests) ||
    bests.length !== 3 ||
    !bests.every((t) => t === null || (Number.isFinite(t) && t > 0 && t < 86400))
  )
    throw Error('Invalid save code')
  if (legacy) career.records[0].splice(0, 3, ...bests)
  const equipment = {}
  Object.keys(parts).forEach((k, i) => {
    const id = n(kit?.[i], 3)
    if (id && prices[k][id] <= career.xp) equipment[k] = id
  })
  return {
    career,
    character,
    color,
    bests,
    ...(!legacy && Array.isArray(looks) ? { looks: driverLooks(career, looks) } : {}),
    ...(active ? { active: validateCup(active, career) } : {}),
    ...(Object.keys(equipment).length ? { equipment } : {}),
  }
}

export function validateCup(a, p) {
  const index = (i, max) => Number.isInteger(i) && i >= 0 && i < max
  if (
    !a ||
    !index(a.id, cups.length) ||
    !validLevel(a.level) ||
    !index(a.round, 4) ||
    !index(a.character, crew.length) ||
    !unlocked(p, crew[a.character])
  )
    throw Error('Invalid cup')
  if (
    !Array.isArray(a.totals) ||
    a.totals.length !== 8 ||
    !a.totals.every((i) => index(i, a.round * 15 + 1)) ||
    !Array.isArray(a.last) ||
    a.last.length !== (a.round ? 8 : 0) ||
    new Set(a.last).size !== a.last.length ||
    !a.last.every((i) => index(i, 8))
  )
    throw Error('Invalid standings')
  const rivalry = restoreDuel(a.rivalry, a.round)
  return {
    ...newCup(a.id, a.character, a.level),
    round: a.round,
    totals: a.totals,
    last: a.last,
    ...(rivalry ? { rivalry } : {}),
  }
}
