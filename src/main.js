import {
  freezeMoment,
  cinematic,
  watchUI,
  lineResult,
  recentCrash,
  rememberCrash,
  recapPanel,
  recapText,
  weeklyRecap,
  shareCard,
} from './moments.js'
import { restoreBook, rivalSeries, rivalryPage, rivalryRecap } from './grudge.js'
import { party, sendPad, partyKeys, takeVault, saveVault, partyTick } from './party.js'
import { partyMenu, partyControls, partyHud, partyPodium, nextMap } from './party-ui.js'
import { games, battleId, partyMask, streetId, dragId } from './party-rules.js'
import { battleStep, battleFocus, switchFocus } from './battle.js'
import { battleHud, battleNames } from './battle-hud.js'
import {
  pursuitGoal,
  trophyRun,
  chapters as episodes,
  stage as storyStage,
  storyMenu,
  dialogue,
  storyShot,
  finishChapter,
  storyGrid,
} from './story.js'
import { banter, showBanter } from './banter.js'
import { recipes } from './fusion.js'
import { difficulty, validLevel } from './difficulty.js'
import { Arena, postArena } from './arena-client.js'
import { startPresence } from './presence.js'
import * as pit from './arena-ui.js'
import { signals } from './league.js'
import { ownsWrap, recordRally, weekAt, wrapKit } from './weekly.js'
import { weeklyClient } from './weekly-client.js'
import * as rallyUI from './weekly-ui.js'
import { sharedTables } from './social-config.js'
import { cupDuel } from './duel.js'
import { lessons, lessonDelta, lessonRun } from './school.js'
import { schoolMenu, lessonResult, coachPanel, coach, paceToggle } from './school-ui.js'
import { deviceClub, teamQuery, packGhost, unpackGhost } from './travel.js'
import { controller, feedback } from './feedback.js'
import { finishReel, honors, updatePlaces } from './replay.js'
import { replayStudio } from './studio.js'
import { standing, masteryPage, liveryXP } from './mastery.js'
import { clubsUI, ghostUI, linkId, memberId, postRace, linkResults } from './social.js'
import * as mobile from './steering.js'
import { startStyle, scoreStyle, styleFor } from './style.js'
import { canAimBack, deck, markLeader } from './items.js'
import { benchmark } from './benchmark.js'
import { raceMetrics, visits, bin, loading, deviceType } from './diagnostics.js'
import { cloudSync } from './sync.js'
import { courses, courseId, selectCourse, L, ramps } from './courses.js'
import { recording } from './ghost.js'
import {
  resolveRevenge,
  canWear,
  cupOpen,
  trackOpen,
  raceUnlocks,
  mystery, storyProgress,
  soloGrid,
  validateCup,
  driverLooks,
  newCup,
  scoreCup,
  podiumOrder,
  cups,
  unlocked,
  parts,
  prices,
  prizes,
} from './career.js'
import { crew, profile, settle, encodeSave, challenge } from './career.js'
import { Online, onlineUI, invite } from './online.js'
import { standings, roomOrder } from './scores.js'
import * as ui from './ui.js'
import { revGrid } from './start.js'
import { enable, drive, podiumMusic } from './sound.js'
import { setPieces,royalContact } from './royal-run.js'
import { sharedPickups } from './sim.js'
import { createView } from './view.js'
import { driver, advance, order, cpu, collide, mod } from './sim.js'
const el = (id) => document.getElementById(id),
  layer = el('layer')
const query = new URLSearchParams(location.search),
  test = query.has('qa'),
  testDrive = location.pathname === '/test-drive'
let cloud,
  bench = null,
  report = null,
  queuedRear = false,
  queuedSwap = false,
  queuedFuse = false,
  queuedRelease = false,
  queuedCorrection = 0,
  steering = null,
  aiming = null
let saved = true,
  preview = null,
  reward = null,
  racingName = null,
  boardTab = null,
  queuedItem = false,
  raceJob
