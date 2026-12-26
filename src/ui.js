import { masteryCard, standing } from './mastery.js'
import { modes } from './steering.js'
import { decals } from './badges.js'
import {
  canWear,
  cupOpen,
  trackOrder,
  trackOpen,
  mystery,
  lookNames,
  goals,
  parts,
  prices,
  medals,
  cups,
  labels,
  podiumOrder,
  unlocked,
} from './career.js'
import { courses, courseId } from './courses.js'
import { handling, driftBands } from './sim.js'
import { launchCue } from './start.js'
import { crew, nextDriver } from './career.js'
import { items, duration, reel, signatures, canAimBack } from './items.js'
import { L, road, palette, clock, mod } from './sim.js'
const icons = {
  account: 'M20 21a8 8 0 0 0-16 0M16.5 7.5a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0',
  cloud:
    'M6.5 18.5a4.8 4.8 0 0 1-.92-9.53 6.52 6.52 0 0 1 12.68 1.05A4.27 4.27 0 0 1 18 18.5M12 20v-9m-3 3 3-3 3 3',
  wrench: 'M14 3a6 6 0 0 0-6 8l-6 7 4 4 7-7a6 6 0 0 0 8-7l-5 4-4-4 4-5z',
  flag: 'M5 22V3h7l3 3h6v10h-7l-3-3H5',

  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  trophy: 'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2v2a5 5 0 0 0 5 5M18 5h4v2a5 5 0 0 1-5 5M12 15v6m-5 0h10',
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  gear: 'M9 3l1-2h4l1 3 3 1 2-1 2 4-2 2v4l2 2-2 4-3-1-2 1-1 3h-4l-1-3-2-1-3 1-2-4 2-2v-4L2 8l2-4 2 1 3-2 M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  volume: 'M3 9v6h4l5 4V5L7 9H3M16 8q4 4 0 8M19 5q7 7 0 14',
  mute: 'M3 9v6h4l5 4V5L7 9H3M16 9l6 6m0-6-6 6',
  group:
    'M15 20v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 6.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 3a3.5 3.5 0 0 1 0 7m1 3a5 5 0 0 1 5 5v2',
  solo: 'M20 20v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2M16 6.5a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  controls:
    'M7 6h10q3 0 4 4l1 7c0 3-3 3-5 0l-2-2H9l-2 2c-2 3-5 3-5 0l1-7q1-4 4-4ZM6 10.5h4M8 8.5v4m7-1h.1M18 9h.1',
  pause: 'M8 5v14m8-14v14',
  left: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7',
  home: 'M3 11l9-8 9 8v10h-6v-7H9v7H3z',
  retry: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  play: 'M6 4v16l13-8L6 4',
  copy: 'M8 8h12v13H8zM4 15H3V3h12v1',
}
export const icon = (name) =>
  decals[name] || '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[name] + '"/></svg>'
export function btn(id, title, ico, hot = false) {
  return (
    '<button data-action="' +
    id +
    '" class="btn ' +
    (hot ? 'hot' : '') +
    '">' +
    icon(ico) +
    '<span>' +
    title +
    '</span><svg class="go" viewBox="0 0 24 24"><path d="M5 5l7 7-7 7m8-14 7 7-7 7"/></svg></button>'
  )
}
export const panel = (title, html, sub = 'Tailwhip') =>
  '<section class="cover"><div class="panel"><span class="eyebrow">' +
  sub +
  '</span><h2>' +
  title +
  '</h2>' +
  html +
  '</div></section>'
export const touch = matchMedia('(pointer:coarse)').matches
export const face = (id, look = 0) =>
  `<i aria-hidden="true" class="portrait" style="--offset:${(100 * id) / 9}%;--style:${(100 * look) / 3}%"></i>`
const stars = (n) => '<b class="stars">' + '★'.repeat(n) + '<i>' + '★'.repeat(3 - n) + '</i></b>'
const clue = (id) => (id === 8 ? 'Make every jump count.' : 'The view is best from the top.')
export function roster(s, p, preview, fresh = [], inGarage = false) {
  const chosen = crew[preview ?? s.character],
    hidden = mystery(p, chosen.id),
    next = preview !== null ? chosen : nextDriver(p.xp)
  const caption = p.testDrive
    ? 'All unlocked'
    : hidden
      ? inGarage
        ? 'Racing as ' + crew[s.character].name
        : clue(chosen.id)
      : preview !== null
        ? chosen.secret || chosen.xp - p.xp + ' XP needed · Racing as ' + crew[s.character].name
        : next
          ? next.xp - p.xp + ' XP to ' + next.name
          : unlocked(p, crew[8]) && unlocked(p, crew[9])
            ? 'Full roster'
            : 'Find the secret drivers'
  return (
    '<div class="roster"><div class="driver-title"><strong>' +
    (hidden ? '???' : chosen.name) +
    '</strong>' +
    (preview !== null ? icon('lock') : stars(p.stars[chosen.id])) +
    '<span>' +
    caption +
    '</span></div><div class="lineup">' +
    crew
      .map((k) => {
        const locked = !unlocked(p, k)
        if (mystery(p, k.id))
          return `<button class="driver locked unknown ${chosen.id === k.id ? 'picked' : ''}" data-action="driver-${k.id}" aria-label="Secret driver ${k.id - 7}. ${clue(k.id)}" aria-pressed="${chosen.id === k.id}"><b aria-hidden="true">?</b>${icon('lock')}</button>`
        return (
          '<button aria-label="' +
          k.name +
          ' the ' +
          k.species +
          (locked ? ', ' + (k.secret || 'unlock at ' + k.xp + ' XP') : '') +
          '" aria-pressed="' +
          (s.character === k.id) +
          '" class="driver ' +
          (locked ? 'locked ' : '') +
          (chosen.id === k.id ? 'picked' : '') +
          '" style="--hue:' +
          palette[k.id] +
          '" data-action="driver-' +
          k.id +
          '">' +
          face(k.id, s.looks?.[k.id]) +
          (locked ? icon('lock') : fresh.includes(k.id) ? '<em>New</em>' : '') +
          '</button>'
        )
      })
      .join('') +
    '</div></div>'
  )
}
const exitDrive =
  '<button class="cloud-link" data-action="exitdrive">' + icon('left') + 'Exit test drive</button>'
