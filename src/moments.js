import { cleanMoment, encodeFrame, motionKeys, motionScale, captions, momentName } from './moment-data.js'
import { driver } from './sim.js'
import { courses, L } from './courses.js'
import { trace } from './lines.js'
const events = [
  'whip',
  'whipDir',
  'tier',
  'emote',
  'fusionID',
  'reaction',
  'shot',
  'signatureID',
  'driftDir',
  'switchType',
]
const titleId = (clip) =>
  clip.photo
    ? 1
    : clip.category === 'crash'
      ? 7
      : /Tailwhip/i.test(clip.title)
        ? 2
        : /Rival|Head to head/.test(clip.title)
          ? 6
          : /Trick/.test(clip.title)
            ? 10
            : /Line boost/.test(clip.title)
              ? 5
              : /Overtake/.test(clip.title)
                ? 4
                : /dodge/i.test(clip.title)
                  ? 3
                  : clip.category === 'skill'
                    ? 9
                    : clip.category === 'battle'
                      ? 8
                      : 0
export function freezeMoment(clip, track, name, gap = 0, revenge = false) {
  if (!clip) return null
  const origin = clip.progress
  clip.seek(0)
  const start = clip.time
  clip.seek(1)
  const duration = clip.time - start
  if (duration < 0.24) {
    clip.seek(origin)
    return null
  }
  const me = clip.cars[0]
  const near = clip.cars
    .filter((c) => !c.offline && c !== me && c !== clip.cars[clip.focus])
    .sort((a, b) => Math.abs(a.d - me.d) - Math.abs(b.d - me.d))
  const grid = [...new Set([me, clip.cars[clip.focus], ...near])].slice(0, 4)
  const frames = []
  for (let k = 0; k <= 60; k++) {
    const u = k / 60
    // Invert the clip's cinematic retiming so the challenge races a
    // real-time ghost. Only playback gets slow motion.
    let lo = 0,
      hi = 1
    for (let j = 0; j < 10; j++) {
      const mid = (lo + hi) / 2
      if (clip.phase(mid) < u) lo = mid
      else hi = mid
    }
    clip.seek(k === 0 ? 0 : k === 60 ? 1 : (lo + hi) / 2)
    frames.push(grid.map(encodeFrame))
  }
  clip.seek(origin)
  const packed = cleanMoment({
    version: 1,
    start: Math.round(start * 1000),
    track,
    name: momentName(name),
    focus: grid.indexOf(clip.cars[clip.focus]),
    title: revenge ? 11 : titleId(clip),
    length: Math.round(duration * 1000),
    gap: Math.max(0, Math.round(gap)),
    side: clip.side,
    day: Math.floor(Date.now() / 86400000),
    cars: grid.map((c) => [c.character, c.color, c.look || 0, c.body || 0]),
    frames,
  })
  return packed
}