function read(key) {
  if (testDrive) return null
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
let movie = null,
  lineRun = false,
  lineMargin = 0,
  waitingMoment = false
let destination = null, mapBack = 'races', volume = -1, stripBack = 'world'
let chapter = null,
  scene = null
let storyObjects=[]
let garageView=null, carChoice=0, roadChapter=null, airstripStage=-1
let contest = null,
  gameChoice = battleId,
  hostingGame = 0
let film = null,
  duel = null,
  lesson = null,
  slow = false,
  replay = null,
  studio = null,
  gamepad = null,
  watchCam = 0
const lowMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const attempts = lessons.map(() => 0),
  bestDrills = lessons.map(() => 0)
function resetFilm() {
  leaveStudio()
  replay = null
  watchCam = 0
  film = trial || bench || contest?.street || contest?.id === battleId ? null : finishReel(cars)
  duel =
    series && !online
      ? cupDuel(series, cars)
      : online && !online.publicRace && !contest
        ? rivalSeries(book, cars, online.epoch, courseId)
        : null
}
function showReplay(clip) {
  leaveStudio()
  replay = clip
  if (!clip) {
    renderUI()
    return
  }
  drive(null, false, false, settings)
  reward.watched = true
  clip.seek(0)
  layer.innerHTML = ui.screening(clip, film.highlights())
}
function leaveStudio() {
  studio?.dispose()
  studio = null
}
function seekReplay(fraction) {
  replay.paused = true
  replay.changed = true
  replay.seek(fraction)
  ui.playbackControls(replay)
}
function controlReplay(action) {
  if (action === 'link') {
    replay.paused = true
    ui.playbackControls(replay)
    const info = duel?.human && duel.result
    const gap = info?.gap || Math.max(0, Math.round((replay.gap || 0) * 1000))
    const run = freezeMoment(
      film.clip(replay.category),
      courseId,
      racerName(),
      gap,
      info?.revenge && replay.category === 'finish',
    )
    if (run) createLink(run, replay)
    return
  }
  if (action === 'stop') return showReplay(null)
  if (studio) return studio.action(action)
  if (action === 'studio') {
    studio = replayStudio(replay, layer, view, () => {
      leaveStudio()
      replay.changed = true
      layer.innerHTML = ui.screening(replay, film.highlights())
      ui.playbackControls(replay)
    })
    return
  }
  if (action === 'pause') {
    if (replay.paused && replay.progress === 1) replay.seek(0)
    replay.paused = !replay.paused
  } else if (action === 'camera') {
    replay.angle = (replay.angle + 1) % ui.filmAngles.length
    replay.changed = true
  } else if (action === 'next' || action === 'prev') {
    const list = film.highlights()
    const i = list.findIndex((h) => h.category === replay.category)
    return showReplay(film.clip(list[mod(i + (action === 'next' ? 1 : -1), list.length)].category))
  }
  ui.playbackControls(replay)
}
let masteryID = 0,
  inspectLevel = 1,
  turnTo = null
function inspectGear(level) {
  inspectLevel = level
  turnTo = [0, -1.88, -0.35, 0.58, -0.43, 0.17, -0.29][level - 1]
  if (test || lowMotion) angle = turnTo
}
function prestige(id) {
  return testDrive ? 2 : Math.max(1, standing(career.mastery[id]).prestige)
}
function inspectEarned(id) {
  const level = gear(id)
  inspectGear(level === 6 && prestige(id) >= 2 ? 7 : level)
}
function gear(id) {
  if ((career.hiddenGear >> id) & 1) return 1
  return testDrive ? 6 : standing(career.mastery[id]).level
}
let club = null,
  socialStatus = '',
  socialVersion = 0,
  ghostRun = null
const clubList = () =>
  Array.isArray(read('tw.clubs'))
    ? read('tw.clubs')
        .filter((c) => linkId(c?.id))
        .slice(0, 12)
    : []
const cloudLinks =
  !(test && query.has('portable')) && (sharedTables || ['localhost', '127.0.0.1'].includes(location.hostname))
const member = () => (testDrive ? null : linkId(cloud?.clubMember) || memberId())
const racerName = () => settings.nickname || crew[cars[0].character].name
function createLink(run, source) {
  shareCard(run, async () => {
    if (source.url) return source.url
    if (!cloudLinks) return location.origin + '/#moment=' + btoa(JSON.stringify(run))
    const { id } = await postRace({ op: 'momentShare', run })
    if (!linkId(id)) throw Error()
    return (source.url = location.origin + '/?moment=' + id)
  })
}
async function watchMoment(run) {
  const version = ++socialVersion
  mode = 'watchMoment'
  waitingMoment = true
  movie = null
  lineRun = false
  clear()
  renderUI()
  const id = linkId(query.get('moment'))
  let url
  try {
    if (!run) {
      if (id) {
        run = await postRace({ op: 'moment', id })
        url = location.origin + '/?moment=' + id
      } else if (location.hash.length < 180000 && location.hash.startsWith('#moment='))
        run = JSON.parse(atob(location.hash.slice(8)))
    }
    if (version !== socialVersion || mode !== 'watchMoment') return
    movie = cinematic(run)
    if (movie) {
      pickTrack(movie.m.track)
      movie.url = url
    }
  } catch {
    if (version !== socialVersion || mode !== 'watchMoment') return
  }
  waitingMoment = false
  renderUI()
}
function openChase() {
  socialVersion++
  club = null
  ghostRun = unpackGhost(location.hash.slice(7))
  mode = 'challengeGhost'
  socialStatus = ghostRun ? '' : 'This ghost link is incomplete.'
}
addEventListener('hashchange', () => {
  if (
    !testDrive &&
    !online &&
    view &&
    location.hash.startsWith('#chase=') &&
    ['home', 'results', 'challengeGhost'].includes(mode)
  ) {
    openChase()
    renderUI()
  }
})
function openDeviceClub(id, title, show = true) {
  socialVersion++
  club = deviceClub(id, title, history)
  socialStatus = ''
  try {
    localStorage.setItem(
      'tw.clubs',
      JSON.stringify(
        [{ id, name: club.name, device: true }, ...clubList().filter((c) => c.id !== id)].slice(0, 12),
      ),
    )
  } catch {}
  if (show) {
    mode = 'clubs'
    renderUI()
  }
}
async function socialPage(id, kind, title = null) {
  const stored = clubList().find((c) => c.id === id)
  if (kind === 'club' && (stored?.device || !cloudLinks))
    return openDeviceClub(id || crypto.randomUUID().replaceAll('-', ''), title || stored?.name)
  const v = ++socialVersion
  mode = kind === 'ghost' ? 'challengeGhost' : 'clubs'
  club = null
  ghostRun = null
  socialStatus = 'Connecting…'
  renderUI()
  try {
    if (title) id = (await postRace({ op: 'create', name: title })).id
    const data = await postRace({ op: kind, id, member: member() })
    if (v !== socialVersion) return
    if (kind === 'ghost') ghostRun = data
    else {
      club = { ...data, id }
      try {
        localStorage.setItem(
          'tw.clubs',
          JSON.stringify([{ id, name: data.name }, ...clubList().filter((c) => c.id !== id)].slice(0, 12)),
        )
      } catch {}
    }
    socialStatus = ''
  } catch (err) {
    if (v !== socialVersion) return
    socialStatus =
      err.message === 'This link has expired.' ? err.message : 'Unable to connect. Try again in a moment.'
  }
  renderUI()
}
async function shareTimeTrial() {
  const r = reward
  if (!r?.shareable || r.sharing || !trial || testDrive) return
  const run = tape.share()
  if (!run) return
  r.sharing = true
  renderUI()
  const name = settings.nickname || crew[run.character].name
  if (cloudLinks)
    try {
      r.shared = (await postRace({ op: 'share', run, name })).id
    } catch {}
  if (!r.shared) r.shared = packGhost(run, name)
  r.sharing = false
  if (r === reward && mode === 'results') renderUI()
}
const key = 'apexCareerV1'
const existing = read(key)
const book = restoreBook(existing?.rivals)
function rivalID() {
  if (testDrive) return undefined
  try {
    const old = linkId(localStorage.getItem('tw.duel'))
    if (old) return old
    const next = crypto.randomUUID().replaceAll('-', '')
    localStorage.setItem('tw.duel', next)
    return next
  } catch {
    return undefined
  }
}

let career = profile(existing?.career)
if (testDrive) career.testDrive = true
// Returning players from the previous build can still spot drivers they've earned
// but have never raced with. Thereafter the badge clears on selection.
let fresh = testDrive
  ? []
  : Array.isArray(existing?.fresh)
    ? existing.fresh
    : crew
        .filter(
          (k) =>
            k.id > 1 && unlocked(career, k) && !career.stars[k.id] && existing?.settings?.character !== k.id,
        )
        .map((k) => k.id)
function loadCup(data) {
  if (!data) return null
  try {
    // Rebuild the field from the player's driver. Older grids included
    // mystery drivers as CPUs. Keep each opponent's points in the same slot.
    return validateCup(data, career)
  } catch {
    return null
  }
}
let active = loadCup(existing?.active),
  history = existing?.history || [],
  series = null,
  modeChoice = 'quick',
  trackPage = 0,
  selectedCup = active?.id ?? 0,
  garageTab = 'look',
  wrapBack = 'garage',
  tryWrap = 0,
  tryLook = null,
  statsTab = 'goals',
  trial = false,
  tape = null,
  focusIndex = 0,
  podium = 0,
  menuTime = 0,
  queuedTrick = false,
  automation = false
let bests = existing?.bests ?? [0, 1, 2].map((i) => read('personalBest' + i))
if (!existing?.career?.records) {
  for (let i = 0; i < 3; i++) {
    const t = bests?.[i]
    if (Number.isFinite(t) && t > 0 && t < 86400) career.records[0][i] = t
  }
}
let settings = {
  track: testDrive ? cups[1].tracks[0] : 0,
  outfit: 0,
  body: 0,
  wheels: 0,
  exhaust: 0,
  nickname: '',
  fill: true,
  level: 1,
  quality: 'auto',
  cam: 0,
  steering: 'buttons',
  sensitivity: 1,
  driftAssist: false,
  haptics: true,
  diagnostics: true,
  color: 0,
  character: 0,
  blur: true,
  sound: true,
  music: true,
  voices: true,
  banter: true,
  ...(existing?.settings ?? read('apexPrefs') ?? {}),
}
if (!validLevel(settings.level)) settings.level = 1
if (!Object.hasOwn(mobile.modes, settings.steering)) settings.steering = 'buttons'
if (!unlocked(career, crew[settings.character])) settings.character = 0
settings.looks = driverLooks(career, settings.looks)
const metrics = window.raceHealth?.batch && !test && !testDrive
  ? raceMetrics(window.raceHealth.batch, undefined, deviceType(navigator.userAgent, navigator.maxTouchPoints))
  : null
function checkSelection() {
  settings.wrap = career.rally?.wear || 0
  if (!trackOpen(career, settings.track)) settings.track = 0
  if (!cupOpen(career, selectedCup, active)) selectedCup = active?.id ?? 0
}
checkSelection()
// Persist settings and progress together. Accept newer local progress from other tabs.
function syncCareer() {
  const current = read(key)
  if (!current?.career) return
  const combined=profile(current.career)
  const extra={}
  for (const k of ['badges','medallions','zero']) if (combined[k] || career[k]) extra[k]=k==='zero'?true:(combined[k]|career[k])
  for (const k of ['tour','journey','xp']) if(combined[k] || career[k]) extra[k]=Math.max(combined[k]||0,career[k]||0)
  if (combined.street||career.street){
    const a=combined.street||{},b=career.street||{}
    extra.street={}
    for(const k of ['strip','highway','pursuit','vmax'])extra.street[k]=Math.max(a[k]||0,b[k]||0)
    extra.street.drag=a.drag&&b.drag?Math.min(a.drag,b.drag):a.drag||b.drag||0
  }
  Object.assign(career,extra)
  const stamps = (current.career.partyModes | career.partyModes) & partyMask
  if (stamps) career.partyModes = stamps
  if (current.career.races <= career.races) return
  career = Object.assign(combined,extra)
  if (stamps) career.partyModes = stamps
  settings.looks = driverLooks(career, current.settings?.looks)
  fresh = current.fresh || []
  bests = current.bests
  if (!series) active = loadCup(current.active)
  checkSelection()
}
addEventListener('storage', (e) => {
  if (e.key !== key) return
  const before = career
  syncCareer()
  if (career !== before && mode === 'stats' && statsTab === 'goals') weekly.refresh()
  if (mode === 'home' || mode === 'invited' || mode === 'stats') renderUI()
})
function save() {
  if (testDrive) return
  try {
    localStorage.setItem(
      key,
      JSON.stringify({ career, settings, bests, active, history, fresh, rivals: book }),
    )
    saved = true
  } catch {
    saved = false
  }
  cloud?.saved()
}
save()

const weekly = weeklyClient(
  () => career,
  (prizes, dirty) => {
    if (dirty) save()
    if (reward?.next === career) reward.rally?.prizes.push(...prizes)
    drawRally()
  },
  !test || (!query.has('portable') && ['localhost', '127.0.0.1'].includes(location.hostname)),
)
function drawRally() {
  // Leave the rest of the podium (film, focus, scroll position) alone.
  const card = el('weekly-rally'),
    prize = el('weekly-prize')
  if (!card && !prize) return
  const active = layer.querySelector('#weekly-rally :focus, #weekly-prize :focus')?.dataset.action
  if (card) card.innerHTML = rallyUI.board(career.rally, weekly.state)
  if (prize && reward?.rally) prize.innerHTML = rallyUI.payout(reward.rally, career.rally, weekly.state)
  if (active) layer.querySelector('[data-action="' + active + '"]')?.focus({ preventScroll: true })
}
addEventListener('online', () => {
  if (weekly.state.offline && !testDrive) weekly.refresh()
})
const checkWeek = () => {
  if (!el('weekly-rally') || document.hidden) return
  if (weekly.state.week !== weekAt()) weekly.refresh()
  else drawRally()
}
document.addEventListener('visibilitychange', checkWeek)
setInterval(checkWeek, 60000)

function choose(id) {
  tryLook = null
  if (!crew[id] || !ui.listedDriver(career,crew[id])) return
  if (!unlocked(career, crew[id])) {
    preview = id
    return
  }
  preview = null
  fresh = fresh.filter((x) => x !== id)
  settings.character = settings.color = id
  if (mode === 'garage' || mode === 'home') view.greet(menuTime)

  save()
}
function archive() {
  if (!online || online.publicRace || !cars.length) return
  duel?.commit?.()
  if (duel?.human && reward?.match?.pending && duel.result) {
    syncCareer()
    resolveRevenge(career, reward, duel.settle())
    fresh = [...new Set([...fresh, ...reward.unlocks.map((k) => k.id)])]
  }
  ranking = [...cars].sort(roomOrder)
  const entries = ranking
    .filter((c) => !c.bot && c.done)
    .map((c) => ({
      name: c.name,
      character: c.character,
      time: c.done,
      you: !c.i,
      alias: c.alias || undefined,
      points: prizes[ranking.indexOf(c)],
    }))
  const epoch = online.epoch
  const scores = standings(online, true).map((s) => ({
    name: s.seat === cars[0].seat ? 'You' : s.name,
    points: s.points,
  }))
  history = [
    {
      epoch,
      scores,
      ...(club?.device ? { team: club.id } : {}),
      course: courseId,
      round: online.log.length + 1,
      entries,
    },
    ...history.filter((r) => r.epoch !== epoch),
  ].slice(0, 48)
}
import { fleet, streetStep, streetGame, streetGain } from './street.js'
import { streetMenu, streetRace, streetHud, streetResults } from './street-ui.js'
import { streetView } from './street-view.js'
import { glint,puzzle,findPlate,secretScreen,placeWrench } from './pit-secret.js'
let toolHunt=0,plateStep=0,wrongPlate=false,reveal=null,positionFind=null
function unlockZero(){
  if(!reveal)return
  syncCareer()
  career.zero=true
  toolHunt=plateStep=0;reveal=null
  fresh=[...new Set([...fresh,16])]
  save()
  change('home')
}
function secretAdvance(skip=false){
 if(!reveal)return
 if(skip||reveal.line===1)return unlockZero()
 reveal.line++;reveal.age=0
 renderUI()
}
import { stampParty } from './career.js'
import { isStreetRace, volumeOf, volumes, stampName } from './campaign.js'
import { speak, talking } from './story-voice.js'
function showScene(index, ending = false, summary = null) {
  clear()
  enable()
  chapter = index
  pickTrack(episodes[index].track)
  scene = storyStage(index, ending, summary)
  mode = 'scene'
  renderUI()
}
function sceneControl(action) {
  if (!scene) return
  if (action === 'pause') {
    scene.paused = !scene.paused
    renderUI()
    return
  }
  if (action === 'skip' || scene.line + 1 === scene.lines.length) {
    const { ending, index } = scene
    scene = null
    if (!ending && isStreetRace(episodes[index])) return openStreet(streetGame(episodes[index]),index)
    if (!ending) return start('story', index)
    return change('story')
  }
  scene.age = 0
  scene.line++
  renderUI()
}
function finish() {
  if (reward || bench) return
  const player = cars[0]
  metrics?.finish()
  if (!trial) window.raceHealth?.('finish')
  if (!testDrive && !online?.publicRace && film) rememberCrash(film, courseId, racerName())
  syncCareer()
  const before = career
  const match = duel?.settle(ranking)
  const medal = series ? scoreCup(series, ranking) : 0
  const result = settle(career, player, ranking.indexOf(player) + 1, !!online, raceJob, {
    cup: series?.id,
    rivalWin: match?.won,
    revenge: match?.revenge,
    medal,
  })
  career = result.next
  fresh = [...new Set([...fresh, ...result.unlocks.map((k) => k.id)])]
  reward = { ...result, match, medal, revealIndex: 0, style: styleFor(player) }
  if (!testDrive) reward.rally = recordRally(career, player.stats)
  if (chapter !== null) {
    const result = finishChapter(chapter, player, cars[1], career)
    if (chapter%5 === 4 && result.first && !testDrive) fresh.push(volumes[volumeOf(chapter)].prize)
    save()
    showScene(chapter, true, { ...result, gain: reward.gain, place: ranking.indexOf(player) + 1 })
    return
  }
  if (!online) {
    const col = trial ? 3 : difficulty(series?.level ?? settings.level).column
    const record = career.records[courseId]
    reward.pb = !record[col] || player.done < record[col]
    if (reward.pb) record[col] = player.done
    // Preserve pre-progression entries even if a returning player finishes off
    // the podium. New entries already have the required medal.
    if (series && !cupOpen(career, series.id)) career.cupPass = series.id
    reward.access = raceUnlocks(before, career, active)
    if (reward.access.cup >= 0) selectedCup = reward.access.cup
    if (courseId === 0 && col < 3) bests[col] = record[col]
    reward.best = record[col]
    if (series) active = series.round < 4 ? series : null
    if (tape) {
      reward.sectors = tape.timing.results()
      reward.ghostSaved = tape.finish()
      reward.shareable = !testDrive && !!tape.share()
      if (ghostRun) reward.versus = player.done - ghostRun.time
    }
  } else archive()
  save()
  podium = 0
  mode = 'results'
  if (online && cars.some((c) => c.i && !c.done && !c.offline)) {
    mode = 'spectate'
    focusIndex = ranking.find((c) => !c.done && !c.offline).i
  }
  if (!testDrive) weekly.refresh()
  renderUI()
}
function pickTrack(id) {
  if (courseId === id) return
  selectCourse(id)
  view.setCourse(id)
}
function spectate(dir) {
  const rivals = cars.filter((c) => (c.i || online?.watching) && !c.done && !c.offline)
  if (online?.watching && !rivals.length) return
  if (!rivals.length) {
    focusIndex = 0
    mode = 'results'
    archive()
    save()
  } else focusIndex = rivals[mod(rivals.indexOf(cars[focusIndex]) + dir, rivals.length)].i
  renderUI()
}
let view,
  mode = 'home',
  cars = [],
  time = 0,
  angle = 0,
  count = 0,
  last = 0,
  sim = 0,
  toast = '',
  until = 0,
  ranking = []
const inputs = new Set()
const tricks = mobile.trickBuffer()
let online = null,
  exitPrompt = false
let dashboard = {}, presence
function showOnline(count) {
  const counter = layer.querySelector('.mode-card[data-action="pit"] small')
  if (counter) {
    const label = count >= 10000 ? count.toLocaleString('en-US', { notation: 'compact' }) : count
    counter.textContent = count ? label + ' online' : 'Online'
    counter.classList.toggle('online-count', !!count)
  }
  const feed = layer.querySelector('.pit-live')
  if (!feed) return
  if (dashboard.stale) {
    feed.textContent = count ? count.toLocaleString('en-US') + ' online · Updating queues…' : 'Checking the grid…'
  } else if (dashboard.data && !dashboard.data.error) feed.innerHTML = pit.feed(dashboard.data, count)
}
async function openPit(page = 'menu') {
  leave()
  cars = []
  clear()
  reward = film = club = lesson = series = tape = preview = null
  count = focusIndex = podium = 0
  trial = false
  mode = 'pit'
  const state = (dashboard = { page })
  layer.querySelector('.arena-screen article')?.scrollTo(0, 0)
  renderUI()
  const op = ['day', 'season', 'opening'].includes(page) ? page : 'list'
  try {
    const [data, user] = await Promise.all([
      postArena({ op }),
      cloud?.account && ['menu', 'profile', 'ranked', 'opening'].includes(page)
        ? postArena({ op: 'profile' }, cloud.account)
        : null,
    ])
    if (mode !== 'pit' || state !== dashboard) return
    Object.assign(state, { data, top: data.top, profile: user?.profile, error: data.error || user?.error })
  } catch {
    state.error = true
  }
  if (mode === 'pit' && state === dashboard) {
    const field = el('pit-name'),
      value = field?.value,
      flag = el('pit-flag')?.value,
      active = document.activeElement === field
    renderUI()
    if (field) {
      el('pit-name').value = value
      el('pit-flag').value = flag
      if (active) el('pit-name').focus()
    }
  }
}
setInterval(async () => {
  const target = el('pit-clock')
  if (target && online?.publicRace) target.textContent = pit.timer(online)
}, 250)
async function refreshQueues() {
  if (
    testDrive ||
    document.hidden ||
    mode !== 'pit' ||
    !['menu', 'rooms'].includes(dashboard.page) ||
    dashboard.polling
  ) return
  const current = dashboard
  current.polling = true
  let data
  try {
    data = await postArena({ op: 'list' })
  } catch {}
  current.polling = false
  if (current !== dashboard || mode !== 'pit') return
  current.stale = !Array.isArray(data?.rooms)
  if (!current.stale) current.data = data
  if (current.page === 'rooms') {
    if (!current.stale) renderUI()
  } else showOnline(presence?.read())
}
setInterval(refreshQueues, 12000)
document.addEventListener('visibilitychange', () => {
  if (mode !== 'pit') return
  if (document.hidden) {
    dashboard.stale = true
    showOnline(null)
  } else refreshQueues()
})
function warm(up) {
  if (!online?.publicRace || online.epoch) return
  clear()
  online.warming = up
  if (up) {
    pickTrack(online.course)
    const player = driver(0, settings.color, 0)
    Object.assign(player, {
      character: settings.character,
      trial: true,
      launched: true,
      look: settings.looks[settings.character],
    })
    cars = ranking = [player]
    trial = false
    reward = tape = lesson = series = duel = film = null
    sim = time = acc = count = focusIndex = until = 0
    raceJob = challenge(career)
    mode = 'race'
  } else {
    mode = 'lobby'
    cars = []
  }
  renderUI()
}
function openRoom(join, request) {
  enable()
  mode = 'lobby'
  preview = null
  let lastScore = ''
  const Session = request ? Arena : Online
  const network = !request ? 'friends' : request.kind === 'casual' ? 'public' : request.kind
  if (!request?.watch) metrics?.queue(network)
  online = new Session(
    request || join,
    settings.color,
    {
      refresh() {
        if (mode === 'lobby' || (mode === 'results' && online?.publicRace)) renderUI()
      },
      signal(c, n) {
        c.waveAt = time
        const alert = el('pit-signal')
        if (!alert) return
        alert.textContent = c.name + ' · ' + signals[n]
        if (!lowMotion)
          alert.animate(
            [{ transform: 'scale(.75)' }, { transform: 'scale(1.08)' }, { transform: 'scale(1)' }],
            260,
          )
        clearTimeout(alert.timer)
        alert.timer = setTimeout(() => (alert.textContent = ''), 3000)
      },
      quickPlay() {
        leave()
        openRoom(null, { kind: 'casual' })
      },
      available() {
        const room = online.room
        leave()
        openRoom(null, { kind: 'casual', room })
      },
      closed() {
        ranking = [...cars].sort(roomOrder)
        if (online.competitive && !online.verified) {
          cars[0].done = 0
          cars[0].offline = true
          ranking = [...cars].sort(roomOrder)
        }
        if (!reward && cars[0].done && (!online.competitive || online.verified)) finish()
        mode = 'results'
        focusIndex = 0
        renderUI()
      },
      connection: event => metrics?.network(event),
      error() {
        metrics?.network('failed')
        if (online.epoch) window.raceHealth?.('disconnect')
        clear()
        focusIndex = 0
        mode = 'lobby'
        cars = []
        renderUI()
        el('problem').textContent = online.error
      },
      score() {
        if (mode === 'results') {
          const score =
            cars.map((c) => c.done || c.offline || 0).join('/') +
            (online.publicRace ? online.members.map((p) => p.signal?.at).join() : '')
          if (score !== lastScore) {
            if (reward) {
              archive()
              save()
            }
            renderUI()
          }
          lastScore = score
        }
      },
      lobby() {
        contest = null
        reward = film = null
        focusIndex = 0
        mode = 'lobby'
        cars = []
        renderUI()
      },
      race(players) {
        if (!online.watching)
          window.raceHealth?.(online.publicRace ? (online.kind === 'casual' ? 'public' : online.kind) : 'friends')
        online.warming = false
        boardTab = null
        roadChapter=null;airstripStage=-1
        if (!streetId(online.game)&&online.game !== battleId) pickTrack(online.course)
        focusIndex = podium = 0
        trial = false
        tape = series = null
        reward = null
        raceJob = challenge(career)
        lastScore = ''
        cars = players
        contest = online.game ? party(online.game, cars, online) : null
        if(contest?.primary&&!contest.street&&contest.id!==battleId)sharedPickups(cars,settings.level)
        if (!online.watching && !online.director)
          metrics?.start(network, courseId, online.game ? online.character : cars[0].character, online.game)
        else metrics?.leave()
        if (!online.watching) startStyle(cars[0])
        resetFilm()
        mode = online.watching ? 'spectate' : 'race'
        count = Math.max(0, (online.epoch - online.now()) / 1000)
        sim = 0
        time = 0
        until = 0
        toast = ''
        acc = 0
        exitPrompt = false
        ranking = [...cars].sort(order)
        clear()
        renderUI()
      },
    },
    settings.character,
    {
      ...settings,
      account: cloud?.account,
      model:carChoice,
      game: request || join || club ? 0 : hostingGame,
      alias: request ? undefined : rivalID(),
      nickname: request ? settings.league?.name || crew[settings.character].name : settings.nickname,
      club: club?.device ? undefined : club?.id,
      member: club && !club.device ? member() : undefined,
      gear: gear(settings.character),
      prestige: prestige(settings.character),
    },
  )
  if (club?.device) online.url += '&' + teamQuery(club)
  renderUI()
}
function leave() {
  metrics?.leave()
  online?.close()
  online = null
  contest = null
  exitPrompt = false
  if (invite() || query.has('club') || query.has('ghost'))
    window.history.replaceState(null, '', location.pathname)
}
async function copyLink() {
  const field = el('link'),
    button = el('copy')
  try {
    await navigator.clipboard.writeText(online.url)
    button.textContent = 'Copied!'
  } catch {
    field.focus()
    field.select()
    if (document.execCommand('copy')) button.textContent = 'Copied!'
    else button.textContent = 'Select link'
  }
}
function onlineStep(dt) {
  count = (online.epoch - online.now()) / 1000
  if (count > 5.7) count = 5.7
  // An arena has a free start. No launch bonus for the room captain.
  if (mode === 'race' && !contest?.street && contest?.id !== battleId && !cars[0].launched)
    revGrid(cars[0], count, revPressed(), dt)
  if (count > 0) {
    hud()
    return
  }
  if (contest?.ended) return endParty()
  const behind = -count - sim
  if (behind > 0.45 && !online.competitive) sim += behind - 0.2
  if (online.watching) {
    time = sim = Math.max(0, -count)
    online.move(dt)
    ranking = [...cars].sort(roomOrder)
    if (cars[focusIndex]?.offline || cars[focusIndex]?.done) spectate(1)
    return
  }
  if (online.closed) return
  acc = Math.min(0.5, Math.max(0, -count - sim))
  while (acc >= 1 / 120 && online?.epoch) {
    lapTick(1 / 120)
    acc -= 1 / 120
  }
  online.move(dt)
  ranking = [...cars].sort(roomOrder)
  if (contest) {
    if (contest.ended) return endParty()
    if (!exitPrompt) hud()
    return
  }
  if (cars[0].done && mode === 'race' && (!online.competitive || online.verified)) {
    finish()
    return
  }
  if (mode === 'spectate') {
    if (cars[focusIndex]?.done || cars[focusIndex]?.offline) spectate(1)
    return
  }
  if (mode === 'results') {
    // A delayed finish can arrive via the fast channel between HTTP updates.
    if (duel?.human && reward?.match?.pending && duel.opponent.done && !duel.opponent.offline) {
      archive()
      save()
      if (!replay) renderUI()
    }
    return
  }
  const status = el('net')
  if (status)
    status.textContent =
      online.competitive && cars[0].done && !online.verified
        ? 'Verifying finish…'
        : online.retrying
          ? 'Reconnecting…'
          : cars.some((c) => c.offline)
            ? 'Driver disconnected'
            : ''
  if (!exitPrompt) hud()
}

function start(kind = 'quick', resume = null) {
  checkSelection()
  if (
    kind === 'cup' &&
    (!cupOpen(career, resume?.id ?? selectedCup, active) || (resume && resume.round >= 4))
  )
    return
  enable()
  if (!bench && (kind === 'quick' || kind === 'cup')) window.raceHealth?.('race')
  preview = reward = null
  contest = null
  chapter = kind === 'story' ? resume : null
  scene = null
  const practice = kind === 'lesson'
  lesson = null
  lineRun = kind === 'line' && !!movie
  trial = kind === 'trial' || practice || lineRun
  series = kind === 'cup' ? (resume ?? newCup(selectedCup, settings.character, settings.level)) : null
  if (series) {
    active = series
    save()
  }
  if (!trial) ghostRun = null
  if (kind !== 'party' || (!streetId(gameChoice)&&gameChoice !== battleId)) {
    pickTrack(
      lineRun
        ? movie.m.track
        : chapter !== null
          ? episodes[chapter].track
          : practice
            ? (lessons[resume].track ?? 0)
            : bench
              ? 0
              : trial && ghostRun
                ? ghostRun.track
                : series
                  ? cups[series.id].tracks[series.round]
                  : settings.track,
    )
  }
  storyObjects=chapter>=15?setPieces(chapter):[]
  raceJob = challenge(career, trial)
  focusIndex = podium = 0
  const char = series?.character ?? settings.character
  const grid = chapter !== null ? storyGrid(chapter) : (series?.grid ?? soloGrid(char))
  cars = Array.from({ length: trial ? 1 : 8 }, (_, i) => {
    const c = driver(i, (settings.color + i) % crew.length, trial ? 0 : i === 0 ? 5 : i === 5 ? 0 : i)
    c.character = grid[i]
    if (chapter !== null) {
      c.color = c.character
      c.rival = grid[i === 0 ? 1 : 0]
    }
    c.look = i ? 0 : settings.looks[c.character]
    c.wrap = i ? 0 : settings.wrap
    c.gear = i ? 1 : gear(c.character)
    c.prestige = i ? 1 : prestige(c.character)
    c.bot = i !== 0
    if (series?.round) {
      const pts = series.totals
      const close = pts
        .map((p, q) => ({ q, gap: Math.abs(p - pts[i]) }))
        .filter((x) => x.q !== i)
        .sort((a, b) => a.gap - b.gap)[0]
      c.rival = grid[close.q]
    }
    c.trial = trial
    for (const k of Object.keys(parts)) c[k] = i ? (i + c.character) % 4 : settings[k] || 0
    if (trial) c.x = 0
    return c
  })
  if(!trial&&(kind!=='party'||gameChoice<battleId))sharedPickups(cars,series?.level??settings.level)
  const streetStory=kind==='party'&&streetId(gameChoice)&&roadChapter!==null
  contest = kind === 'party' ? party(gameChoice,cars,null,{model:carChoice,event:streetStory?episodes[roadChapter]:null,stage:airstripStage}) : null
  if(contest?.street?.kind==='highway'&&!streetStory){
    const saved=read('tw.highway.v1'),previous=saved?.trace??saved
    if(Number.isInteger(saved?.model)&&fleet[saved.model])contest.street.ghostModel=saved.model
    if(Array.isArray(previous)&&previous.length<=6000&&previous.every(s=>Array.isArray(s)&&s.length===3&&s.every(Number.isFinite)))contest.street.ghost=previous
  }
  if (!bench && !practice && !lineRun)
    metrics?.start(streetStory?'story':kind, courseId, cars[0].character, contest ? gameChoice : 0)
  else metrics?.leave()
  resetFilm()
  if (!practice && !bench) startStyle(cars[0])
  if (practice) {
    automation = false
    lesson = lessonRun(resume, cars[0])
  }
  if (lineRun) movie.start(cars[0])
  tape = trial && !lesson && !lineRun ? recording(courseId, cars[0], career, ghostRun) : null
  mode = 'race'
  count = contest?.street || lesson ? 0 : lineRun ? 3 : 5.1
  sim = 0
  time = 0
  toast = ''
  until = 0
  ranking = [...cars].sort(order)
  clear()
  acc = 0
  renderUI()
}
function openStreet(id,index=null,stage=-1){
  contest=scene=chapter=lesson=series=tape=film=reward=null
  roadChapter=index
  airstripStage=stage
  gameChoice=id
  cars=[]
  trial=false
  focusIndex=0
  mode='party'
  clear()
  renderUI()
}
function finishStreet(){
  syncCareer()
  const h=contest.street,m=contest.target.motor, before=crew.map(k=>unlocked(career,k))
  const gain=testDrive?0:streetGain(h,m)
  h.gain=gain
  let personal=career.street||{highway:0,pursuit:0,vmax:0,strip:0,drag:0}
  if(!testDrive&&m.active&&m.reason!==9){
    career.xp+=gain
    career.street=personal
    if(!h.event&&m.travel>=40&&(h.kind!=='drag'||m.gear>1))stampParty(career,contest)
    if(!h.event&&!online&&h.kind==='highway'&&m.travel>personal.highway){
      personal.highway=Math.floor(m.travel)
      h.record=true
      try{localStorage.setItem('tw.highway.v1',JSON.stringify({model:m.model,trace:m.trace}))}catch{}
    }
    if(h.kind==='pursuit'&&m.bank>personal.pursuit){personal.pursuit=m.bank;h.record=true}
    if(m.best&&(!personal.drag||m.best*1000<personal.drag)){personal.drag=Math.round(m.best*1000);h.record=true}
    personal.vmax=Math.max(Math.round(m.top*3.6),personal.vmax||0)
  }
  if(airstripStage>=0&&m.qualified&&airstripStage===personal.strip)personal.strip=airstripStage+1
  const success=h.event&&m.qualified&&roadChapter!==null
  const result=success&&finishChapter(roadChapter,{stats:m,done:m.ended},{done:0},career)
  h.unlocks=crew.filter((k,i)=>!before[i]&&unlocked(career,k))
  fresh=[...new Set([...fresh,...h.unlocks.map(k=>k.id)])]
  save()
  count=0
  clear()
  if(success){
    contest=null
    return showScene(roadChapter,true,{...result,gain,place:0})
  }
  mode='partyResult'
  renderUI()
}
function endParty() {
  if (!contest || mode === 'partyResult') return
  metrics?.finish()
  if (contest.street) return finishStreet()
  if (!testDrive) {
    syncCareer()
    const hadRiff = unlocked(career, crew[11])
    if (stampParty(career, contest)) {
      if (!hadRiff && unlocked(career, crew[11])) fresh.push(11)
      save()
    }
  }
  mode = 'partyResult'
  count = 0
  clear()
  renderUI()
}
function revPressed() {
  return (
    !automation &&
    (gamepad?.gas || inputs.has('KeyW') || inputs.has('ArrowUp') || inputs.has('Rev')) &&
    !inputs.has('ArrowDown') &&
    !inputs.has('KeyS')
  )
}
function lapTick(dt) {
  if (mode !== 'race' && !(online && online.epoch && ['spectate', 'results'].includes(mode))) return
  const player = cars[0]
  if (count > 0) {
    count -= dt
    if (!lineRun && !contest?.street && contest?.id !== battleId) revGrid(player, count, revPressed(), dt)
    return
  }
  // On a busy frame an up/down pair can arrive between two simulation
  // ticks. Give the old drift its release before starting the next one.
  const releaseDrift = queuedRelease && player.heldDrift
  const controls = {
    gas: !!lesson || lineRun || gamepad?.gas || ui.touch || inputs.has('ArrowUp') || inputs.has('KeyW'),
    brake: gamepad?.brake || inputs.has('ArrowDown') || inputs.has('KeyS'),
    steer:
      (steering
        ? steering.mode === 'buttons'
          ? steering.axis
          : Math.max(-1, Math.min(1, steering.axis * (settings.sensitivity || 1)))
        : gamepad?.axis || null) ??
      +(inputs.has('ArrowRight') || inputs.has('KeyD')) - +(inputs.has('ArrowLeft') || inputs.has('KeyA')),
    driftAssist: settings.driftAssist,
    drift: !releaseDrift && (gamepad?.drift || inputs.has('Space') || queuedTrick),
    trick: !releaseDrift && tricks.sample(player, queuedTrick),
    touch: ui.touch,
    bank: inputs.has('KeyB') || gamepad?.party,
    duo: inputs.has('KeyV') || gamepad?.party,
    fuse: !aiming && (gamepad?.fuse || queuedFuse || inputs.has('KeyF')),
    swap: !aiming && (gamepad?.swap || queuedSwap || inputs.has('KeyX')),
    rear: gamepad?.rear || queuedRear || inputs.has('KeyQ'),
    use:
      gamepad?.use ||
      queuedItem ||
      inputs.has('KeyQ') ||
      inputs.has('ShiftLeft') ||
      inputs.has('ShiftRight') ||
      inputs.has('KeyE'),
  }
  if (player.rail && !controls.steer) controls.steer = queuedCorrection
  queuedCorrection = 0
  queuedRear = queuedItem = queuedFuse = queuedSwap = queuedRelease = false
  if (!releaseDrift) queuedTrick = false
  if (lesson && !lesson.begin(controls)) return
  if (lineRun) dt = Math.min(dt, Math.max(0, movie.m.length / 1000 - sim))
  sim += dt
  time = sim + (lineRun ? movie.m.start / 1000 : 0)
  if(contest?.street?.kind==='drag')controls.gas=!!revPressed()
  const keys = contest ? sendPad(contest, controls) : controls
  if(contest?.street){
    streetStep(contest,dt,c=>partyKeys(contest,c,keys,settings.level,automation))
    if(contest.ended&&!online)endParty()
    return
  }
  if (contest?.id === battleId) {
    battleStep(contest, dt, (c) => partyKeys(contest, c, keys, settings.level, automation))
    if (contest.ended && !online) endParty()
    return
  }
  if (contest && !contest.primary) {
    film?.record(sim)
    return
  }
  for (const c of cars) {
    if (c.local === false || c.done) continue
    const competitive = online?.competitive && !online.warming
    if (contest) takeVault(c)
    const raw = contest
      ? partyKeys(contest, c, keys, settings.level, automation)
      : c.i || (automation && (!competitive || ['localhost', '127.0.0.1'].includes(location.hostname)))
        ? cpu(c, player.d, series?.level ?? settings.level, cars)
        : controls
    const input = competitive ? online.input(raw) : raw
    const pinned = c.rail,d0=c.d
    advance(
      c,
      input,
      dt,
      time,
      c.i
        ? undefined
        : (msg) => {
            toast = msg
            until = sim + 1.08
          },
      competitive ? [c] : cars,
    )
    if(chapter>=15)royalContact(storyObjects,c,d0,time,c.i?null:msg=>{toast=msg;until=sim+1})
    // Center a pinned thumb only once. It can still slide away from the wall.
    // Leave brake, drift and item touches alone.
    if (c === player && pinned && c.railAssist && steering && steering.axis * pinned > 0) {
      steering.ignoreSide = pinned
      steering.axis = 0
      steering.pad.classList.remove('active')
    }
    if (contest) saveVault(c, dt)
  }
  if (online?.warming) {
    if (player.done) {
      player.d = 0
      player.lap = player.done = 0
      player.times = []
    }
    return
  }
  // Practice never enters the record, reward or championship paths.
  if (lesson) {
    if (lesson.tick(sim)) {
      attempts[lesson.id]++
      bestDrills[lesson.id] = Math.max(bestDrills[lesson.id], lesson.result.stars)
      mode = 'lessonResult'
      clear()
      renderUI()
    }
    return
  }
  if (lineRun) {
    if (sim + 0.000001 >= movie.m.length / 1000) {
      lineMargin = player.d - movie.ghost(sim).d
      mode = 'lineResult'
      clear()
      renderUI()
    }
    return
  }
  if (trial) tape.record(sim)
  if (contest) partyTick(contest, sim)
  if (!online?.competitive)
    for (let i = 0; i < cars.length; i++)
      for (let j = i + 1; j < cars.length; j++) {
        const a = cars[i],
          b = cars[j]
        if (!a.offline && !b.offline && (a.local || b.local)) collide(a, b)
      }
  if (mode === 'race') scoreStyle(player, sim)
  if (film) {
    if (Math.floor(sim * 10) !== Math.floor((sim - dt) * 10)) {
      updatePlaces(cars, sim)
      duel?.observe(sim)
      if (settings.banter !== false) banter(cars, sim)
    }
    film.record(sim)
  }
  if (contest) {
    if (contest.ended && !online) endParty()
    return
  }
  if (!online && player.done) {
    ranking = [...cars].sort(order)
    finish()
  }
}
function pause() {
  metrics?.pause()
  if (bench) {
    change('home')
    return
  }
  if (online?.warming) return warm(false)
  if (online && mode === 'race') {
    exitPrompt = !exitPrompt
    clear()
    renderUI()
    return
  }
  if (mode === 'paused' || mode === 'race') {
    mode = mode === 'race' ? 'paused' : 'race'
    clear()
    renderUI()
  }
}
let drag = null,
  dirty = 16
const pointers = new Map()
function clear() {
  inputs.clear()
  tricks.clear()
  queuedCorrection = 0
  queuedRear = queuedItem = queuedTrick = queuedFuse = queuedSwap = queuedRelease = false
  for (const b of pointers.values()) b.classList.remove('held', 'backwards')
  pointers.clear()
  steering?.pad.classList.remove('active')
  steering = aiming = null
  drag = null
}
function repaint() {
  dirty = 12
}
function revealing() {
  if (mode !== 'results' || !reward || online?.publicRace) return false
  return !!reward.unlocks[reward.revealIndex] || (reward.revealIndex === 0 && ui.hasRaceUnlock(reward))
}
function change(action) {
  let [kind, key, val] = action.split('-')
  if (replay) {
    if (kind === 'film') controlReplay(key)
    return
  }
  if (kind === 'film' && mode === 'results') {
    showReplay(film?.clip(key === 'play' ? undefined : key))
    return
  }
  if (kind === 'moment' && !online) {
    if (key === 'crash' && mode === 'stats') return void watchMoment(recentCrash()?.run)
    if (!movie) return
    if (key === 'race') return start('line')
    if (key === 'link') {
      movie.paused = true
      createLink(movie.m, movie)
      return
    }
    if (key === 'again') {
      movie.reset()
      lineRun = false
      mode = 'watchMoment'
      renderUI()
    }
    return
  }
  if (kind === 'recap' && mode === 'stats') {
    const row = weeklyRecap(history)
    if (row) shareCard(null, null, recapText(row))
    return
  }
  if (kind==='street'&&!online) return openStreet(streetId(+key)?+key:10)
  if(kind==='streetback'&&!online){
    if(roadChapter!==null){chapter=roadChapter;contest=null;return change('story')}
    if(airstripStage>=0){contest=null;volume=5;destination=null;mode='story';return renderUI()}
    return change('party')
  }
  if(kind==='car'&&mode==='party'&&fleet[+key]){
    carChoice=+key
    return renderUI()
  }
  if(kind==='lobbycar'&&online&&!online.epoch&&streetId(online.game)){
    online.model=carChoice=mod((online.model||0)+(key==='prev'?-1:1),3)
    online.pump()
    return renderUI()
  }
  if (kind==='dragcup'&&mode==='story'&&volume===5&&Number.isInteger(+key)&&+key>=0&&+key<5&&
      (testDrive||storyProgress(career)>=9&&+key<=(career.street?.strip||0)))return openStreet(dragId,null,+key)
  if(kind==='secret'&&!testDrive&&!career.zero&&!online){
   if(mode==='home'&&key==='wrench'){
    toolHunt=1;mode='wrench'
    clear();return renderUI()
   }
   if(mode==='garage'&&key==='bit'&&toolHunt===1){
    toolHunt=2;mode='locker';wrongPlate=false;plateStep=0
    clear();return renderUI()
   }
   if(mode==='reveal')return secretAdvance(key==='end')
  }
  if(kind==='plate'&&mode==='locker'&&toolHunt===2){
    const next=findPlate(plateStep,+key)
    wrongPlate=next!==plateStep+1
    plateStep=next
    if(plateStep===3){
      reveal={index:25,line:0,clock:0,age:0,ending:false,paused:false}
      mode='reveal'
      pickTrack(1)
      enable()
    }
    return renderUI()
  }
  if (kind === 'party' && !online) {
    if(streetId(gameChoice))gameChoice=battleId
    roadChapter=null;airstripStage=-1
    contest = scene = chapter = lesson = series = tape = film = reward = null
    trial = false
    mode = 'party'
    checkSelection()
    cars = []
    focusIndex = 0
    clear()
    pickTrack(0)
    return renderUI()
  }
  if (kind === 'watchkart' && mode === 'race' && contest?.id === battleId) return switchFocus(contest)
  if (kind === 'pickparty' && mode === 'party' && games[+key] && +key > 0) {
    gameChoice = +key
    return renderUI()
  }
  if (kind === 'partymap' && mode === 'party') {
    nextMap(settings, career, key === 'prev' ? -1 : 1)
    return renderUI()
  }
  if (kind === 'partyrun' && !online) return start('party')
  if (kind === 'partyhost' && mode === 'party') {
    hostingGame = gameChoice
    return change('friends-party')
  }
  if (kind === 'rule' && online && !online.epoch && !online.club && !online.slot && !online.publicRace) {
    const step=key==='prev'?-1:1
    online.game = streetId(online.game)?10+mod(online.game-10+step,3):mod((online.game||0)+step,battleId+1)
    online.pump()
    return renderUI()
  }
  if (kind === 'director' && online?.game === 3 && !online.epoch && online.slot) {
    online.director = !online.director
    online.pump()
    return renderUI()
  }
  if (kind === 'ballot' && contest?.id === 3 && +key >= 1 && +key <= 3) {
    contest.ballot = +key
    return
  }
  if (kind === 'spend' && contest && ['bank', 'duo'].includes(key)) {
    contest[key] = true
    return
  }
  if (kind === 'scene' && mode === 'scene') return sceneControl(key)
  if (kind==='world' && !online) {
    volume=-1
    destination=null
    chapter=scene=reward=null
    mode='story'
    return renderUI()
  }
  if (kind==='volume' && mode==='story' && volumes[+key] && (testDrive||storyProgress(career)>=5*(+key))){
    volume=+key
    destination=null
    return renderUI()
  }
  if ((kind==='isle'||kind==='stripnode') && mode==='story' && +key>=0 && +key<=4) {
    if(kind==='isle' && +key===destination && (testDrive||storyProgress(career)>=5*(+key)))return change('volume-'+key)
    destination=+key
    renderUI()
    layer.querySelector('[data-action="'+kind+'-'+key+'"]')?.focus({preventScroll:true})
    return
  }
  if (kind==='airstrip'&&!online) {
    if (!testDrive && storyProgress(career)<9) {
      const brief = layer.querySelector('.brief')
      if(brief) {
        brief.innerHTML='<small>Bonus island</small><h3>Airstrip Cup</h3><div>Finish Last Flight in Chapter 2 to unlock.</div>'
        const btn=layer.querySelector('.map-race')
        btn.dataset.action='volume-'+Math.floor(storyProgress(career)/5)
        btn.innerHTML='Current chapter '+ui.icon('right')
      }
      return
    }
    stripBack=mode==='party'?'street-12':'world'
    volume=5; mode='story'; destination=null
    return renderUI()
  }
  if (kind === 'pin' && mode === 'story' && episodes[+key] && volumeOf(+key)===volume) {
    destination = +key
    renderUI()
    layer.querySelector('[data-action="pin-' + destination + '"]')?.focus({preventScroll:true})
    return
  }
  if (kind === 'story' && !online) {
    if (mode !== 'scene' && mode!=='story' && chapter===null) mapBack = mode === 'home' ? 'home' : 'races'
    volume=chapter==null||chapter%5===4&&scene===null&&storyProgress(career)>chapter?-1:volumeOf(chapter)
    destination = null
    contest = chapter = scene = lesson = tape = film = series = reward = null
    trial = false
    cars = []
    mode = 'story'
    pickTrack(0)
    clear()
    renderUI()
    return
  }
  if (kind === 'chapter' && mode === 'story' && episodes[+key] && volumeOf(+key)===volume && (testDrive || +key <= storyProgress(career)))
    return showScene(+key)
  if (kind === 'school' && !online) {
    clear()
    lesson = tape = reward = duel = film = series = null
    trial = false
    cars = []
    mode = 'school'
    renderUI()
    return
  }
  if (kind === 'lesson' && !online && lessons[+key]) return start('lesson', +key)
  if (kind === 'slow' && (mode === 'school' || (mode === 'paused' && lesson))) {
    slow = key === '1'
    renderUI()
    return
  }
  if (kind === 'lens' && mode === 'spectate') {
    watchCam = (watchCam + 1) % 3
    renderUI()
    return
  }
  if (kind === 'benchmark' && !online) {
    report = null
    clear()
    bench = benchmark()
    automation = true
    start()
    return
  }
  if (kind === 'home' && (bench || report)) {
    bench = report = null
    automation = false
    if (query.has('benchmark')) window.history.replaceState(null, '', '/')
  }
  if (revealing()) {
    if (kind === 'wear' || kind === 'collect') {
      if (kind === 'wear' && !series && !online && reward.unlocks[reward.revealIndex]) {
        const id = reward.unlocks[reward.revealIndex].id
        choose(id)
        reward.equipped = id
      }
      reward.revealIndex++
      renderUI()
    }
    return
  }
  if (
    kind === 'prize' &&
    mode === 'results' &&
    reward?.styles?.includes(+key) &&
    canWear(career, reward.driver, +key)
  ) {
    settings.looks[reward.driver] = +key
    reward.worn = +key
    if (!online) cars[0].look = +key
    save()
    renderUI()
    return
  }
  if (kind === 'exitdrive' && testDrive) {
    location.assign('/')
    return
  }
  if (!cloud && (kind === 'sync' || kind === 'cloud')) return
  if (kind === 'practice' && testDrive && mode === 'paused' && !online && !trial) {
    if (key === 'pick') layer.innerHTML = ui.itemPractice(count <= 0, cars[0].character)
    else if (key === 'back') renderUI()
    else {
      const player = cars[0]
      const pair = key === 'fuse' && recipes[Number(val)]
      if (pair) key = pair[0]
      const counter = key === 'block' && count <= 0
      if (counter || (key === 'dodge' && count <= 0)) {
        player.crownCooldown = player.mark = 0
        if (counter) {
          player.shield = player.giant = player.comet = player.stun = player.immune = 0
          player.parryWindow = player.parry = player.hit = 0
        }
        markLeader(player, 1.6, 0)
      } else if (!deck.includes(key)) return
      if (key !== 'dodge') {
        player.pending = player.reserve = player.pendingReserve = null
        player.reserveLoot = player.guard = player.trail = 0
        player.guardItem = null
        player.roll = player.wait = 0
        player.heldUse = player.heldSwap = false
        if (pair) {
          player.reserve = pair[1]
          player.reserveLoot = deck.indexOf(pair[1]) + 1
          player.heldFuse = false
        }
        player.item = counter ? 'nitro' : key
        player.loot = deck.indexOf(player.item) + 1
        if (counter) {
          player.reserve = 'shield'
          player.reserveLoot = deck.indexOf('shield') + 1
        }
      }
      pause()
    }
    return
  }
  if (kind === 'chooser' && testDrive && mode === 'paused' && !online) {
    change('home')
    change('races')
    return
  }
  if (kind === 'cloud') {
    cloud.run(key)
    return
  }
  if (kind === 'sync') {
    if (online?.error) leave()
    mode = 'sync'
    renderUI()
    cloud.run('refresh')
    return
  }
  if (mode === 'sync') cloud.reset()
  if (kind === 'home') racingName = null
  if (kind === 'share' && key === 'copy') {
    const f = el('social-link')
    if (f)
      navigator.clipboard
        ?.writeText(f.value)
        .then(() => {
          if (el('copy-social')) el('copy-social').textContent = 'Copied!'
        })
        .catch(() => f.select()) || f.select()
    return
  }
  if (!testDrive && kind === 'share' && key === 'ghost') return void shareTimeTrial()
  if (!testDrive && kind === 'ghostgo' && ghostRun) return start('trial')
  if (!testDrive && ['clubs', 'club', 'clubnew'].includes(kind)) {
    if (kind === 'club' && linkId(key)) return void socialPage(key, 'club')
    if (kind === 'clubnew') {
      const title = el('club-title')
        .value.replace(/[^a-zA-Z0-9 _.-]/g, '')
        .trim()
        .slice(0, 26)
      if (!title) {
        el('club-title').focus()
        return
      }
      return void socialPage(null, 'club', title)
    }
    socialVersion++
    club = null
    socialStatus = ''
    mode = 'clubs'
    renderUI()
    return
  }
  if (!testDrive && club && (kind === 'clubhost' || kind === 'clubjoin')) {
    const joining = kind === 'clubjoin' && linkId(club.room)
    window.history.replaceState(
      null,
      '',
      '/?' + (club.device ? teamQuery(club) : 'club=' + club.id) + (joining ? '&room=' + club.room : ''),
    )
    racingName = settings.nickname
    mode = joining ? 'invited' : 'host'
    renderUI()
    return
  }
  if (kind === 'pit') {
    if (key === 'save') {
      const g = (settings.league ??= {})
      g.name = ui.safeName(el('pit-name').value).trim()
      g.flag = +el('pit-flag').value
      save()
      key = 'menu'
    }
    return void openPit(key)
  }
  if (kind === 'gear' || kind === 'crest') {
    const g = (settings.league ??= {})
    g.flag = +el('pit-flag').value
    g.name = ui.safeName(el('pit-name').value).trim()
    if (kind === 'crest') g.badge = g.badge === +key ? null : +key
    else if (+key) g.paint = g.paint === +key ? 0 : +key
    else g.dress = !g.dress
    save()
    return renderUI()
  }
  if (kind === 'switchqueue') return online?.quickPlay?.()
  if (kind === 'queue') {
    leave()
    club = reward = film = null
    cars = []
    focusIndex = 0
    return openRoom(null, {
      kind: ['ranked', 'daily'].includes(key) ? key : 'casual',
      room: val,
      watch: key === 'watch',
      create: key === 'create',
    })
  }
  if (kind === 'warm' || kind === 'unwarm') return warm(kind === 'warm')
  if (kind === 'chat') {
    el('pit-talk').hidden = !el('pit-talk').hidden
    return
  }
  if (kind === 'say') {
    online.signal(+key)
    if (el('pit-talk')) el('pit-talk').hidden = true
    return
  }
  if (kind === 'flagme') {
    online.reporting = key
    return renderUI()
  }
  if (kind === 'reason') {
    online.report(online.reporting, +key)
    online.reporting = null
    return renderUI()
  }
  if (kind === 'friends') {
    if (key !== 'party') hostingGame = 0
    club = null
    racingName = settings.nickname
    mode = 'host'
    renderUI()
    return
  }
  if (kind === 'join' || kind === 'hostroom') {
    const field = el('room-name')
    if (!field) return
    settings.nickname =
      ui.safeName(field.value).trim() ||
      crew[settings.character].name + ' ' + (100 + Math.floor(Math.random() * 900))
    racingName = null
    save()
    openRoom(kind === 'join' ? invite() : null)
    return
  }
  if (kind === 'board') {
    boardTab = key
    renderUI()
    return
  }
  if (kind === 'launch') {
    online.start()
    return
  }
  if (kind === 'reset') {
    online.reset()
    return
  }
  if (kind === 'copy') {
    copyLink()
    return
  }
  if (kind === 'vote') {
    online.vote = +key
    online.pump()
  }
  if (kind === 'bots') {
    online.fill = !online.fill
    settings.fill = online.fill
    online.pump()
    save()
  }
  if (kind === 'rematch') {
    online.rematch()
    return
  }
  if (kind === 'watch') {
    spectate(key === 'prev' ? -1 : 1)
    return
  }
  if (kind === 'standings') {
    mode = 'results'
    focusIndex = 0
    archive()
    save()
    renderUI()
    return
  }
  if (kind === 'solo' || kind === 'newrace') {
    start(trial && mode === 'results' ? 'trial' : 'quick')
    return
  }
  if (kind === 'unlocked' && mode === 'results' && !online) {
    if (key === 'cup' && reward.access.cup >= 0) {
      selectedCup = reward.access.cup
      change('races-cup')
    } else if (reward.access.tracks.includes(+key) && trackOpen(career, +key)) {
      settings.track = +key
      save()
      start(trial ? 'trial' : 'quick')
    }
    return
  }
  if (kind === 'restart') {
    if (lineRun) return start('line')
    if (contest) return start('party')
    if (chapter !== null) return start('story', chapter)
    if (lesson) return start('lesson', lesson.id)
    start(series ? 'cup' : trial ? 'trial' : 'quick', series)
    return
  }
  if (kind === 'cupnext') {
    start('cup', series)
    return
  }
  if (kind === 'continue' && active) {
    start('cup', active)
    return
  }
  if (kind === 'launchsolo') {
    start(modeChoice)
    return
  }
  if (kind === 'races') {
    lesson = null
    mode = 'races'
    preview = null
    modeChoice = key || 'quick'
    trackPage = Math.max(
      0,
      cups.findIndex((c) => c.tracks.includes(settings.track)),
    )
  }
  if (kind === 'type') modeChoice = key
  if ((kind === 'page' || kind === 'returnpage') && cups[+key]) {
    trackPage = +key
    const list = cups[trackPage].tracks
    const open = list.find((id) => trackOpen(career, id))
    if (open !== undefined && !list.includes(settings.track)) settings.track = open
  }
  if (kind === 'cup' && cupOpen(career, +key, active)) selectedCup = +key
  if (kind === 'track') {
    if (!trackOpen(career, +key)) return
    settings.track = +key
    save()
  }
  if (kind === 'mastery' && mode === 'garage' && unlocked(career, crew[+key])) {
    masteryID = +key
    mode = 'mastery'
    inspectEarned(masteryID)
  }
  if (kind === 'inspect' && mode === 'mastery' && /^[1-7]$/.test(key)) {
    inspectGear(+key)
  }
  if (kind === 'dress' && mode === 'mastery' && +key === masteryID) {
    career.hiddenGear ^= 1 << masteryID
    inspectEarned(masteryID)
    save()
  }
  if (kind === 'garage') {
    mode = 'garage'
    garageTab = 'look'
    if(toolHunt===2)toolHunt=1
    tryLook = null
    preview = null
    angle = 0
  }
  if (kind === 'wraps' && !testDrive && (mode === 'stats' || mode === 'garage')) {
    wrapBack = mode
    mode = 'garage'
    garageTab = 'wraps'
    tryWrap = /^[1-8]$/.test(key) ? +key : settings.wrap || 0
    tryLook = preview = null
    angle = 0
  }
  if (kind === 'wraptry' && mode === 'garage' && garageTab === 'wraps' && /^[0-8]$/.test(key)) {
    tryWrap = +key
  }
  if (kind === 'wrapwear' && career.rally && /^[0-8]$/.test(key) && ownsWrap(career.rally, +key)) {
    settings.wrap = career.rally.wear = +key
    if (online) {
      online.kit = wrapKit(online.kit, +key)
      online.pump()
    }
    save()
    if (mode === 'results') return drawRally()
  }
  if (kind === 'category') {
    turnTo = null
    tryLook = null
    garageTab = key
  }
  if (kind === 'turn' && mode === 'garage' && garageTab === 'outfit') {
    turnTo = (turnTo ?? angle) + ((key === 'left' ? -1 : 1) * Math.PI) / 3
    if (test || lowMotion) angle = turnTo
    repaint()
    return
  }
  if (kind === 'look' && mode === 'garage' && garageTab === 'look' && /^[0-3]$/.test(key)) {
    const id = preview ?? settings.character
    if (canWear(career, id, +key)) {
      settings.looks[id] = +key
      tryLook = null
      save()
    } else tryLook = +key
  }
  if (kind === 'kit' && prices[garageTab]?.[+key] <= (testDrive ? Infinity : career.xp)) {
    settings[garageTab] = +key
    save()
  }
  if (kind === 'stats') {
    mode = 'stats'
    statsTab = key || 'goals'
    if (statsTab === 'goals' && !testDrive) weekly.refresh()
  }
  if (kind === 'rally') return weekly.refresh()
  if (kind === 'skip' && count > 3 && !online) count = 3
  if (kind === 'rename') {
    settings.nickname = el('nickname')
      .value.replace(/[^a-zA-Z0-9 _.-]/g, '')
      .trim()
      .slice(0, 14)
    save()
  }

  if (kind === 'sound') {
    settings.sound = !settings.sound
    if (settings.sound) enable()
    save()
  }
  if (kind === 'pause') {
    pause()
    return
  }
  if (kind === 'home') {
    if (
      movie || waitingMoment || query.has('moment') || query.get('party') === 'battle' ||
      location.hash.startsWith('#moment=')
    )
      window.history.replaceState(null, '', location.pathname)
    lineRun = waitingMoment = false
    movie = null
    scene = chapter = contest = null
    hostingGame = 0
    leave()
    if (club || ghostRun || location.hash.startsWith('#chase='))
      window.history.replaceState(null, '', location.pathname)
    socialVersion++
    club = ghostRun = null
    mode = 'home'
    cars = []
    lesson = series = tape = reward = null
    trial = false
    focusIndex = 0
    count = 0
    podium = 0
    cloud?.resume()
    pickTrack(0)
    clear()
    angle = 0
    preview = null
  }
  if (['settings', 'controls'].includes(kind)) {
    mode = kind
    preview = null
  }
  if (kind === 'driver') {
    choose(+key)
    turnTo = null
    angle = 0
  }
  if (kind === 'equip' && reward?.unlocks.length) {
    choose(reward.unlocks.at(-1).id)
    change('solo')
    return
  }
  if (kind === 'color') {
    settings.color = +key
    if (career.rally) settings.wrap = career.rally.wear = 0
    save()
  }
  if (kind === 'steering' && Object.hasOwn(mobile.modes, key)) {
    clear()
    settings.steering = key
    save()
  }
  if (kind === 'paces' && mode === 'races') {
    const picker = layer.querySelector('.difficulty .tabs')
    if (picker) {
      const all = [0,1,3,2,4].map(id => '<button data-action="set-level-' + id + '" aria-pressed="' +
        (settings.level === id) + '">' + difficulty(id).name + '</button>').join('')
      picker.innerHTML = all
      layer.querySelector('.pace-note').textContent = 'Select a pace for your rivals'
    }
    return
  }
  if (kind === 'set') {
    settings[key] = key === 'quality' ? val : JSON.parse(val)
    if (key === 'diagnostics') window.raceHealth?.preference?.(settings[key])
    save()
    if ((key === 'sound' || key === 'music') && settings.sound) enable()
    if (key === 'quality') view.resize()
  }
  renderUI()
}
layer.addEventListener('input', (e) => {
  if (replay && !studio && e.target.id === 'film-scrub') seekReplay(e.target.valueAsNumber / 1000)
  if (e.target.id === 'room-name') racingName = e.target.value
})
layer.addEventListener('submit', (e) => {
  e.preventDefault()
  if (e.target.id === 'club-form') change('clubnew')
  if (e.target.id === 'account-form') cloud?.run(e.target.dataset.op)
  if (e.target.id === 'room-form') change(mode === 'invited' ? 'join' : 'hostroom')
})
layer.addEventListener('click', (e) => {
  let action = e.target.closest('button')?.dataset.action
  if (action) change(action)
})
layer.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('button')
  // A primary touch starts a new sequence when all previous fingers are up.
  // A delayed or missing pointerup must not keep control of the next gesture.
  if (e.pointerType === 'touch' && e.isPrimary && steering?.touch)
    release({ pointerId: steering.id, type: 'pointercancel' })
  if (b?.dataset.key) {
    e.preventDefault()
    let key = b.dataset.key
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      // A second thumb can correct a held or orphaned direction. Forget
      // the first pointer so its eventual move/up cannot undo the new one.
      if (steering) {
        if (steering.mode !== 'buttons') return
        release({ pointerId: steering.id, type: 'pointercancel' })
      }
      const pad = b.closest('.steering'),
        rect = pad.getBoundingClientRect()
      steering = {
        ...mobile.begin('buttons', e.clientX, e.clientY, innerWidth, innerHeight, rect),
        touch: e.pointerType === 'touch',
        target: b,
        id: e.pointerId,
        pad,
      }
      turnThumb(e)
    } else if (key === 'KeyE' && (cars[0]?.battle?.weapon === 1 || canAimBack(cars[0]?.item))) {
      aiming = { id: e.pointerId, y: e.clientY, back: false, item: cars[0].battle?.weapon ?? cars[0].item }
    } else {
      inputs.add(key)
      if (key === 'KeyE') queuedItem = true
      if (key === 'KeyX') queuedSwap = true
      if (key === 'KeyF') queuedFuse = true
    }
    if (key === 'Space') queuedTrick = true
    pointers.set(e.pointerId, b)
    if (!capture(b, e)) return
    b.classList.add('held')
  } else if (
    !b &&
    mode === 'race' &&
    ui.touch &&
    !bench &&
    !exitPrompt &&
    !steering &&
    count <= 3 &&
    mobile.canStart(settings.steering, e.clientX, e.clientY, innerWidth, innerHeight)
  ) {
    const pad = el('steer-guide')
    if (!pad) return
    e.preventDefault()
    steering = {
      ...mobile.begin(settings.steering, e.clientX, e.clientY, innerWidth, innerHeight),
      touch: e.pointerType === 'touch',
      target: e.target,
      id: e.pointerId,
      pad,
    }
    pad.style.setProperty('--reach', steering.range + 'px')
    if (capture(layer, e)) turnThumb(e)
  } else if (
    !b &&
    (mode === 'home' || mode === 'garage' || mode === 'mastery') &&
    !e.target.closest('.build, .pit-sheet')
  ) {
    turnTo = null
    drag = { origin: e.clientX, start: angle, id: e.pointerId }
    layer.setPointerCapture(e.pointerId)
  }
})
function capture(target, e) {
  try {
    target.setPointerCapture(e.pointerId)
    return true
  } catch {
    // The contact may have ended while the main thread was busy.
    release({ pointerId: e.pointerId, type: 'pointercancel' })
    return false
  }
}
function turnThumb(e) {
  mobile.move(steering, e.clientX, e.clientY)
  if (steering.ignoreSide && steering.axis * steering.ignoreSide > 0) {
    steering.axis = 0
    return
  }
  steering.ignoreSide = 0
  // A quick press and release can both arrive between physics ticks.
  if (cars[0]?.rail * steering.axis < -0.085) queuedCorrection = steering.axis
  const { mode, pad, axis, center, y, dx, dy } = steering
  if (mode === 'buttons') pad.style.setProperty('--turn', axis)
  else {
    pad.style.transform = 'translate3d(' + center + 'px,' + y + 'px,0)'
    pad.firstElementChild.style.transform = 'translate3d(' + dx + 'px,' + dy + 'px,0)'
    document.querySelector('.drive-hint')?.remove()
  }
  steering.pad.classList.add('active')
}
layer.addEventListener('pointermove', (e) => {
  if (steering?.id === e.pointerId) {
    if (!e.buttons && e.pointerType !== 'touch') return release(e)
    turnThumb(e)
  }
  if (aiming?.id === e.pointerId) {
    aiming.back = e.clientY - aiming.y > 22
    pointers.get(e.pointerId)?.classList.toggle('backwards', aiming.back)
  }
  if (drag?.id === e.pointerId) {
    angle = drag.start + ((e.clientX - drag.origin) / innerWidth) * 5.6
    repaint()
  }
})
function release(e) {
  if (steering?.id === e.pointerId) {
    steering.pad.classList.remove('active')
    steering = null
  }
  let b = pointers.get(e.pointerId)
  if (b) {
    pointers.delete(e.pointerId)
    if (aiming?.id === e.pointerId) {
      if (e.type === 'pointerup' && (cars[0]?.battle?.weapon ?? cars[0]?.item) === aiming.item) {
        queuedItem = true
        queuedRear = e.clientY - aiming.y > 22
      }
      aiming = null
    }
    if (![...pointers.values()].includes(b)) {
      if (b.dataset.key === 'Space' && !gamepad?.drift) queuedRelease = true
      inputs.delete(b.dataset.key)
      b.classList.remove('held', 'backwards')
    }
  }
  if (drag?.id === e.pointerId) drag = null
}
// A browser can retarget the end of a gesture outside the control layer.
for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) addEventListener(name, release, true)
// Safari can finish a native touch without a matching pointer event reaching
// the pad. Use the native contact list only to reconcile steering. It must
// never fire an item, release Drift, or impose a time limit on a held turn.
function reconcileSteering(e) {
  if (steering?.touch && !mobile.stillTouching(steering, e))
    release({ pointerId: steering.id, type: 'pointercancel' })
}
for (const name of ['touchstart', 'touchmove', 'touchend', 'touchcancel'])
  addEventListener(name, reconcileSteering, { capture: true, passive: true })