const champion =
  '<svg class="cupMark" viewBox="0 0 40 40"><path fill="#ffb825" d="M9 4H31V7H38V12Q37 23 27 23L23 26V31H30V36H10V31H17V26L13 23Q2 23 2 12V7H9ZM9 11H6Q6 17 11 19ZM31 11 29 19Q34 17 34 11Z"/><path fill="#fff59b" d="M10 5H29V8H17L16 21 13 18Z"/><path fill="#ca5524" d="M20 9 22 13 27 13 23 16 24 21 20 18 16 21 17 16 13 13 18 13Z"/></svg>'
const pennant =
  '<svg class="gridFlag" viewBox="0 0 44 40"><path fill="#fff6df" d="M12 3Q18 0 29 5 39 8 43 5L35 27Q29 29 22 26 16 23 10 25L5 38H1Z"/><path fill="#1e1623" d="M11 11 14 4H21L18 11ZM18 11 25 13 23 20 16 18ZM25 13 28 6 35 8 32 15ZM32 15H38L36 21H30ZM9 18H16L14 23H7ZM23 20 30 21 28 26 21 24Z"/></svg>'
const helmets =
  '<svg class="helmetMark" viewBox="0 0 48 40"><path fill="#f55729" d="M19 19Q20 4 32 4T47 20L45 32H19Z"/><path fill="#10152a" d="M35 13H46V18L36 20Q31 15 35 13Z"/><path fill="#fff4ce" stroke="#141626" stroke-width="2.6" d="M4 34Q-2 24 6 15T25 11Q35 15 35 34Z"/><path fill="#171a2c" d="M20 18H33L35 25H23Q15 21 20 18Z"/></svg>'
