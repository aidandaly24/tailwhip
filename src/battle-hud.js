import { palette } from './sim.js'
import { crew } from './career.js'
import { arenaName, radius, towers, weaponNames, blocked } from './battle-map.js'
import { battleFocus } from './battle.js'
import { keyOf } from './party-rules.js'

const icons = ['mystery', 'boomerang', 'mine', 'pulse', 'nitro']
const help = [
  'Drive through a gold tail',
  'Hits on the return too',
  'Drop behind you',
  'Blast nearby karts',
  'Hit nose-first at speed',
]
const tints = ['#ffcc52', '#50e5ff', '#ff8849', '#e4a9ff', '#ffcf4d']
const label = (c) => (c.bot ? crew[c.character].name : c.name || crew[c.character].name)
function write(el, text) {
  if (el.textContent !== text) el.textContent = text
}

function radar(map, p, focus) {
  const m = map.getContext('2d')
  m.resetTransform()
  m.clearRect(0, 0, map.width, map.height)
  m.translate(160, 160)
  m.scale(2.5, 2.5)
  function dot(x, z, r, fill, edge = '') {
    m.beginPath()
    m.arc(x, z, r, 0, Math.PI * 2)
    m.fillStyle = fill
    m.fill()
    if (edge) {
      m.lineWidth = 1.28
      m.strokeStyle = edge
      m.stroke()
    }
  }
  dot(0, 0, radius + 1, '#10172fda', '#fff2d2')
  dot(0, 0, 39, '#394963', '#668093')
  dot(0, 0, 14, '#148295')
  const a = focus.battle.pose?.a ?? focus.battle.a
  m.rotate(-a)
  for (const t of towers) dot(t.x, t.z, t.r, '#15203b', '#8aa8bf')
  for (const d of p.drops) if (d.ready <= p.time) dot(d.x, d.z, 1.28, '#ffd04f')
  for (const s of p.shots) if (s.type === 2 && s.slot !== keyOf(focus)) dot(s.x, s.z, 2.2, '#ff3b10')
  for (const c of p.cars) {
    if (!c.battle.tails || c === focus) continue
    const b = c.battle.pose || c.battle
    const friend = !c.bot && !!p.room
    dot(b.x, b.z, friend ? 5.2 : 3.6, palette[c.color], friend ? '#ffdc4b' : '#e8f5ff')
  }
  const b = focus.battle.pose || focus.battle
  m.translate(b.x, b.z)
  m.rotate(a)
  m.beginPath()
  m.moveTo(0, -8)
  m.lineTo(6, 5)
  m.lineTo(0, 3)
  m.lineTo(-6, 5)
  m.closePath()
  m.strokeStyle = '#17253f'
  m.lineWidth = 3.2
  m.stroke()
  m.fillStyle = '#ffda46'
  m.fill()
  m.lineWidth = 1
  m.strokeStyle = '#fff'
  m.stroke()
}

function setup(root, p) {
  root.classList.add('tail-battle')
  root.querySelector('.preamble b').textContent = arenaName
  root.querySelector('#map').width = root.querySelector('#map').height = 320
  root.querySelector('#place').innerHTML =
    '<div class="tail-meter">' +
    Array.from(
      { length: 3 },
      () =>
        '<svg viewBox="0 0 46 46" aria-hidden="true">' +
        '<path d="M5 41C10 31 2 15 22 12Q36 10 40 4Q48 32 26 36L13 37Z" fill="#ff6412" stroke="#fff4cb" stroke-width="3"/>' +
        '<path d="M17 14Q36 10 40 4Q42 13 40 23L34 20L32 25L27 19L24 22Z" fill="#fff4cb"/></svg>',
    ).join('') +
    '</div><span id="battle-hits"></span>'
  root.insertAdjacentHTML(
    'beforeend',
    '<div id="still-in"></div><div id="battle-message" hidden></div>' +
      '<div id="battle-watch" hidden><small>Knocked out · Watching</small><b></b>' +
      '<button data-action="watchkart">Next kart ›</button></div>',
  )
  const hud = Object.fromEntries([...root.querySelectorAll('[id]')].map((el) => [el.id, el]))
  hud.fire = root.querySelector('.fire')
  hud.meter = root.querySelector('.tail-meter')
  for (const id of ['driftHud', 'msg', 'challenge', 'tip']) hud[id].hidden = true
  hud.next = root.querySelector('[data-action="watchkart"]')
  if (p.room) {
    hud.tags = p.cars
      .filter((c) => !c.bot)
      .map((c) => {
        const el = document.createElement('span')
        el.className = 'battle-tag'
        el.textContent = label(c)
        el.hidden = true
        el.style.setProperty('--driver', palette[c.color])
        root.appendChild(el)
        return { c, el }
      })
  }
  return hud
}