addEventListener('pagehide', clear)
addEventListener('resize', () => {
  studio?.interrupt()
  if (replay) replay.changed = true
  if (mode === 'race' && ui.touch) clear()
  repaint()
  if (bench) bench = benchmark()
})
document.addEventListener('visibilitychange', () => {
  metrics?.pause()
  if (bench) bench = benchmark()
  if(mode==='reveal')speak(reveal,settings)
  if (mode === 'scene') speak(scene, settings)
  if (document.hidden) studio?.interrupt()
  if (document.hidden) clear()
})
addEventListener('keydown', (e) => {
  if (document.querySelector('dialog.moment-share[open]')) return
  if (studio) return studio.keydown(e)
  if (replay) {
    if (e.target.tagName === 'BUTTON' && ['Enter', 'Space'].includes(e.code)) return
    if (e.target.id === 'film-scrub' && e.code.startsWith('Arrow')) return
    if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault()
      seekReplay(replay.progress + (e.code === 'ArrowLeft' ? -0.025 : 0.025))
    }
    const action = {
      Escape: 'stop',
      Enter: 'stop',
      Space: 'pause',
      KeyC: 'camera',
      KeyN: 'next',
      KeyP: 'studio',
    }[e.code]
    if (action) {
      e.preventDefault()
      if (!e.repeat) controlReplay(action)
    }
    return
  }
  if (layer.inert) return
  if(mode==='reveal'&&['Escape','Enter','Space'].includes(e.code)){
    e.preventDefault();if(!e.repeat)secretAdvance(e.code==='Escape')
    return
  }
  if(e.code==='Escape'&&['locker','wrench'].includes(mode))return change(mode==='locker'?'garage':'home')
  if (mode === 'scene' && ['Escape', 'Space', 'Enter', 'ArrowRight'].includes(e.code)) {
    e.preventDefault()
    if (!e.repeat) sceneControl(e.code === 'Escape' ? 'skip' : 'next')
    return
  }
  if (['party', 'partyResult'].includes(mode) && e.code === 'Escape') return change(!online&&streetId(gameChoice)?'streetback':'home')
  if (mode === 'story' && e.code === 'Escape') return change(volume===-1?mapBack:volume===5?stripBack:'world')
  if (mode === 'story' && ['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].includes(e.code)) {
    e.preventDefault()
    const delta = e.code === 'ArrowRight' || e.code === 'ArrowDown' ? 1 : -1
    const current=Number(layer.querySelector('.map-pin[aria-pressed=true]')?.dataset.action.split('-')[1]||0)
    return change((volume<0?'isle-':volume===5?'stripnode-':'pin-')+ (mod(current+delta,5)+ (volume>0&&volume<5?5*volume:0)))
  }
  if (revealing() && e.target.tagName !== 'BUTTON') {
    if (!e.repeat && ['Escape', 'Enter', 'Space'].includes(e.code)) {
      e.preventDefault()
      change('collect')
    }
    return
  }
  if (e.target.matches('input,textarea') && e.code !== 'Escape') return
  if (
    lesson &&
    !e.repeat &&
    ((e.code === 'KeyR' && mode === 'race') ||
      (e.code === 'Enter' && mode === 'lessonResult' && e.target.tagName !== 'BUTTON'))
  ) {
    e.preventDefault()
    change('restart')
    return
  }
  if (e.code === 'Escape' && !e.repeat && ['school', 'lessonResult'].includes(mode)) {
    change(mode === 'school' ? 'races' : 'school')
    return
  }
  if (mode === 'home' && ['ArrowLeft', 'ArrowRight'].includes(e.code)) {
    e.preventDefault()
    const lineup = ui.visibleLineup(career)
    const index = lineup.findIndex((k) => k.id === (preview ?? settings.character))
    const next = mod(index + (e.code === 'ArrowLeft' ? -1 : 1), lineup.length)
    change('driver-' + lineup[next].id)
    return
  }
  if (
    mode === 'garage' &&
    garageTab === 'outfit' &&
    !mystery(career, preview) &&
    ['ArrowLeft', 'ArrowRight'].includes(e.code)
  ) {
    e.preventDefault()
    if (!e.repeat) change(e.code === 'ArrowLeft' ? 'turn-left' : 'turn-right')
    return
  }
  if (e.target.tagName === 'BUTTON' && ['Enter', 'Space'].includes(e.code) && (mode !== 'race' || exitPrompt)) return
  if (e.code === 'Escape' && !e.repeat) {
    if (mode === 'pit') return change(dashboard.page === 'menu' ? 'home' : 'pit')
    if (online?.publicRace && mode !== 'race') return change('pit')
    if (mode === 'garage' && garageTab === 'wraps') return change(wrapBack)
    if (
      [
        'controls',
        'settings',
        'host',
        'sync',
        'garage',
        'races',
        'stats',
        'invited',
        'clubs',
        'challengeGhost',
        'watchMoment',
        'lineResult',
        'mastery',
      ].includes(mode)
    )
      change('home')
    else if (mode === 'spectate') change('standings')
    else pause()
  }
  if (e.code === 'Enter' && !e.repeat && movie && ['watchMoment', 'lineResult'].includes(mode))
    return change('moment-race')
  if (e.code === 'Enter' && !online && ['home', 'results'].includes(mode)) {
    change(series?.round < 4 ? 'cupnext' : 'solo')
    return
  }
  if (mode === 'race') {
    if (!e.repeat && e.code === 'Space' && contest?.id === battleId && !contest.target.battle.tails) {
      e.preventDefault()
      return switchFocus(contest)
    }
    if (!e.repeat && e.code === 'Space' && count <= 0) queuedTrick = true
    if (!e.repeat && e.code === 'KeyF' && count <= 0) queuedFuse = true
    if (!e.repeat && e.code === 'KeyX' && count <= 0) queuedSwap = true
    e.preventDefault()
    inputs.add(e.code)
    if (!e.repeat && ['ShiftLeft', 'ShiftRight', 'KeyE', 'KeyQ'].includes(e.code)) {
      queuedItem = true
      queuedRear = e.code === 'KeyQ'
    }
  }
})
addEventListener('keyup', (e) => {
  if (e.code === 'Space' && inputs.has(e.code) && !gamepad?.drift) queuedRelease = true
  inputs.delete(e.code)
})
addEventListener('blur', () => {
  clear()
  if (mode === 'race' && !test && !online && !bench) pause()
})
function renderUI() {
  const returning = layer.dataset.menu === mode &&
    (['settings', 'controls', 'party', 'races', 'paused'].includes(mode) || exitPrompt)
  const scroll = returning ? layer.querySelector('.panel')?.scrollTop : 0
  const focusAction = returning ? document.activeElement?.dataset.action : null
  layer.dataset.menu = mode
  speak(mode==='reveal'?reveal:mode === 'scene' ? scene : null, settings)
  if (mode !== 'results') {
    leaveStudio()
    replay = null
  }
  if (mode === 'results' && replay) return
  repaint()
  positionFind=null
  if(mode==='wrench'||mode==='reveal')layer.innerHTML=secretScreen(mode==='reveal'?reveal:null,ui)
  if(mode==='locker')layer.innerHTML=puzzle(ui,plateStep,wrongPlate)
  if (mode === 'home') {
    layer.innerHTML = ui.menu(settings, career, preview, saved, fresh, cloud?.badge)
    if(!career.zero&&!testDrive&&!toolHunt){
      layer.insertAdjacentHTML('beforeend',glint(false))
      positionFind=placeWrench(layer.lastElementChild)
    }
    showOnline(presence?.read())
    if (cloud?.alert) document.querySelector('.career')?.classList.add('sync-alert')
  }
  if (mode === 'mastery')
    layer.innerHTML = masteryPage(
      standing(testDrive ? liveryXP : career.mastery[masteryID]),
      masteryID,
      crew[masteryID].name,
      !((career.hiddenGear >> masteryID) & 1),
      inspectLevel,
    )
  if (mode === 'garage') {
    layer.innerHTML =
      garageTab === 'wraps'
        ? `<section class="menu workshop">${ui.btn(wrapBack, 'Back', 'left', true)}${rallyUI.collection(career.rally, tryWrap, ui.icon)}</section>`
        : ui.garage(settings, career, garageTab, preview, fresh, tryLook)
    if(toolHunt&&garageTab!=='wraps'&&!career.zero)layer.insertAdjacentHTML('beforeend',glint(true))
  }
  if (mode === 'watchMoment')
    layer.innerHTML = waitingMoment
      ? ui.panel('Loading replay…', ui.btn('home', 'Cancel', 'home'))
      : watchUI(movie, ui)
  if (mode === 'lineResult') layer.innerHTML = lineResult(movie, lineMargin, ui)
  if (mode === 'party') layer.innerHTML = streetId(gameChoice)?streetMenu(ui,career,gameChoice,carChoice,episodes[roadChapter],airstripStage):partyMenu(ui, settings, career, gameChoice)
  if (mode === 'partyResult' && contest) layer.innerHTML = contest.street?streetResults(ui,contest):partyPodium(ui, contest, career)
  if (mode === 'story') layer.innerHTML = storyMenu(ui, career, settings.level, destination, volume===5?stripBack:mapBack,volume)
  if (mode === 'scene') layer.innerHTML = dialogue(scene, ui)
  if (mode === 'races')
    layer.innerHTML = ui.races(settings, career, modeChoice, selectedCup, active, trackPage)
  if (mode === 'stats') layer.innerHTML = ui.stats(settings, career, statsTab, history, cloud?.status, active)
  if (mode === 'stats' && statsTab === 'friends')
    layer
      .querySelector('.nickname')
      ?.insertAdjacentHTML('afterend', recapPanel(history, recentCrash(), ui) + rivalryPage(book, ui))
  if (mode === 'sync') layer.innerHTML = cloud.ui()
  if (mode === 'pit' || (mode === 'lobby' && online?.publicRace)) {
    const scroll = layer.querySelector('.arena-screen article')?.scrollTop || 0
    const focus = document.activeElement?.dataset.action
    layer.innerHTML = mode === 'pit' ? pit.hub(settings, dashboard, cloud?.account, presence?.read()) : pit.grid(online)
    layer.querySelector('.arena-screen article').scrollTop = scroll
    if (focus)
      Array.from(layer.querySelectorAll('button'))
        .find((b) => b.dataset.action === focus)
        ?.focus({ preventScroll: true })
  }
  if (mode === 'spectate') {
    layer.innerHTML = ui.spectator(cars[focusIndex], watchCam)
    if (online?.watching) {
      layer.querySelector('.watch .eyebrow').textContent = 'Spectating · Joining next grid'
      const button = layer.querySelector('[data-action=standings]')
      button.dataset.action = 'pit'
      button.textContent = 'Leave'
    }
  }
  if ((mode === 'lobby' && !online?.publicRace) || mode === 'invited' || mode === 'host') {
    const scroll = layer.querySelector('.panel:has(.votes)')?.scrollTop
    layer.innerHTML = onlineUI(
      online,
      mode,
      cars,
      mode === 'invited' || mode === 'host' ? ui.roster(settings, career, preview) : '',
      racingName ?? settings.nickname,
    )
    if (scroll && layer.querySelector('.votes')) layer.querySelector('.panel').scrollTop = scroll
  }
  if (mode === 'home' || mode === 'garage' || mode === 'host' || mode === 'invited') {
    const selected = layer.querySelector('.picked')
    if (selected) {
      const rail = selected.parentElement
      if (rail.scrollWidth > rail.clientWidth)
        rail.scrollLeft = selected.offsetLeft - rail.clientWidth / 2 + selected.offsetWidth / 2
    }
  }
  if (mode === 'clubs') layer.innerHTML = clubsUI(clubList(), club, socialStatus)
  if (mode === 'challengeGhost') layer.innerHTML = ghostUI(ghostRun, socialStatus)
  if (mode === 'host' && !testDrive && !club)
    layer
      .querySelector('[data-action=hostroom]')
      ?.insertAdjacentHTML('afterend', ui.btn('clubs', 'Race clubs', 'trophy'))
  if ((mode === 'host' || mode === 'invited') && club)
    layer.querySelector('h2').textContent = club.name || 'Club race'
  if (mode === 'lobby' && club)
    layer.querySelector('.eyebrow').textContent += club.name ? ' · ' + club.name : ' · Club race'
  if (mode === 'controls') layer.innerHTML = ui.controls(settings)
  if (mode === 'school') layer.innerHTML = schoolMenu(bestDrills, slow, settings)
  if (mode === 'lessonResult')
    layer.innerHTML = lessonResult(lesson, slow, attempts[lesson.id], bestDrills[lesson.id])
  if (mode === 'settings') layer.innerHTML = ui.prefs(settings, testDrive)
  if (mode === 'race') {
    if (exitPrompt)
      layer.innerHTML = ui.panel(
        'Leave the race?',
        '<p>The race continues while this menu is open.</p>' +
          ui.steeringChoices(settings) +
          ui.btn('pause', 'Keep racing', 'play', true) +
          ui.btn('home', 'Leave room', 'home'),
        ui.pauseSound(settings.sound),
      )
    else if(contest?.street)layer.innerHTML=streetRace(ui,settings,contest)
    else {
      layer.innerHTML =
        ui.racing(trial && !lesson?.block && !lesson?.mix, online, settings, duel) +
        (online ? '<div class="net" id="net"></div>' : '')
      if (lineRun) layer.querySelector('.hud').classList.add('segment')
      if (chapter !== null)
        layer.querySelector('.preamble small').textContent =
          'CHAPTER ' + stampName(chapter) + '  /  ' + episodes[chapter].goal
      if (contest) {
        const root = layer.querySelector('.hud')
        root.classList.add('party-race')
        if (contest.id !== battleId) root.insertAdjacentHTML('beforeend', partyControls(contest))
        root.querySelector('.preamble small').textContent = games[contest.id][0]
      }
      if (online?.publicRace) {
        layer.querySelector('.hud').classList.toggle('clean-run', online.competitive || online.warming)
        layer.insertAdjacentHTML('beforeend', pit.intro(online))
      }
      if (lesson) {
        layer.querySelector('.hud').classList.add('in-lesson')
        layer.insertAdjacentHTML('beforeend', coachPanel(lesson, slow))
      }
      if (bench)
        layer.insertAdjacentHTML(
          'beforeend',
          '<button class="meter" data-action="home"><b id="runTime">Warming up</b> · Stop test</button>',
        )
      hud()
    }
  }
  if (mode === 'paused')
    layer.innerHTML = ui.panel(
      'Paused',
      ui.steeringChoices(settings) +
        (lesson ? paceToggle(slow) : '') +
        ui.btn('pause', 'Resume', 'play', true) +
        (testDrive && !contest && !trial && !online ? ui.btn('practice-pick', 'Try a power-up', 'trophy') : '') +
        (contest?.street ? ui.btn('streetback','Leave event','left') : lesson
          ? ui.btn('school', 'Driving school', 'flag')
          : testDrive
            ? ui.btn('chooser', 'Change track', 'flag')
            : '') +
        ui.btn('restart', 'Restart', 'retry') +
        ui.btn('home', 'Main menu', 'home'),
      ui.pauseSound(settings.sound),
    )
  if (mode === 'results' && online) {
    const scroll = layer.querySelector('.finish article')?.scrollTop
    layer.innerHTML = online.publicRace
      ? pit.result(online, reward ? ui.winnings(reward, saved) : '')
      : onlineUI(online, mode, cars, rivalryRecap(duel, ui.face) + ui.winnings(reward, saved), null, boardTab)
    if (scroll && online.publicRace) layer.querySelector('.finish article').scrollTop = scroll
  } else if (mode === 'results') {
    layer.innerHTML = ui.results(cars, ranking, reward.best, reward, saved, series)
  }
  if (mode === 'results' && trial && reward) {
    layer.querySelector('.sector-sheet, .split')?.insertAdjacentHTML('afterend', linkResults(reward))
    if (reward.versus != null)
      layer.querySelector('.finish h2').textContent =
        Math.abs(reward.versus) < 0.005
          ? 'Dead heat'
          : (reward.versus < 0 ? 'Won by ' : 'Behind by ') + Math.abs(reward.versus).toFixed(2) + 's'
  }
  if (mode === 'results' && !trial && reward && !online?.publicRace) {
    const highlights = film?.highlights() || []
    const titles = honors(cars)
      .map(
        (a) =>
          '<div><small>' +
          a.label +
          '</small><b>' +
          ui.safeName(a.name) +
          '</b><em>' +
          a.points +
          '</em></div>',
      )
      .join('')
    const extra = ui.reelChoices(highlights) + (titles ? '<div class="honors">' + titles + '</div>' : '')
    const panel = layer.querySelector('.finish article')
    if (panel) {
      const payout = panel.querySelector('.payout')
      if (payout) payout.insertAdjacentHTML('beforebegin', extra)
      else panel.insertAdjacentHTML('beforeend', extra)
    }
    if (highlights[0]?.photo && !reward.watched && !revealing() && !lowMotion) {
      showReplay(film.clip())
      return
    }
  }
  if (revealing()) {
    for (const el of layer.children) el.inert = true
    layer.insertAdjacentHTML('beforeend', ui.reveal(reward, reward.revealIndex, !series && !online))
    if (!ui.touch) layer.querySelector('.reveal button')?.focus({ preventScroll: true })
  }
  if (mode === 'report') {
    const row = (label, v) => '<div class="row">' + label + '<b>' + v + '</b></div>'
    layer.innerHTML = ui.panel(
      report.fps + ' FPS',
      row('Median frame', report.median + ' ms') +
        row('95th percentile', report.p95 + ' ms') +
        row('Frames over 25 ms', report.slow + '%') +
        row('Final resolution', report.res) +
        '<p>20 seconds on Alpine GP with eight karts. Measured on this device. No XP or records changed.</p>' +
        ui.btn('benchmark', 'Run again', 'retry') +
        ui.btn('home', 'Main menu', 'home', true),
      'Performance · ' + settings.quality,
    )
  }
  if (returning) {
    const panel = layer.querySelector('.panel')
    if (scroll && panel) panel.scrollTop = scroll
    if (focusAction && !ui.touch) Array.from(panel?.querySelectorAll('button') || [])
      .find(b=>b.dataset.action === focusAction)?.focus({preventScroll:true})
  }
  if (mode === 'stats' || mode === 'results') drawRally()
  updateAudio()
}
function updateAudio() {
  const racing = (mode === 'race' && (!lesson || lesson.started)) || mode === 'spectate'
  drive(
    contest?.street?contest.target:contest?.id === battleId && racing ? battleFocus(contest) : cars[focusIndex],
    racing,
    mode === 'results',
    settings,
    contest?.street?Math.max(count,contest.street.count):count,
    !racing && !['race', 'lessonResult', 'results', 'paused', 'report'].includes(mode),
    mode === 'results' && !trial && podiumGrid()[0] === cars[0],
  )
}
// Mobile browsers require a user gesture. On touch devices the initial
// pointerdown may precede activation, so also resume at touch release.
function unlockAudio() {
  if (!settings.sound) return
  enable()
  updateAudio()
}
for (const type of ['pointerdown', 'pointerup', 'keydown'])
  addEventListener(type, unlockAudio, { capture: true, once: true })