export function menu(s, p, preview, saved, fresh = [], sync = 'Sign in') {
  const next = p.testDrive ? null : nextDriver(p.xp),
    from = next ? crew[next.id - 1].xp : 0
  const percent = next ? (100 * (p.xp - from)) / (next.xp - from) : 100
  return `<section class="menu start-screen">
    <h1 class="logo"><img src="/tailwhip.webp" alt="Tailwhip" draggable="false"></h1>
    <div class="tools"><button class="career" data-action="stats" aria-label="Trophies and progress">${champion}<strong>${p.testDrive ? 'Test drive' : saved ? p.xp + ' XP' : 'Not saved'}</strong><i style="width:${percent}%"></i></button>
    <button class="round" aria-label="${s.sound ? 'Mute' : 'Unmute'}" data-action="sound">${icon(s.sound ? 'volume' : 'mute')}</button>
    <button aria-label="Settings" class="round" data-action="settings">${icon('gear')}</button>
    ${p.testDrive ? exitDrive : `<button class="cloud-link" data-action="sync" aria-label="${sync}">${icon('account')}${sync}</button>`}</div>
    ${roster(s, p, preview, fresh)}
    <nav class="grid-choices">
      <button data-action="races" class="start-solo">${pennant}<strong>Solo race</strong></button>
      <button data-action="friends" class="start-pack">${helmets}<strong>Race friends</strong></button>
    </nav>
    <nav class="dock"><button data-action="races-cup">${champion}Grand Prix</button>
      <button data-action="garage">${icon('wrench')}Garage</button>
      <button data-action="controls">${icon('controls')}How to play</button>
    </nav></section>`
}
export function winningDrivers(reward) {
  return reward.unlocks
    .map(
      (k) =>
        `<div class="unlock">${face(k.id)}<div><small>Driver unlocked</small><b>${k.name} the ${k.species}</b></div></div>`,
    )
    .join('')
}
export function winnings(reward, saved) {
  if (reward.next.testDrive) return '<div class="payout">Test drive · Results last until you reload.</div>'
  const { next, gain, bonuses, complete, job } = reward,
    goal = nextDriver(next.xp)
  const from = goal ? crew[goal.id - 1].xp : 0
  const progress = goal ? (100 * (next.xp - from)) / (goal.xp - from) : 100
  return `<div class="payout">
  ${winningDrivers(reward)}
  ${reward.styles?.length ? `<div class="look-prize"><strong>${crew[reward.driver].name} · New ${reward.styles.length > 1 ? 'looks' : 'look'}</strong>${reward.styles.map((i) => `<button data-action="prize-${i}" aria-pressed="${reward.worn === i}">${face(reward.driver, i)}${reward.worn === i ? 'Equipped' : 'Equip ' + lookNames(reward.driver)[i]}</button>`).join('')}</div>` : ''}
  <div class="pay-line"><strong>+${gain} XP</strong><span>${next.xp} XP total${saved ? '' : ' · Save unavailable'}</span></div>
  <div class="xp-track"><i style="width:${progress}%"></i></div>
  <div class="next-racer">${goal ? goal.xp - next.xp + ' XP to ' + goal.name : 'All XP drivers unlocked'}</div>
  ${reward.drops.length ? `<div class="earned"><b>Gear unlocked</b> ${reward.drops.join(' · ')}</div>` : ''}
  ${reward.mastery ? masteryCard(reward.mastery, crew[reward.driver].name) : ''}
  <details><summary>XP breakdown</summary>${bonuses.map(([label, n]) => '<div class="result-line">' + label + '<span>+' + n + '</span></div>').join('')}${complete ? '' : '<p>Missed challenge · ' + job.title + '</p>'}</details>
  </div>`
}
export function hasRaceUnlock(reward) {
  return reward.access?.cup >= 0 || !!reward.access?.tracks.length
}
// Show all the race rewards on one screen, even when the same finish
// earns a driver. Keep the shortcuts available on the podium afterwards.
function raceTickets(reward, interactive = false) {
  if (!hasRaceUnlock(reward)) return ''
  const { cup, tracks } = reward.access
  const ticket = (target, name, photo, isCup) => {
    const tag = interactive ? 'button' : 'div'
    return `<${tag} class="ticket" style="${coursePhoto(photo)}" ${interactive ? 'data-action="unlocked-' + target + '"' : ''}>
      ${isCup ? champion : pennant}
      <span><small>${isCup ? 'Cup' : 'Track'} unlocked</small><b>${name}</b></span>
      ${interactive ? icon('right') : ''}
      </${tag}>`
  }
  return (
    '<div class="race-prizes">' +
    (cup >= 0 ? ticket('cup', cups[cup].name, cups[cup].tracks[0], true) : '') +
    tracks.map((id) => ticket(id, courses[id].name, id, false)).join('') +
    '</div>'
  )
}
function raceReveal(reward) {
  const { cup, tracks } = reward.access
  const tournament = cup >= 0 ? cups[cup] : null
  const first = courses[tournament ? tournament.tracks[0] : tracks[0]]
  return `<section class="reveal race-reveal" role="dialog" aria-modal="true" aria-labelledby="won" style="--team:${first.accent};${coursePhoto(first.id)}">
    <div class="reveal-art"><div class="rays"></div><div class="postcard">${tournament ? champion : pennant}</div></div>
    <div class="reveal-title"><div class="banner">${tournament ? 'Cup' : 'Track'} unlocked</div>
    <h2 id="won">${tournament ? tournament.name : first.name}</h2>
    <p>${tournament ? 'Four races · Grand Prix' : first.tagline + ' · ' + (first.length / 1000).toFixed(2) + ' km'}</p>
    ${raceTickets({ access: { cup: -1, tracks: tournament ? tracks : tracks.slice(1) } })}
    <button class="stamp" data-action="collect">View results ›</button>
    </div></section>`
}
export function reveal(reward, index, canEquip) {
  if (!reward.unlocks[index]) return raceReveal(reward)
  const k = reward.unlocks[index],
    many = reward.unlocks.length > 1
  return `<section class="reveal" role="dialog" aria-modal="true" aria-labelledby="won" style="--team:${palette[k.id]}">
  <div class="reveal-art"><div class="rays"></div>${face(k.id)}<div class="flare"></div></div>
  <div class="reveal-title"><div class="banner">Driver unlocked${many ? ' &nbsp; ' + (index + 1) + ' / ' + reward.unlocks.length : ''}</div>
    <h2 id="won">${k.name}</h2><strong>The ${k.species}</strong>
    <p>${k.secret || 'Reached ' + k.xp + ' XP'} &nbsp; · &nbsp; ${reward.next.xp} XP total</p>
    ${index === 0 ? raceTickets(reward) : ''}
    ${canEquip ? '<button class="stamp" data-action="wear">Equip ' + k.name + '</button>' : ''}
    <button class="${canEquip ? 'pass' : 'stamp'}" data-action="collect">${index + 1 === reward.unlocks.length ? 'View results' : 'Next unlock'} ›</button>
  </div></section>`
}
const tips = {
  buttons: 'Tap an arrow or slide across both to steer.',
  drag: 'Touch the road and drag left or right. Lift to straighten.',
  stick: 'Touch anywhere in the lower left. Slide to steer and lift to center.',
}
export function steeringChoices(s) {
  if (!touch) return ''
  return (
    '<div class="drive-style" role="group" aria-label="Steering"><b>Steering</b>' +
    tabs('steering', modes, s.steering) +
    '<p>' +
    tips[s.steering] +
    '</p></div>'
  )
}
export function itemPractice(canDodge, id = 0) {
  const grid = reel
    .map(
      (key) =>
        '<button data-action="practice-' +
        key +
        '">' +
        icon(key) +
        '<span>' +
        items[key][0] +
        '</span></button>',
    )
    .join('')
  return panel(
    'Try a power-up',
    '<div class="item-practice">' +
      grid +
      '</div>' +
      '<button class="special-power" data-action="practice-' +
      signatures[id] +
      '">' +
      icon(signatures[id]) +
      '<span>' +
      crew[id].name +
      ' · ' +
      items[signatures[id]][0] +
      '<small>' +
      items[signatures[id]][2] +
      '</small></span></button>' +
      (canDodge ? btn('practice-dodge', 'Dodge a Crownshot', 'play') : '') +
      btn('practice-back', 'Back', 'left'),
    'Test drive',
  )
}
export function controls(s) {
  let bindings = touch
    ? [
        ['Start boost', 'REV'],
        ['Accelerate', 'Auto'],
        ['Steer', modes[s.steering]],
        ['Slide in a turn', 'Drift'],
        ['Slow down', 'Brake'],
        ['Use item', 'Tap item'],
        ['Aim behind', 'Swipe item ↓'],
        ['Look back', 'Hold mirror'],
      ]
    : [
        ['Start boost', 'W / ↑'],
        ['Accelerate', 'W / ↑'],
        ['Brake', 'S / ↓'],
        ['Steer', 'A D / ← →'],
        ['Drift', 'Space'],
        ['Use item', 'Shift / E'],
        ['Aim behind', 'Q'],
        ['Look back', 'R'],
        ['Pause', 'Esc'],
      ]
  return panel(
    'How to play',
    steeringChoices(s) +
      bindings.map(([name, key]) => '<div class="row">' + name + '<kbd>' + key + '</kbd></div>').join('') +
      '<p>Double boxes fill both slots. Use one to bring up the next. Hold an oil slick, mine or Tail guard behind you. Each driver also has a signature power.</p><p>Gamepad · RT accelerates, LT brakes, A drifts, B fires, X aims back and Y looks behind.</p><p>Carry a drift through a bend and release when the bar turns gold for a clean exit. Link another clean exit in the opposite direction within 2.65 seconds for a longer boost.</p><p>Time your revs for a boost off the line.</p><p>Aim Seeker, Zap, Frost or Ricochet behind you. Oil and mines drop behind automatically. Hold Tail guard to block and release to fire.</p><p>Crownshot hunts the leader. Use a shield or tap Drift just as the gold bar runs out to hop over the hit.</p><p>Look for yellow AIR signs beside the track. Tap drift while steering to hop sideways over traps. Hold Drift to slide. Steer into the turn to tighten your line or steer out to widen it. Release on blue, orange or violet for a boost. Tap drift again in the air to trick. Follow close behind a kart for a slipstream. Follow the green arrows to take a shortcut.</p><details><summary>All ' +
      reel.length +
      ' power-ups</summary>' +
      reel
        .map(
          (k) =>
            '<div class="row handbook">' +
            icon(k) +
            ' ' +
            items[k][0] +
            '<small>' +
            items[k][2] +
            '</small></div>',
        )
        .join('') +
      '</details>' +
      btn('home', 'Back', 'left', true),
  )
}
export function prefs(s, testDrive = false) {
  const row = (k, name, arr, values = arr.map((a, i) => i)) =>
    '<div class="row">' +
    name +
    '<div class="choice">' +
    arr
      .map(
        (a, i) =>
          '<button class="' +
          (s[k] === values[i] ? 'current' : '') +
          '" data-action="set-' +
          k +
          '-' +
          values[i] +
          '">' +
          a +
          '</button>',
      )
      .join('') +
    '</div></div>'
  return panel(
    'Settings',
    steeringChoices(s) +
      '<div class="row"><span>Kart color</span><div class="paints">' +
      palette
        .map(
          (color, i) =>
            '<button class="swatch ' +
            (s.color === i ? 'selected' : '') +
            '" data-action="color-' +
            i +
            '" style="--paint:' +
            color +
            '" aria-pressed="' +
            (s.color === i) +
            '" aria-label="' +
            ['Vermilion', 'Azure', 'Yellow', 'Violet', 'Mint', 'White', 'Rose', 'Midnight', 'Indigo', 'Gold'][
              i
            ] +
            '"></button>',
        )
        .join('') +
      '</div></div>' +
      (touch ? row('sensitivity', 'Drag & stick', ['Soft', 'Std', 'Quick'], [0.8, 1, 1.25]) : '') +
      row('driftAssist', 'Drift assist', ['Off', 'On'], [false, true]) +
      row('haptics', 'Vibration', ['Off', 'On'], [false, true]) +
      row('level', 'Rivals', ['Easy', 'Sport', 'Pro']) +
      row('quality', 'Graphics', ['Auto', 'Fast', 'High'], ['auto', 'fast', 'high']) +
      row('cam', 'Camera', ['Chase', 'Close']) +
      (s.quality === 'fast' || (s.quality === 'auto' && touch)
        ? ''
        : row('blur', 'Motion blur', ['Off', 'On'], [false, true])) +
      row('sound', 'All sound', ['Off', 'On'], [false, true]) +
      row('music', 'Music', ['Off', 'On'], [false, true]) +
      row('voices', 'Jump cheers', ['Off', 'On'], [false, true]) +
      '<p>' +
      {
        auto: touch
          ? 'Auto adjusts resolution as you race. Choose High for motion blur.'
          : 'Resolution and reflections adapt to frame time.',
        fast: 'Lower resolution, simpler reflections and reduced effects.',
        high: 'Full effects, temporal smoothing and sharper shadows.',
      }[s.quality] +
      '</p>' +
      (testDrive
        ? btn('exitdrive', 'Exit test drive', 'left')
        : '<button class="textbtn save-settings" data-action="sync">' +
          icon('account') +
          ' Account</button>') +
      '<button class="bench-link" data-action="benchmark">Run a 20-second performance test ›</button>' +
      btn('home', 'Done', 'left', true),
  )
}
export function racing(trial, online, s) {
  const touchBtn = (key, label, content, extra = '') =>
    '<button class="' + extra + '" aria-label="' + label + '" data-key="' + key + '">' + content + '</button>'
  return (
    '<section class="hud ' +
    (trial ? 'time-trial' : online ? 'room-grid' : 'solo-grid') +
    '"><div class="preamble"><small>3 LAPS &nbsp; / &nbsp; ' +
    (trial ? 'TIME TRIAL' : online ? 'FRIENDS' : 'SOLO') +
    '</small><b>' +
    courses[courseId].name +
    '</b>' +
    (online ? '' : '<button data-action="skip">Skip intro ›</button>') +
    '</div><div id="launch" hidden><b id="digit"></b><div class="rev-info"><strong id="rev-prompt"></strong><div id="tach"><i></i></div></div></div><div id="driftHud"><span id="driftName"></span><div id="driftBands"><i></i><i></i><i></i></div></div><div class="position" id="place"></div><div class="timer" id="timer"></div><button class="round" aria-label="Pause" data-action="pause">' +
    icon('pause') +
    '</button><canvas id="map" width="460" height="480"></canvas><div class="speed"><b id="speed"></b> <span class="unit">KM/H</span><div class="bar" id="bar"><i></i></div></div><div class="nitro" id="nitro">' +
    '<i id="item-icon"></i><div><strong id="item-name"></strong><small id="item-hint"></small></div><kbd>SHIFT / E</kbd></div><div class="challenge" id="challenge"></div><div id="reel" hidden></div><div id="crown-alert" hidden>' +
    icon('crown') +
    '<span id="crown-name"></span><i></i></div><aside id="pocket" hidden></aside><div id="target" hidden></div><div id="msg" class="message"></div><div class="tip" id="tip">W / ↑ &nbsp; Accelerate &nbsp; · &nbsp; A D / ← → &nbsp; Steer &nbsp; · &nbsp; Space &nbsp; Drift</div><div class="touch">' +
    (s.steering === 'buttons'
      ? '<div class="steering">' +
        touchBtn('ArrowLeft', 'Left', icon('left')) +
        touchBtn('ArrowRight', 'Right', icon('right')) +
        '<i></i></div>'
      : '<div id="steer-guide" class="' +
        s.steering +
        '" aria-hidden="true"><i></i></div><span class="drive-hint">' +
        icon('left') +
        (s.steering === 'drag' ? 'Drag to steer' : 'Touch here') +
        icon('right') +
        '</span>') +
    touchBtn(
      'KeyR',
      'Look back',
      '<svg viewBox="0 0 32 24"><path d="M3 16L5 7Q6 5 10 5H23Q26 5 27 8L29 16Q29 19 26 19H6Q3 19 3 16ZM16 5V1M10 15l3-4m3 4 3-4"/></svg>',
      'mirror',
    ) +
    touchBtn('ArrowDown', 'Brake', 'Brake', 'brake') +
    touchBtn('Space', 'Drift', 'Drift') +
    touchBtn('Rev', 'Rev engine', 'REV', 'rev-button') +
    touchBtn(
      'KeyE',
      'Use item',
      '<i id="mobile-icon"></i><span id="mobile-item"></span><b id="rear-guide"></b>',
      'fire',
    ) +
    '</div></section>'
  )
}
let mapId = -1,
  course,
  centerX,
  centerZ,
  scale