function pose(m, car, j, u) {
  const f = Math.min(60, Math.max(0, u * 60)),
    a = Math.floor(f),
    b = Math.min(60, a + 1),
    t = f - a
  const from = m.frames[a][j],
    to = m.frames[b][j]
  for (let n = 0; n < motionKeys.length; n++) {
    const key = motionKeys[n],
      v = from[n] / motionScale[n],
      w = to[n] / motionScale[n]
    car[key] =
      events.includes(key) || Math.abs(w - v) > 8 || (key === 'trick' && w < v)
        ? t < 0.5
          ? v
          : w
        : v + (w - v) * t
  }
  return car
}
export function cinematic(data) {
  const m = cleanMoment(data)
  if (!m) return
  const total = courses[m.track].length * 3
  if (m.frames.some((frame) => frame.some((pose) => pose[0] / motionScale[0] > total + 18))) return
  const cars = m.cars.map(([id, color, look, body], i) =>
    Object.assign(driver(i, color), { character: id, look, body }),
  )
  const ghost = driver(0, cars[0].color)
  ghost.character = cars[0].character
  return {
    m,
    cars,
    title: captions[m.title],
    age: 0,
    paused: false,
    sample(dt) {
      const u = Math.min(1, this.age / 6)
      const speed = 1 - Math.pow(1 - u, 1.45)
      this.time = (m.start + speed * m.length) / 1000
      for (let i = 0; i < cars.length; i++) {
        pose(m, cars[i], i, speed)
        if (dt && !this.paused) trace(cars[i], dt)
      }
      if (!this.paused) this.age = Math.min(6, this.age + dt)
      return u
    },
    ghost(t) {
      return pose(m, ghost, 0, (t * 1000) / m.length)
    },
    start(c) {
      // Transfer only entry motion, keeping the challenger's own driver
      // and equipment. This short run is isolated from all save paths.
      const origin = this.ghost(0)
      for (const key of [
        'd',
        'x',
        'v',
        'yaw',
        'heading',
        'yawRate',
        'boost',
        'slide',
        'drift',
        'driftAge',
        'tier',
        'driftDir',
        'air',
        'hop',
        'hopTime',
        'trick',
      ])
        c[key] = origin[key]
      c.lap = Math.max(0, Math.floor(c.d / L))
      c.heldDrift = !!c.drift
      c.raceLaps = 4
      c.trial = true
      c.lineChallenge = true
      c.launched = true
    },
    reset() {
      this.age = 0
      this.paused = false
      for (const c of cars) {
        c.line = []
        c.lineClock = 0
      }
    },
  }
}
export function watchUI(movie, ui) {
  if (!movie)
    return ui.panel(
      'Replay unavailable',
      '<p>The link has expired or is incomplete.</p>' + ui.btn('home', 'Play Tailwhip', 'play', true),
    )
  const { m, title } = movie
  return `<section class="watch-moment"><header><div><small>${courses[m.track].name}</small><b>${title}</b></div>
    <div><button data-action="moment-link" aria-label="Share this replay">${ui.icon('share')}</button><button data-action="home" aria-label="Close replay">×</button></div></header>
    <footer><span><b>${m.name}</b> ${m.gap ? '· ' + (m.gap / 1000).toFixed(3) + 's gap' : '· Beat my line'}</span><div><button data-action="moment-again">Replay</button><button data-action="moment-race">Get revenge ›</button></div>
    <i id="moment-progress"></i></footer></section>`
}
export function weeklyRecap(history, now = Date.now()) {
  const recent = history.filter(
    (r) =>
      r.epoch > now - 7 * 86400000 &&
      r.epoch <= now &&
      r.entries?.some((e) => e.you) &&
      r.entries?.length > 1,
  )
  let wins = 0,
    close = null
  const drivers = new Map()
  for (const r of recent) {
    const me = r.entries.find((e) => e.you)
    if (r.entries[0] === me) wins++
    for (const e of r.entries)
      if (!e.you) {
        const id = e.alias || e.name
        const row = drivers.get(id) || { name: momentName(e.name), count: 0 }
        const gap = Math.abs(e.time - me.time)
        row.count++
        drivers.set(id, row)
        if (!close || gap < close.gap) close = { name: row.name, gap }
      }
  }
  const most = [...drivers.values()].sort((a, b) => b.count - a.count)[0]
  return recent.length ? { wins, total: recent.length, close, most } : null
}
export function recapText(r) {
  return (
    r.wins +
    (r.wins === 1 ? ' win in ' : ' wins in ') +
    r.total +
    (r.total === 1 ? ' friend race. ' : ' friend races. ') +
    'Closest finish with ' +
    r.close.name +
    ' by ' +
    r.close.gap.toFixed(3) +
    's. Most races with ' +
    r.most.name +
    ' (' +
    r.most.count +
    ').'
  )
}

export function lineResult(movie, delta, ui) {
  const gap = Math.abs(delta)
  const title = gap < 0.05 ? 'Dead even' : delta > 0 ? 'Line beaten!' : gap > 4 ? 'Run it back?' : 'So close!'
  return ui.panel(
    title,
    '<div class="line-margin">' +
      gap.toFixed(1) +
      ' m ' +
      (gap < 0.05 ? 'apart' : delta > 0 ? 'ahead' : 'behind') +
      '</div><p>Against ' +
      movie.m.name +
      ' over ' +
      (movie.m.length / 1000).toFixed(2) +
      ' seconds on ' +
      courses[movie.m.track].name +
      '.</p>' +
      ui.btn('moment-race', 'Go again', 'retry', true) +
      ui.btn('moment-again', 'Watch the replay', 'movie') +
      ui.btn('home', 'Main menu', 'home'),
    'Beat my line',
  )
}