function hud() {
  if(contest?.street){if(!exitPrompt)streetHud(contest,count); updateAudio();return}
  if (contest?.id === battleId) {
    if (!exitPrompt) battleHud(ui, contest, count, !!gamepad)
    updateAudio()
    return
  }
  ui.update(
    cars,
    ranking,
    sim,
    count,
    toast,
    until,
    raceJob,
    duel,
    tape?.timing.live(sim),
    !!lesson,
    !!gamepad,
  )
  if (lineRun) {
    if (count > 0) el('rev-prompt').textContent = 'Beat ' + movie.m.name + ' · Auto throttle'
    const diff = cars[0].d - movie.ghost(sim).d
    const text =
      count > 0
        ? 'Beat ' + movie.m.name + ' · Auto gas'
        : Math.abs(diff).toFixed(1) + ' m ' + (diff >= 0 ? 'ahead' : 'behind')
    const target = el('challenge')
    target.className = 'challenge line-lead'
    target.dataset.pace = diff >= 0 ? 'ahead' : 'behind'
    target.textContent = text
    el('timer').textContent = Math.max(0, movie.m.length / 1000 - sim).toFixed(2) + 's'
    el('tip').hidden = true
  }
  if (chapter !== null && !el('challenge').dataset.turn) {
    const target = el('challenge')
    const msg = pursuitGoal(chapter, cars[0], cars[1])
    if (target.textContent !== msg) target.textContent = msg
    target.classList.toggle('complete', msg.startsWith('★'))
  }
  if (contest) partyHud(contest, count, el('party-display'))
  if (settings.banter !== false) showBanter(ui, cars[0], sim, el('say'))
  if (lesson) coach(lesson, cars[0], settings.steering, !!gamepad)
  updateAudio()
}