function mini(el, cars) {
  const c = el.getContext('2d')
  if (mapId !== courseId || !el._road) {
    const bg = document.createElement('canvas')
    bg.width = el.width
    bg.height = el.height
    el._road = bg
    const c = bg.getContext('2d')
    mapId = courseId
    course = Array.from({ length: 350 }, (_, i) => road((i * L) / 350).p)
    const xs = course.map((p) => p.x),
      zs = course.map((p) => p.z)
    centerX = (Math.min(...xs) + Math.max(...xs)) / 2
    centerZ = (Math.min(...zs) + Math.max(...zs)) / 2
    scale = 380 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs))
    c.translate(230, 240)
    c.scale(scale, scale)
    c.translate(-centerX, -centerZ)
    c.beginPath()
    for (let p of course) c.lineTo(p.x, p.z)
    c.closePath()
    c.lineJoin = 'round'
    c.strokeStyle = '#121620ae'
    c.lineWidth = 21
    c.stroke()
    c.lineWidth = 8
    c.strokeStyle = '#fff'
    c.stroke()
  }
  c.clearRect(0, 0, 460, 480)
  c.drawImage(el._road, 0, 0)
  c.save()
  c.translate(230, 240)
  c.scale(scale, scale)
  c.translate(-centerX, -centerZ)
  for (let i = cars.length - 1; i >= 0; i--) {
    const car = cars[i]
    const { x, z } = road(car.d).p
    c.beginPath()
    c.arc(x, z, car.i ? 10 : 16, 0, Math.PI * 2)
    c.strokeStyle = car.i ? '#172232' : '#fff'
    c.lineWidth = 5
    c.stroke()
    c.fillStyle = palette[car.color]
    c.fill()
  }
  c.restore()
}
function writeText(el, value) {
  if (el._value !== value) {
    el._value = value
    el.textContent = value
  }
}
const $ = (id) => document.getElementById(id)
export function update(cars, ranking, sim, count, toast, until, job) {
  if (!$('place')) return
  const c = cars[0],
    place = ranking.indexOf(c) + 1
  document.querySelector('.hud').classList.toggle('cinematic', count > 3)
  const large = count > 0 || sim < 0.68
  const hud = document.querySelector('.hud')
  hud.classList.toggle('on-grid', count > 0)
  const launch = $('launch')
  launch.hidden = !large || count > 3
  if (!launch.hidden) {
    const digit = Math.max(0, Math.ceil(count))
    const state = digit === 0 ? 'go' : 'countdown'
    if (launch.dataset.phase !== state) launch.dataset.phase = state
    writeText($('digit'), digit || 'GO!')
    writeText($('rev-prompt'), launchCue(c, count))
    $('tach').firstChild.style.transform = 'scaleX(' + (0.07 + 0.93 * c.rev).toFixed(3) + ')'
  }
  let message = !large && until > sim ? toast : ''
  if (!large) {
    if (c.blocked) message = c.rail > 0 ? 'Steer left' : 'Steer right'
    else if (c.incoming > 0) message = c.incomingRearShot ? 'Head on · Dodge!' : 'Incoming · Dodge!'
    else if (c.air > 0.12 && !c.trick) message = touch ? 'Tap drift to trick' : 'Space to trick'
  }
  if (!large && c.confirm > 0 && !c.blocked) message = 'Direct hit!'
  if (!large && c.exitPerfect > 0 && !c.blocked && !c.incoming)
    message = c.chain > 1 ? 'Switchback ×' + c.chain + '!' : 'Clean exit!'
  writeText($('msg'), message)
  const tier = $('driftHud')
  tier.classList.toggle('sweet', c.exitWindow > 0)
  tier.hidden = large || !(c.drift || c.draft > 0.08 || c.guard || c.iced || c.chainTime > 0)
  if (!tier.hidden)
    writeText(
      $('driftName'),
      c.guard
        ? c.guardItem === 'oil' || c.guardItem === 'mine'
          ? 'Release to drop'
          : 'Guard · release to fire'
        : c.iced
          ? c.reaction === 4
            ? 'Oil slick'
            : 'Frozen'
          : c.drift
            ? c.exitWindow > 0
              ? 'Clean exit · Release'
              : ['Drift', 'Release · Boost', 'Release · Super', 'Release · Perfect'][c.tier]
            : c.chainTime > 0
              ? (c.chain > 1 ? '×' + c.chain + ' · ' : '') + 'Link opposite drift'
              : 'Slipstream ' + Math.round(c.draft * 100) + '%',
    )
  if (!tier.hidden) {
    const meter = $('driftBands')
    meter.hidden = !c.drift || !!c.guard || !!c.iced
    if (meter.dataset.tier !== String(c.tier)) meter.dataset.tier = c.tier
    if (!meter.hidden)
      for (let i = 0; i < 3; i++) {
        const lo = driftBands[i - 1] || 0
        const k = Math.min(1, Math.max(0, (c.drift - lo) / (driftBands[i] - lo)))
        meter.children[i].style.setProperty('--charge', k.toFixed(2))
      }
  }
  tier.style.color =
    c.exitWindow > 0 || (!c.drift && c.chainTime > 0 && !c.guard && !c.iced)
      ? '#ffcf55'
      : ['#fff', '#69e6ff', '#ffa12b', '#f697ff'][c.tier] || 'white'
  writeText($('timer'), clock(sim))
  const position = $('place')
  const keyRank = place + c.lap * 10
  if (position._key !== keyRank) {
    position._key = keyRank
    position.innerHTML =
      (c.trial ? 'TT' : place + ' <small>/ ' + cars.length + '</small>') +
      '<span>LAP ' +
      Math.min(c.lap + 1, 3) +
      ' / 3</span>'
  }
  writeText($('speed'), Math.round(c.v * 3.6))
  $('bar').classList.toggle('boost', c.boost > 0)
  const bar = $('bar').firstChild,
    velocity = Math.round((c.v / 49) * 100)
  if (bar._v !== velocity) {
    bar._v = velocity
    bar.style.transform = 'scaleX(' + velocity / 100 + ')'
  }
  $('tip').hidden = large || sim > 2.3 || touch
  const slot = $('nitro'),
    fire = document.querySelector('.fire')
  const target = $('target')
  const victim = c.lockSlot >= 0 ? cars.find((k) => (k.slot ?? k.i) === c.lockSlot) : null
  target.hidden = large || !!c.mark || !victim
  if (!target.hidden) {
    target.classList.toggle('aim-rear', !!c.lockRear)
    writeText(target, safeName(victim.name || crew[victim.character].name))
  }
  const pocket = $('pocket')
  const queue = c.guardItem ? c.item : c.reserve
  const waiting = !!(c.roll && (c.item || c.pendingReserve))
  const held = queue || (waiting ? 'mystery' : '')
  if (pocket.dataset.id !== held) {
    pocket.dataset.id = held
    pocket.innerHTML = held ? icon(held) : ''
    pocket.setAttribute('aria-label', held ? 'Next · ' + (items[held]?.[0] || 'Shuffling') : 'Empty')
  }
  pocket.hidden = large || !held
  const rolling = !!c.roll && !c.item && !c.guardItem
  const active = c.guardItem || c.item
  const key = rolling ? reel[Math.floor((duration - c.roll) * 12) % reel.length] : active || 'mystery'
  const next = key + rolling + !!c.guardItem
  const alert = $('crown-alert')
  alert.hidden = !c.mark || large
  if (!alert.hidden) {
    const protectedNow = c.shield || c.giant || c.guard || c.immune > c.mark
    writeText(
      $('crown-name'),
      protectedNow ? 'Protected' : c.mark > 0.36 ? 'Crownshot' : touch ? 'Tap Drift!' : 'Tap Space!',
    )
    alert.lastChild.style.transform = 'scaleX(' + (c.mark / 1.6).toFixed(3) + ')'
    alert.classList.toggle('urgent', !protectedNow && c.mark <= 0.36)
  }
  $('reel').hidden = !rolling || !!c.mark
  $('msg').hidden = !!c.mark || (!!rolling && !large)
  if (slot.dataset.state !== next) {
    if (rolling) {
      const idx = reel.indexOf(key)
      $('reel').innerHTML = [-1, 0, 1]
        .map((offset) => {
          const k = reel[mod(idx + offset, reel.length)]
          return '<span style="color:' + items[k][1] + '">' + icon(k) + '</span>'
        })
        .join('')
    }
    slot.dataset.state = next
    const [name, color, help] = items[key] || ['Item', '#e6f2fc', 'Collect a ? token']
    for (const el of [slot, fire]) {
      el.classList.toggle('charged', !!active)
      el.classList.toggle('rolling', !!rolling)
      el.style.setProperty('--power', color)
    }
    const aimed = canAimBack(key) && !rolling
    $('rear-guide').textContent = aimed ? '↓ BACK' : ''
    slot.querySelector('kbd').textContent = aimed ? 'E ↑   Q ↓' : 'SHIFT / E'
    $('mobile-icon').innerHTML = $('item-icon').innerHTML = icon(key)
    $('item-name').textContent = rolling ? 'Shuffling…' : name
    $('item-hint').textContent = rolling ? 'Random item' : help
    $('mobile-item').textContent = rolling ? '…' : c.guardItem ? 'Release' : active ? name : 'Item'
    fire.setAttribute(
      'aria-label',
      active ? 'Use ' + name + (aimed ? ', swipe down to fire backward' : '') : 'Item slot',
    )
  }
  const current = Math.min(job.target, c.stats[job.key])
  $('challenge').classList.toggle('complete', current === job.target)
  writeText(
    $('challenge'),
    (current === job.target ? '✓ ' : '') +
      job.title +
      '  ·  ' +
      (current === job.target ? '+50 XP' : current + '/' + job.target),
  )
  const trackMap = $('map')
  if (trackMap._t == null || Math.abs(sim - trackMap._t) >= 0.05) {
    mini(trackMap, cars)
    trackMap._t = sim
  }
}