export function recapPanel(history, crash, ui) {
  const row = weeklyRecap(history)
  if (!row && !crash) return ''
  return (
    '<section class="weekend"><h3>Last 7 days</h3>' +
    (row ? '<p>' + recapText(row) + '</p>' + ui.btn('recap', 'Copy recap', 'share') : '') +
    (crash ? ui.btn('moment-crash', 'Crash of the week', 'movie') : '') +
    '</section>'
  )
}
export function challengeText(run) {
  const line = run.gap ? ' · ' + (run.gap / 1000).toFixed(3) + 's gap' : ''
  return (
    run.name +
    ' on ' +
    courses[run.track].name +
    ' · ' +
    captions[run.title] +
    line +
    '. Watch the replay and beat my line.'
  )
}

const crashKey = 'tw.crash'
const validWeek = (at, now) => Number.isFinite(at) && at > now - 7 * 86400000 && at <= now
export function recentCrash(now = Date.now()) {
  try {
    const entry = JSON.parse(localStorage.getItem(crashKey))
    if (validWeek(entry?.at, now) && Number.isFinite(entry.score) && cleanMoment(entry.run)) return entry
  } catch {}
}
export function rememberCrash(film, track, name) {
  const clip = film?.clip('crash')
  if (!clip || clip.score <= (recentCrash()?.score || 0)) return
  const run = freezeMoment(clip, track, name)
  if (!run) return
  try {
    localStorage.setItem(crashKey, JSON.stringify({ at: Date.now(), score: clip.score, run }))
  } catch {}
}

// Only create a shared link on the racer's explicit request. A second tap
// gives mobile browsers a fresh activation for copy and native sharing.
export function shareCard(run, create, recap = '') {
  const dialog = document.createElement('dialog')
  dialog.className = 'moment-share'
  dialog.setAttribute('aria-labelledby', 'share-title')
  dialog.innerHTML =
    '<form method="dialog"><button aria-label="Close">×</button></form><small>Tailwhip · ' +
    (recap ? 'Last 7 days' : 'Replay challenge') +
    '</small><h2 id="share-title">' +
    (recap ? 'Your week' : 'Beat my line') +
    '</h2><p></p><div role="status">Making a link…</div>'
  const status = dialog.querySelector('[role="status"]')
  const caption = recap || challengeText(run)
  dialog.querySelector('p').textContent = caption
  document.body.append(dialog)
  dialog.addEventListener('close', () => dialog.remove(), { once: true })
  dialog.showModal()
  async function build() {
    status.textContent = 'Making a link…'
    let url
    try {
      url = recap ? '' : await create()
      if (!dialog.open) return
      if (!recap && !url) throw Error()
    } catch {
      status.innerHTML = 'Link unavailable. <button>Try again</button>'
      status.querySelector('button').onclick = build
      return
    }
    const field = document.createElement('input')
    field.value = url || caption
    field.readOnly = true
    field.setAttribute('aria-label', recap ? 'Weekly recap' : 'Replay link')
    field.onclick = () => field.select()
    const copy = document.createElement('button')
    copy.textContent = recap ? 'Copy recap' : 'Copy link'
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(field.value)
        copy.textContent = 'Copied!'
      } catch {
        field.focus()
        field.select()
        copy.textContent = document.execCommand('copy') ? 'Copied!' : 'Select text'
      }
    }
    status.replaceChildren(field, copy)
    if (navigator.share) {
      const share = document.createElement('button')
      share.textContent = 'Share…'
      share.onclick = () =>
        navigator.share({ title: 'Tailwhip', text: caption, ...(url ? { url } : {}) }).catch(() => {})
      status.append(share)
    }
  }
  void build()
}