let acc = 0,
  lastMenuFrame = 0
function podiumGrid() {
  if (mode !== 'results') return ranking
  if (series?.round === 4) return podiumOrder(series).map((i) => cars[i])
  if (online?.log.length === 3)
    return standings(online, true)
      .map((entry) => cars.find((c) => c.seat === entry.seat))
      .filter(Boolean)
  return ranking
}
const animate = !test || query.has('live')
function frame(now) {
  // Replays return early after drawing. Keep the next tick independent of the active scene.
  if (animate) requestAnimationFrame(frame)
  const dt = Math.min(0.25, (now - last) / 1000) || 0.016
  last = now
  const streetScreen=mode==='party'&&streetId(gameChoice)||contest?.street&&['race','paused','partyResult'].includes(mode)
  if(garageView&&!streetScreen){garageView.dispose();garageView=null}
  if(mode==='reveal'&&reveal){
    if(document.hidden)return
    reveal.age+=dt;reveal.clock+=dt
    view.draw({mode:'reveal',time:reveal.clock,preview:16,dt,gear:1,menuWrap:0})
    if(reveal.age>(reveal.line?3.9:2.93)&&(!talking()||reveal.age>8))secretAdvance()
    return
  }
  if (mode === 'scene' && scene) {
    if (storyShot(scene, view, document.hidden ? 0 : dt, lowMotion) && (!talking() || scene.age > 8)) sceneControl('next')
    return
  }
  if (mode === 'watchMoment' && movie) {
    if (movie.paused && !document.querySelector('dialog.moment-share[open]')) movie.paused = false
    if (movie.age === 6 && !dirty) return
    if (document.hidden) return
    const progress = movie.sample(dt)
    view.draw({
      mode: 'race',
      cars: movie.cars,
      ranking: [...movie.cars].sort(order),
      focusIndex: movie.m.focus,
      time: movie.time,
      dt: movie.paused ? 0 : dt,
      film: lowMotion ? null : progress,
      filmSide: movie.m.side,
      cut: !progress,
    })
    el('moment-progress').style.transform = 'scaleX(' + progress + ')'
    if (progress === 1) dirty = 0
    return
  }
  if (metrics && mode === 'race' && !bench && !online?.warming && settings.diagnostics)
    metrics.frame(now, !document.hidden && count <= 0 && !exitPrompt, settings.quality)
  const previousPad = gamepad
  gamepad = mode === 'race' && !exitPrompt ? controller() : null
  if (gamepad?.drift && !previousPad?.drift && count <= 0) {
    if (contest?.id === battleId && !contest.target.battle.tails) switchFocus(contest)
    else queuedTrick = true
  }
  if (bench && mode === 'race') {
    const stats = bench(now, count, document.visibilityState === 'visible')
    if (stats) {
      const { width, height } = view.renderer.domElement
      report = { ...stats, res: width + ' × ' + height }
      bench = null
      automation = false
      mode = 'report'
      cars = []
      clear()
      renderUI()
    }
  }
  if (online?.epoch && ['race', 'results', 'spectate'].includes(mode)) onlineStep(dt)
  else if (mode === 'race') {
    acc += lesson ? lessonDelta(dt, slow) : dt
    while (acc >= 1 / 120) {
      lapTick(1 / 120)
      acc -= 1 / 120
    }
    if (mode === 'race') hud()
  }
  if(mode==='party'&&streetId(gameChoice)||contest?.street&&['race','paused','partyResult'].includes(mode)){
    const showroom=mode==='party'
    const type=showroom?'showroom':contest.street.kind
    if(!garageView||garageView.type!==type){
      garageView?.dispose()
      garageView=streetView(view,type,settings)
    }
    if(!document.hidden&&(test||dirty>0||mode==='race'||showroom&&!lowMotion&&now-lastMenuFrame>32)){
      if(dirty>0)dirty--
      if(showroom){menuTime+=dt;lastMenuFrame=now}
      garageView.draw(showroom?null:contest,carChoice,lowMotion?0:menuTime,dt,mode==='race'&&!lowMotion)
    }
    return
  }
  if (replay && mode === 'results') {
    if (replay.paused && !replay.changed && !studio?.filming) return
    studio?.tick()
    if (replay.sample(dt)) {
      if (!studio) ui.playbackControls(replay)
      view.draw({
        mode: 'race',
        cars: replay.cars,
        ranking: [...replay.cars].sort(order),
        focusIndex: replay.focus,
        time: replay.time,
        dt: studio?.filming ? studio.dt : replay.paused ? 0 : dt,
        orbit: studio?.orbit,
        filmSide: replay.side,
        capture: !!studio,
        film: replay.angle === 0 ? replay.progress : null,
        lens: replay.angle === 2 ? 2 : replay.angle === 3 ? 1 : 0,
        cut: replay.changed,
      })
      replay.changed = false
      studio?.drawn()
      return
    }
    showReplay(null)
  }
  if (mode === 'race' && count <= 0 && !bench) feedback(cars[0], settings.haptics, ui.touch)
  const unlocking = revealing()
  if (mode === 'results' && !unlocking) {
    if (!podium && settings.sound && settings.music) podiumMusic()
    podium += dt
  }
  const inRace = ['race', 'paused', 'spectate', 'results', 'lessonResult'].includes(mode)
  if (!inRace) menuTime += dt
  if (mode === 'race' && !online) ranking = [...cars].sort(order)
  if (mode === 'spectate') drive(cars[focusIndex], true, false, settings)
  if (
    !unlocking &&
    ((inRace && mode !== 'paused' && mode !== 'lessonResult') ||
      test ||
      dirty > 0 ||
      ((mode === 'home' || mode === 'garage' || mode === 'mastery') &&
        document.visibilityState === 'visible' &&
        now - lastMenuFrame > 32))
  ) {
    if (dirty > 0) dirty--
    if ((mode === 'mastery' || (mode === 'garage' && garageTab === 'outfit')) && turnTo !== null) {
      const diff = turnTo - angle
      const arc = Math.atan2(Math.sin(diff), Math.cos(diff))
      angle += arc * (1 - Math.exp(-10 * Math.min(0.09, (now - lastMenuFrame) / 1000)))
      if (Math.abs(arc) < 0.002) {
        angle = turnTo
        turnTo = null
      }
    }
    if (!inRace) lastMenuFrame = now
    view.draw({
      mode: mode === 'lessonResult' ? 'paused' : mode,
      battle: inRace && contest?.id === battleId ? contest : null,
      cars,
      time: inRace ? time : menuTime,
      dt,
      angle,
      count,
      preview: mode === 'mastery' ? masteryID : preview,
      concealed: mystery(career, preview),
      rear: !lesson && mode === 'race' && count <= 0 && (inputs.has('KeyR') || gamepad?.view),
      lens: mode === 'spectate' ? watchCam : 0,
      gear: inRace ? 1 : mode === 'mastery' ? Math.min(inspectLevel, 6) : gear(preview ?? settings.character),
      prestige: inRace
        ? 1
        : mode === 'mastery'
          ? inspectLevel === 7
            ? Math.max(2, prestige(masteryID))
            : 1
          : prestige(preview ?? settings.character),
      tryLook: mode === 'garage' ? tryLook : null,
      showSuit: mode === 'garage' && garageTab === 'outfit',
      menuWrap: mode === 'garage' && garageTab === 'wraps' ? tryWrap : settings.wrap,
      ranking: podiumGrid(),
      chapter:inRace?chapter:null,
      storyObjects,
      chaseCup:
        chapter !== null && ['race', 'paused'].includes(mode) ? trophyRun(chapter, cars[0], time) : null,
      focusIndex,
      podium,
      intro: Math.min(1, Math.max(0, 1 - (count - 3) / (online ? 2.7 : 2.1))),
      ghost: lineRun ? movie.ghost(sim) : tape?.frame(sim) || null,
    })
    if(mode==='home')positionFind?.(view.camera,angle)
    if (mode === 'race' && count <= 0 && contest?.id === battleId && online && !exitPrompt)
      battleNames(view, contest)
    if (mode === 'race' && count <= 0 && !trial && contest?.id !== battleId) {
      ui.pursuit(view.pressure, duel)
      if (duel) ui.rivalMarker(duel, view, cars[0])
    }
  }
}
function progress(percent, label) {
  el('load-percent').textContent = percent + '%'
  el('load-track').setAttribute('aria-valuenow', String(percent))
  el('load-fill').style.transform = 'scaleX(' + percent / 100 + ')'
  if (label) el('load-stage').textContent = label
}