function tabs(group, choices, selected) {
  return (
    '<div class="tabs">' +
    Object.entries(choices)
      .map(
        ([k, title]) =>
          '<button data-action="' +
          group +
          '-' +
          k +
          '" aria-pressed="' +
          (k === selected) +
          '">' +
          title +
          '</button>',
      )
      .join('') +
    '</div>'
  )
}
export const safeName = (str) =>
  String(str || '')
    .replace(/[^a-zA-Z0-9 ._-]/g, '')
    .slice(0, 14)
const trackGoal = (id) => 'Finish ' + courses[trackOrder[trackOrder.indexOf(id) - 1]].name
const cupGoal = (id) => 'Top 3 in ' + cups[id - 1].name
function coursePhoto(id) {
  const image =
    id < 6
      ? `url(/routes.jpg) center ${id * 20}% / 100% 600%`
      : `url(/grand-prix.jpg) ${(id % 3) * 50}% ${id < 9 ? 0 : 100}% / 300% 200%`
  return `--tone:${courses[id].accent};--photo:${image}`
}
export function races(s, p, type, selected, active, page = 0) {
  const cup = type === 'cup',
    trial = type === 'trial'
  const nav = tabs('type', { quick: 'Quick race', cup: 'Grand Prix', trial: 'Time trial' }, type)
  const available = cup
    ? cups.filter((_, i) => cupOpen(p, i, active)).length
    : trackOrder.filter((id) => trackOpen(p, id)).length
  const tabsByCup = cups
    .map((c, i) => {
      const count = c.tracks.filter((id) => trackOpen(p, id)).length
      return `<button data-action="page-${i}" aria-label="${c.name}, ${count} of 4 tracks unlocked" aria-pressed="${page === i}">${c.name.replace(' Cup', '')}<i>${count}/4</i></button>`
    })
    .join('')
  const browsingLocked = !cup && !cups[page].tracks.some((id) => trackOpen(p, id))
  const cards = trackOrder
    .map((id) => {
      const k = courses[id],
        open = trackOpen(p, id)
      const best = p.records[id][trial ? 3 : s.level]
      return `<button class="route" ${cups[page].tracks.includes(id) ? '' : 'hidden'} data-action="track-${id}" style="${coursePhoto(id)}" aria-pressed="${s.track === id}" ${open ? '' : 'disabled'}>
    ${!open ? '<i class="padlock">' + icon('lock') + '</i>' : !p.testDrive && id !== 0 && !p.records[id].some(Boolean) ? '<em class="new-route">New</em>' : ''}
    <b>${k.name}</b><small>${open ? (best ? clock(best) + ' · ' : '') + (k.length / 1000).toFixed(2) + ' km' : trackGoal(id)}</small></button>`
    })
    .join('')
  const trophy = cups
    .map((c, i) => {
      const open = cupOpen(p, i, active)
      const standing = medals[p.cups[i]] || (active?.id === i ? active.round + 1 + '/4' : '')
      return `<button class="cup-row" data-action="cup-${i}" style="${coursePhoto(c.tracks[0])}" aria-pressed="${i === selected}" ${open ? '' : 'disabled'}>
    ${open ? champion : icon('lock')}
    <div><b>${c.name}</b><small>${open ? c.tracks.map((j) => courses[j].name).join(' · ') : cupGoal(i) + ' overall'}</small></div>
    ${standing ? '<span>' + standing + '</span>' : ''}</button>`
    })
    .join('')
  return panel(
    p.testDrive ? 'Test drive' : 'Solo race',
    nav +
      (cup
        ? trophy
        : '<div class="track-pages" role="group" aria-label="Browse tracks by cup">' +
          tabsByCup +
          '</div><div class="routes">' +
          cards +
          '</div>') +
      (trial
        ? p.testDrive
          ? '<p>Three laps. Ghosts last until you reload.</p>'
          : '<p>Three laps. No rivals or pickups. Beat your best time to save a new ghost on this device.</p>'
        : '<div class="difficulty"><span>Rivals</span>' +
          tabs('set-level', { 0: 'Easy', 1: 'Sport', 2: 'Pro' }, String(s.level)) +
          '</div>') +
      (cup && active
        ? btn('continue', 'Resume ' + cups[active.id].name + ' · ' + (active.round + 1) + '/4', 'play', true)
        : '') +
      (browsingLocked
        ? btn(
            'returnpage-' + cups.findIndex((c) => c.tracks.includes(s.track)),
            'Back to ' + courses[s.track].name,
            'left',
          )
        : btn(
            'launchsolo',
            cup
              ? (active ? 'Replace cup with ' : 'Start ') + cups[selected].name
              : 'Race ' + courses[s.track].name,
            'flag',
            !cup || !active,
          )) +
      '<button class="textbtn" data-action="home">Back to menu</button>',
    p.testDrive
      ? 'All unlocked · Saves off'
      : crew[s.character].name +
          ' · ' +
          available +
          ' / ' +
          (cup ? cups.length + ' cups' : trackOrder.length + ' tracks') +
          ' unlocked',
  )
}
export function stats(s, p, tab, history, status, active) {
  const nav = tabs('stats', { goals: 'Challenges', cups: 'Cups', times: 'Records', friends: 'Friends' }, tab)
  const row = (label, right) => '<div class="result-line">' + label + '<span>' + right + '</span></div>'
  let body = ''
  if (tab === 'goals') {
    body = goals(p)
      .map(
        (g) =>
          '<div class="goal"><span class="eyebrow">' +
          g.type +
          ' · +' +
          g.xp +
          ' XP</span>' +
          row(g.title, g.n + '/' + g.target) +
          '<div class="xp-track"><i style="width:' +
          (100 * g.n) / g.target +
          '%"></i></div></div>',
      )
      .join('')
    body +=
      '<h3>Secret drivers</h3>' +
      crew
        .slice(8)
        .map((k) =>
          mystery(p, k.id)
            ? row('<i class="unknown-mark">?</i> ???', clue(k.id))
            : row(face(k.id) + k.name, 'Unlocked'),
        )
        .join('')
  } else if (tab === 'cups') {
    body =
      cups
        .map((k, i) =>
          cupOpen(p, i, active)
            ? row(
                icon('trophy') + k.name,
                medals[p.cups[i]] || (active?.id === i ? 'Round ' + (active.round + 1) + '/4' : 'Open'),
              )
            : row(icon('lock') + k.name, cupGoal(i)),
        )
        .join('') +
      '<p>Finish in the top three overall to unlock the next cup on any difficulty. The last race breaks ties.</p>' +
      btn('races-cup', 'Grand Prix', 'flag', true)
  } else if (tab === 'times') {
    body = trackOrder
      .map((id) => courses[id])
      .map((k) =>
        !trackOpen(p, k.id)
          ? row(icon('lock') + k.name, trackGoal(k.id))
          : '<h3>' +
            k.name +
            '</h3><div class="records">' +
            ['Easy', 'Sport', 'Pro', 'Trial']
              .map(
                (name, i) =>
                  '<span>' +
                  name +
                  '<b>' +
                  (p.records[k.id][i] ? clock(p.records[k.id][i]) : '—') +
                  '</b></span>',
              )
              .join('') +
            '</div>',
      )
      .join('')
  } else {
    const boards = courses
      .map((k) => {
        const by = new Map()
        for (const r of history.filter((r) => r.course === k.id))
          for (const e of r.entries) {
            const name = e.you ? 'You' : safeName(e.name)
            by.set(name, Math.min(by.get(name) || Infinity, e.time))
          }
        return by.size
          ? '<h3>' +
              k.name +
              '</h3>' +
              [...by]
                .sort((a, b) => a[1] - b[1])
                .map(([name, t], i) => row(i + 1 + ' · ' + name, clock(t)))
                .join('')
          : ''
      })
      .join('')
    body =
      '<div class="nickname"><input class="code" id="nickname" placeholder="Racing name" maxlength="14" value="' +
      safeName(s.nickname) +
      '"><button data-action="rename">Save</button></div><p>Best times by racing name from up to 48 friend races.</p>' +
      last +
      boards +
      btn('friends', 'Race friends', 'group', true)
  }
  return panel(
    'Progress',
    nav +
      body +
      (p.testDrive ? btn('exitdrive', 'Exit test drive', 'left') : btn('sync', status, 'account', true)) +
      '<button class="textbtn" data-action="home">Back to menu</button>',
    p.testDrive
      ? 'Test drive · This session only'
      : p.xp +
          ' XP · ' +
          p.races +
          (p.races === 1 ? ' race · ' : ' races · ') +
          crew.filter((k) => unlocked(p, k)).length +
          ' / 10 drivers',
  )
}
function looks(s, p, k, trying) {
  const id = k.id,
    selected = s.looks?.[id] || 0
  return (
    '<div class="parts looks">' +
    lookNames(id)
      .map((name, i) => {
        const ready = canWear(p, id, i)
        const message =
          trying === i
            ? 'Preview'
            : ready
              ? selected === i
                ? 'Equipped'
                : 'Equip'
              : i < 2
                ? 'Preview'
                : i + ' stars'
        return `<button class="${!ready ? 'unearned ' : ''}${trying === i ? 'testing' : ''}" aria-pressed="${ready && selected === i}" data-action="look-${i}">${face(id, i)}<span>${name}<small>${message}</small></span></button>`
      })
      .join('') +
    '</div>'
  )
}
export function garage(s, p, tab, preview, fresh, trying = null) {
  if (mystery(p, preview))
    return `<section class="menu workshop">${btn('home', 'Done', 'left', true)}
    <article class="build mystery-build"><div><span class="eyebrow">${icon('lock')} Secret driver · ${String(preview + 1).padStart(2, '0')}</span><h2>${clue(preview)}</h2>
    ${btn('driver-' + s.character, 'Back to ' + crew[s.character].name, 'left')}</div></article>
    ${roster(s, p, preview, fresh, true)}</section>`
  const k = crew[preview ?? s.character],
    stats = handling[k.id]
  return (
    '<section class="menu workshop">' +
    btn('home', 'Done', 'left', true) +
    '<article class="build"><span class="eyebrow">' +
    (trying != null && tab === 'look'
      ? !unlocked(p, k)
        ? 'Preview · Unlock ' + k.name + ' first'
        : trying === 3
          ? 'Preview · Win a race with ' + k.name
          : 'Preview · Top 3 with ' + k.name
      : p.testDrive
        ? 'Test drive · All unlocked'
        : 'Garage · ' + p.xp + ' XP') +
    '</span><h2>' +
    k.name +
    ' <small>' +
    k.species +
    ' ' +
    stars(p.stars[k.id]) +
    '</small></h2>' +
    (unlocked(p, k)
      ? '<button class="mastery-open" data-action="mastery-' +
        k.id +
        '">Mastery · LV ' +
        (p.testDrive ? 6 : standing(p.mastery[k.id]).level) +
        ' ›</button>'
      : '') +
    '<div class="attributes">' +
    Object.entries(stats)
      .map(([name, v]) => '<label>' + name + '<span><i style="width:' + 20 * v + '%"></i></span></label>')
      .join('') +
    '</div>' +
    tabs('category', { look: 'Looks', ...labels }, tab) +
    (tab === 'look'
      ? looks(s, p, k, trying)
      : '<div class="parts">' +
        parts[tab]
          .map((label, i) => {
            const required = p.testDrive ? 0 : prices[tab][i]
            return (
              '<button data-action="kit-' +
              i +
              '" aria-pressed="' +
              (s[tab] === i) +
              '" ' +
              (p.xp < required ? 'disabled' : '') +
              '>' +
              label +
              (p.xp < required ? '<small>' + required + ' XP</small>' : '') +
              '</button>'
            )
          })
          .join('') +
        '</div>') +
    '<div class="paints">' +
    palette
      .map(
        (c, i) =>
          '<button class="swatch ' +
          (s.color === i ? 'selected' : '') +
          '" aria-label="Paint ' +
          (i + 1) +
          '" style="--paint:' +
          c +
          '" data-action="color-' +
          i +
          '"></button>',
      )
      .join('') +
    '</div>' +
    '</article>' +
    roster(s, p, preview, fresh) +
    '</section>'
  )
}
export function spectator(c, lens = 0) {
  return (
    '<div class="watch"><span class="eyebrow">Finished · Spectating</span><section><button aria-label="Previous" data-action="watch-prev">' +
    icon('left') +
    '</button><b>' +
    crew[c.character].name +
    ' · ' +
    (c.bot ? 'CPU' : safeName(c.name)) +
    '</b><button aria-label="Next" data-action="watch-next">' +
    icon('right') +
    '</button></section><button data-action="lens">Camera · ' +
    ['Chase', 'Trackside', 'Aerial'][lens] +
    '</button><button data-action="standings">View results ›</button></div>'
  )
}
export function results(cars, ranking, best, reward, saved, series) {
  const c = cars[0],
    rank = ranking.indexOf(c) + 1
  const more = series && series.round < 4
  const place = c.trial
    ? reward.pb
      ? 'New record'
      : 'Trial complete'
    : rank === 1
      ? 'Victory!'
      : 'Finished ' + rank + (['', 'st', 'nd', 'rd'][rank] || 'th')
  const title =
    series?.round === 4 ? (reward.medal ? medals[reward.medal] + ' trophy' : 'Cup complete') : place
  const winner = reward.unlocks.at(-1)
  const actions = more
    ? '<button class="stamp" data-action="cupnext">Next · ' +
      courses[cups[series.id].tracks[series.round]].name +
      ' ›</button>'
    : (winner && reward.equipped == null
        ? '<button class="stamp" data-action="equip">Race as ' + winner.name + '</button>'
        : '') +
      '<button class="' +
      (winner && reward.equipped == null ? 'pass' : 'stamp') +
      '" data-action="solo">' +
      (c.trial
        ? 'Race ghost'
        : reward.equipped != null
          ? 'Race as ' + crew[reward.equipped].name
          : 'Race again') +
      '</button>'
  return `<section class="finish"><article>
    <header><div><span class="eyebrow">${courses[courseId].name}${series ? ' · ' + cups[series.id].name + ' ' + series.round + '/4' : ''}</span><h2>${title}</h2></div>
      <div class="timing"><strong>${clock(c.done)}</strong><small>${reward.ghostSaved ? (reward.next.testDrive ? 'Session ghost' : 'Ghost saved') : reward.pb ? 'Personal best' : 'Best ' + clock(best)}</small></div>
    </header>
    <div class="split">${c.times.map((t, i) => '<span>L' + (i + 1) + ' &nbsp;' + clock(t) + '</span>').join('')}</div>
    ${reward.mastery?.prizes.length && !reward.next.testDrive ? `<div class="mastery-ticket" style="--inkline:${palette[reward.driver]}">${face(reward.driver)}<div><small>${crew[reward.driver].name} · Level ${reward.mastery.level} · Unlocked</small><b>${reward.mastery.prizes.join(' + ')}</b></div></div>` : ''}
    ${raceTickets(reward, !more)}
    ${series?.round === 4 && cups[series.id + 1] && !cupOpen(reward.next, series.id + 1) ? '<p class="cup-retry">Finish in the top 3 overall to unlock ' + cups[series.id + 1].name + '.</p>' : ''}
    ${winnings(reward, saved)}
    ${
      series
        ? '<h3>Championship</h3>' +
          podiumOrder(series)
            .map(
              (i, rank) =>
                '<div class="result-line ' +
                (i === 0 ? 'self' : '') +
                '">' +
                (rank + 1) +
                ' · ' +
                crew[series.grid[i]].name +
                (i === 0 ? ' (you)' : '') +
                '<span>' +
                series.totals[i] +
                ' pts</span></div>',
            )
            .join('')
        : ''
    }
    </article><footer>${actions}
    <div class="resultnav"><button data-action="races">Change race</button><button data-action="home">Main menu</button></div></footer></section>`
}