// Draw only nearby human opponents. A name gives friends away through
// cover unless visibility is checked against the same islands as weapons.
export function battleNames(view, p) {
  const tags = document.querySelector('.hud')?.battleHud?.tags
  if (!tags) return
  const focus = battleFocus(p)
  const a = focus.battle.pose || focus.battle
  const placed = []
  for (const { c, el } of tags) {
    const b = c.battle.pose || c.battle
    const pt =
      c !== focus &&
      c.battle.tails &&
      Math.hypot(a.x - b.x, a.z - b.z) < 42 &&
      !blocked(a, b) &&
      view.projectRacer(c)
    el.hidden = !pt || placed.some((k) => Math.abs(k.x - pt.x) < 102 && Math.abs(k.y - pt.y) < 24)
    if (el.hidden) continue
    el.style.transform = 'translate3d(' + pt.x + 'px,' + pt.y + 'px,0) translate(-50%,-100%)'
    placed.push(pt)
  }
}

export function battleHud(ui, p, count, pad) {
  const root = document.querySelector('.hud')
  if (!root) return
  const hud = (root.battleHud ??= setup(root, p))
  const c = p.target,
    focus = battleFocus(p),
    b = focus.battle
  const watching = !c.battle.tails,
    intro = count > 3,
    start = count > 0
  root.classList.toggle('on-grid', start)
  root.classList.toggle('cinematic', intro)
  root.classList.toggle('battle-out', watching)
  hud.launch.hidden = intro || (!start && p.time > 0.52)
  if (!hud.launch.hidden) {
    const digit = Math.max(0, Math.ceil(count))
    hud.launch.dataset.phase = digit ? 'countdown' : 'go'
    write(hud.digit, String(digit || 'GO!'))
    write(
      hud['rev-prompt'],
      !digit
        ? ''
        : ui.touch
          ? 'Gold tails give weapons'
          : pad
            ? 'RT to drive · B to fire'
            : 'W to drive · E to fire',
    )
  }
  if (intro) return
  const seconds = Math.max(0, Math.ceil(p.deadline - p.time))
  write(hud.timer, Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'))
  hud.timer.classList.toggle('urgent', seconds <= 10)
  write(hud['still-in'], p.ordered.filter((o) => o.battle.tails).length + ' left')
  write(hud['battle-hits'], focus.partyPoints + (focus.partyPoints === 1 ? ' hit' : ' hits'))
  if (hud.meter.dataset.count !== String(b.tails)) {
    hud.meter.dataset.count = b.tails
    hud.meter.setAttribute('aria-label', b.tails + ' tails left')
    for (const [i, el] of [...hud.meter.children].entries()) el.classList.toggle('lost', i >= b.tails)
  }
  hud['battle-watch'].hidden = !watching
  if (watching) {
    write(hud['battle-watch'].querySelector('b'), label(focus))
    write(hud.next, ui.touch ? 'Next kart ›' : pad ? 'Next kart · A' : 'Next kart · Space')
  }
  write(hud.speed, String(Math.round(focus.v * 3.6)))
  hud.bar.classList.toggle('boost', !!focus.boost)
  hud.bar.firstChild.style.transform = 'scaleX(' + Math.min(1, focus.v / 37) + ')'
  const id = b.weapon
  const name = weaponNames[id] || 'Grab a pickup'
  if (hud.item !== id) {
    hud.item = id
    hud.pickedAt = p.time
    for (const el of [hud.fire, hud.nitro]) {
      el.classList.toggle('charged', !!id)
      el.style.setProperty('--power', tints[id])
    }
    hud.fire.setAttribute('aria-label', id ? 'Use ' + name : 'Item slot')
    hud['mobile-icon'].innerHTML = hud['item-icon'].innerHTML = ui.icon(icons[id])
    write(hud['mobile-item'], id ? name : 'Item')
    write(hud['item-name'], name)
    write(hud['item-hint'], help[id])
    write(hud['rear-guide'], id === 1 ? '↓ BACK' : '')
  }
  write(hud.nitro.querySelector('kbd'), id === 1 ? (pad ? 'B ↑ X ↓' : 'E ↑ Q ↓') : pad ? 'B' : 'E')
  const rival = (slot) => p.cars.find((o) => keyOf(o) === slot)
  const victim = rival(b.victim)
  let message = ''
  if (!start && p.time > 0.54 && !watching) {
    if (b.immune > 2.13 && rival(b.by)) message = label(rival(b.by)) + (b.lastHit?' · '+weaponNames[b.lastHit]+' hit!':' took a tail!')
    else if (focus.confirm && victim)
      message = victim.battle.tails ? 'Hit ' + label(victim) + '!' : label(victim) + ' out!'
    else if (b.ram) message = 'Ram!'
    else if (focus.tier && focus.drift) message = 'Release for boost'
    else if (ui.touch && id && p.time < hud.pickedAt + 1.2)
      message = id === 1 ? 'Swipe down to throw back' : help[id]
  }
  hud['battle-message'].hidden = !message
  write(hud['battle-message'], message)
  root.classList.toggle('battle-hit', !watching && focus.stun > 0.18)
  if (!start) radar(hud.map, p, focus)
}