async function stage(percent, label) {
  progress(percent, label)
  // Give the browser a paint opportunity before synchronous geometry and shader work.
  await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)))
}

async function boot() {
  if (!testDrive)
    cloud = cloudSync(
      () => encodeSave(career, settings, bests, active),
      (data) => {
        fresh = crew.filter((k) => !unlocked(career, k) && unlocked(data.career, k)).map((k) => k.id)
        career = data.career
        if (mode === 'stats' && statsTab === 'goals') weekly.refresh()
        active = data.active || null
        selectedCup = active?.id ?? 0
        checkSelection()
        bests = data.bests
        settings.character = data.character
        settings.looks = driverLooks(career, data.looks)
        settings.color = data.color
        preview = null
        for (const k of Object.keys(parts)) settings[k] = data.equipment?.[k] || 0
        save()
      },
      () => ['home', 'stats', 'sync'].includes(mode),
      () => {
        if (['sync', 'stats', 'home'].includes(mode)) {
          renderUI()
        }
        if (mode !== 'sync') cloud.reset()
      },
    )
  // Refresh older account caches while track assets stream in.
  const upgradeMember = cloud?.needsClubMember ? cloud.run('refresh') : null
  progress(5)
  view = await createView(el('stage'), settings, progress, stage)
  await stage(96, 'Rendering track')
  const clubCode = linkId(query.get('club')),
    ghostCode = linkId(query.get('ghost'))
  if (clubCode && upgradeMember) await upgradeMember
  const team = linkId(query.get('team'))
  if (invite()) {
    mode = 'invited'
    if (!testDrive && team && !clubCode) openDeviceClub(team, query.get('title'), false)
    if (!testDrive && clubCode) {
      club = { id: clubCode }
      postRace({ op: 'club', id: clubCode, member: member() })
        .then((data) => {
          if (club?.id === clubCode) {
            Object.assign(club, data)
            try {
              localStorage.setItem(
                'tw.clubs',
                JSON.stringify(
                  [{ id: clubCode, name: data.name }, ...clubList().filter((c) => c.id !== clubCode)].slice(
                    0,
                    12,
                  ),
                ),
              )
            } catch {}
          }
        })
        .catch(() => {})
    }
  } else if (!testDrive && (query.has('moment') || location.hash.startsWith('#moment='))) void watchMoment()
  else if (!testDrive && location.hash.startsWith('#chase=')) openChase()
  else if (!testDrive && team) openDeviceClub(team, query.get('title'))
  else if (!testDrive && ghostCode) void socialPage(ghostCode, 'ghost')
  else if (!testDrive && clubCode) void socialPage(clubCode, 'club')
  else if (!testDrive && query.get('party') === 'battle') mode = 'party'
  else if (testDrive && query.get('school') === '1') {
    mode = 'school'
  } else if (testDrive) {
    mode = 'races'
    trackPage = 1
    selectedCup = 1
  }
  renderUI()
  if (test) {
    window.qa = {
      view,
      start,
      refresh: renderUI,
      render: (dt = 1 / 60) => frame(last + dt * 1000),
      get ramps() {
        return ramps
      },
      ceremony: (seconds) => {
        podium = seconds
        frame(last + 0.01)
      },
      get input() {
        return steering?.axis ?? 0
      },
      settings,
      auto: (on = true) => {
        automation = on
      },
      get series() {
        return series
      },
      get movie() {
        return movie
      },
      get duel() {
        return duel
      },
      get lesson() {
        return lesson
      },
      get ghost() {
        return tape?.frame(sim)
      },
      get sim() {
        return sim
      },
      get track() {
        return courseId
      },
      get reward() {
        return reward
      },
      get career() {
        return career
      },
      step: (s = 0, n = 1) => {
        for (let i = 0; i < s * 120; i++) lapTick(1 / 120)
        for (let i = 0; i < n; i++) frame(last + 0.001)
        return { time, count, mode, v: cars[0]?.v, d: cars[0]?.d, rank: ranking.map((k) => k.i) }
      },
      get cars() {
        return cars
      },
      get replay() {
        return replay
      },
      get party() {
        return contest
      },
      get net() {
        return online
      },
      get mode() {
        return mode
      },
      tick: (dt) => onlineStep(dt),
    }
  }
  frame(1)
  await new Promise(requestAnimationFrame)
  await stage(100, 'Ready')
  const loader = el('load')
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await loader.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease-in' }).finished
  }
  loader.remove()
  layer.inert = false
  document.body.dataset.ready = '1'
  if (!test && !testDrive && !query.has('benchmark')) presence = startPresence(showOnline)
  if (window.raceHealth?.allowed?.()) {
    const device = deviceType(navigator.userAgent, navigator.maxTouchPoints)
    const keys = ['ready', 'load_' + device + '_' + bin(performance.now(), loading)]
    try { keys.push(...visits(localStorage, Math.floor(Date.now() / 86400000))) } catch {}
    window.raceHealth.batch(keys)
  }
  // Decode previews after the first frame so paging between cups stays instant.
  for (const src of ['/routes.jpg', '/grand-prix.jpg']) {
    const preview = new Image()
    preview.fetchPriority = 'low'
    preview.src = src
    preview.decode().catch(() => {})
  }
  if (mode === 'home' && query.get('benchmark') === '1') change('benchmark')
  else if (mode === 'home') cloud?.resume()
}
boot().catch((err) => {
  window.raceHealth?.error?.('boot_error', err)
  console.error(err)
  if (/webgl/i.test(err.message || '')) {
    el('load-message').textContent = 'Unable to start 3D. Enable WebGL 2 and try again.'
  }
  el('load').classList.add('failed')
})
