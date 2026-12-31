import { compareBattle } from './battle.js'
import { arenaName, limit, weaponNames } from './battle-map.js'
import { games, eventNames, battleId } from './party-rules.js'
import { partyLabel, partyStandings } from './party.js'
import { courses } from './courses.js'
import { crew, partyCount, trackOpen, trackOrder } from './career.js'
import { clock } from './sim.js'
import { difficulty } from './difficulty.js'
const artwork = [0, 5, 7, 1, 11, 3, 6, 2, 8]
const casts = [0, 3, 8, 1, 2, 5, 0, 6, 4]
const pts = [2, 5, 6]
function partyPrize(ui, career) {
  if (!career || career.testDrive) return ''
  const n = partyCount(career)
  return (
    '<div class="driver-prize">' +
    ui.face(11) +
    '<span>' +
    (n >= 3
      ? '<b>Riff unlocked</b> · Pick him on the home grid'
      : '<b>Unlock Riff</b> · Finish 3 unique modes') +
    '</span><strong>' +
    Math.min(3, n) +
    '/3</strong></div>'
  )
}
export function partyMenu(ui, settings, career, id) {
  const cards = games
    .map(([title], k) => ({ title, k }))
    .slice(1,battleId+1)
    .sort((a, b) => +(b.k === battleId) - +(a.k === battleId))
    .map(({ title, k }) => {
      const i = k - 1
      if (k === battleId)
        return `<button class="party-card battle-card" data-action="pickparty-${k}" aria-pressed="${id === k}">
        ${career.partyModes & (1 << i) ? '<i class="party-check" aria-label="Completed">✓</i>' : ''}
        ${ui.face(0)}<span>${title}<small>${arenaName} · Arena</small></span>
        <div aria-hidden="true">${ui.icon('boomerang')}${ui.icon('mine')}</div></button>`
      return `<button class="party-card" style="${ui.coursePhoto(artwork[k])}" data-action="pickparty-${k}" aria-pressed="${id === k}">${career.partyModes & (1 << i) ? '<i class="party-check" aria-label="Completed">✓</i>' : ''}${ui.face(casts[k])}<span>${title}</span></button>`
    })
    .join('')
  const [name, text] = games[id]
  return ui.panel(
    'Party modes',
    '<div class="party-switch"><strong>Karts</strong><button data-action="street">After Hours <small>3 car events ›</small></button></div>'+
    partyPrize(ui, career) +
      '<div class="party-grid">' +
      cards +
      '</div>' +
      '<section class="party-pick"><div class="party-rule"><b>' +
      name +
      '</b>' +
      text +
      '</div>' +
      (id === battleId
        ? '<div class="battle-kit">' +
          ['boomerang', 'mine', 'pulse', 'nitro']
            .map((key, i) => '<span>' + ui.icon(key) + weaponNames[i + 1] + '</span>')
            .join('') +
          '</div>'
        : '<div class="rule-pick"><button data-action="partymap-prev" aria-label="Previous track">‹</button><span>' +
          courses[settings.track].name +
          '</span><button data-action="partymap-next" aria-label="Next track">›</button></div>') +
      ui.btn('partyrun', 'Play with CPU', 'play', true) +
      ui.btn('partyhost', 'Host a party', 'group') +
      '<div class="solo-links"><button class="textbtn" data-action="races">Solo race</button><button class="textbtn" data-action="home">Back to menu</button></div></section>',
    crew[settings.character].name + ' · ' + difficulty(settings.level).name + ' · Party',
  )
}
export function nextMap(settings, career, dir) {
  const list = trackOrder.filter((id) => trackOpen(career, id))
  settings.track = list[(list.indexOf(settings.track) + dir + list.length) % list.length]
}
export function partyControls(p) {
  const id = p.id
  const buttons =
    id === 3 && (!p.directors.length || p.directors.includes(p.me))
      ? eventNames
          .map(
            (n, j) =>
              '<button aria-pressed="' +
              (p.ballot === j + 1) +
              '" data-action="ballot-' +
              (j + 1) +
              '">' +
              n +
              '</button>',
          )
          .join('')
      : id === 6
        ? '<button data-action="spend-bank">B · Bank</button>'
        : id === 8
          ? '<button data-action="spend-duo">V · Duo</button>'
          : ''
  return '<aside id="party-display"><strong id="party-call"></strong><div>' + buttons + '</div></aside>'
}
export function partyHud(p, count, root) {
  if (!root) return
  const line = root.firstElementChild
  const text = count > 0 ? games[p.id][0] : partyLabel(p)
  if (line.textContent !== text) line.textContent = text
  const seat = p.id !== 4 || p.target.pilot === p.me
  root.classList.toggle('swap-seat', !seat)
  root.classList.toggle('hot-core', p.id === 1 && p.holder === p.target)
  const duo = root.querySelector('[data-action="spend-duo"]')
  if (duo) duo.disabled = p.time < p.target.duoReady
  const bank = root.querySelector('[data-action="spend-bank"]')
  if (bank) bank.disabled = !p.target.pot
  const hud = root.closest('.hud')
  if (hud) {
    hud.classList.toggle('copilot', !seat || p.directors.includes(p.me))
    hud.classList.toggle('is-director', p.directors.includes(p.me))
    if (p.id === 3)
      for (const b of root.querySelectorAll('button')) {
        const selected = b.dataset.action === 'ballot-' + p.ballot
        if (b.getAttribute('aria-pressed') !== String(selected))
          b.setAttribute('aria-pressed', String(selected))
      }
  }
}
export function partyPodium(ui, p, career) {
  const sorted = partyStandings(p)
  const who = (c) => (c.bot ? crew[c.character].name : ui.safeName(c.name || crew[c.character].name))
  const show = (c) => (c.done ? clock(c.done) : 'DNF')
  let place = 0
  const rows = sorted
    .map((c, i) => {
      const team = p.id === 8,
        duo = team || p.id === 4
      const mine = !p.directors.includes(p.me) && (c === p.target || (team && c.partner === p.target))
      if (!i || p.id !== battleId || compareBattle(sorted[i - 1], c)) place = i + 1
      const score =
        p.id === battleId
          ? c.partyPoints +
            (c.partyPoints === 1 ? ' hit · ' : ' hits · ') +
            (c.battle.tails ? c.battle.tails + (c.battle.tails === 1 ? ' tail' : ' tails') : 'out')
          : pts.includes(p.id)
            ? c.partyPoints + (p.id === 5 ? ' corners' : ' pts')
            : p.id === 7
              ? Math.max(0, c.d).toFixed(2) + ' m'
              : team
                ? c.done && c.partner.done
                  ? clock(Math.max(c.done, c.partner.done))
                  : 'DNF'
                : show(c)
      const label = team ? who(c) + ' + ' + who(c.partner) : duo ? c.pilots.map(who).join(' + ') : who(c)
      return (
        '<li class="' +
        (mine ? 'mine' : '') +
        '"><em>' +
        place +
        '</em>' +
        ui.face(c.character) +
        '<span>' +
        label +
        '</span><b>' +
        score +
        '</b></li>'
      )
    })
    .join('')
  const options = p.room
    ? p.me === 0
      ? ui.btn('rematch', 'Play again', 'retry', true) + ui.btn('reset', 'Back to lobby', 'flag')
      : '<p>Waiting for the host to start the next round.</p>'
    : ui.btn('partyrun', 'Play again', 'retry', true) + ui.btn('party', 'Change mode', 'flag')
  return ui.panel(
    p.id === battleId
      ? compareBattle(sorted[0], sorted[1]) === 0
        ? 'Draw!'
        : sorted[0] === p.target
          ? 'You win!'
          : who(sorted[0]) + ' wins!'
      : games[p.id][0],
    '<ol class="party-board">' +
      rows +
      '</ol>' +
      partyPrize(ui, career) +
      options +
      ui.btn('home', 'Main menu', 'home'),
    'Party results · ' +
      (p.id === battleId
        ? 'Tail Battle · ' + (p.time >= limit - 0.01 ? 'Time up' : arenaName)
        : p.id === 7
          ? '30 second sprint'
          : p.id === 8
            ? 'Second kart sets the time'
            : 'Free play'),
  )
}
