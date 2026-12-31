import { launchTables } from './launch-config.js'
import { rivalryIntro } from './grudge.js'
import { nextSwitch } from './switches.js'
import { recipes, fusion } from './fusion.js'
import { difficulty, rivals, recordTabs } from './difficulty.js'
import { masteryCard, standing } from './mastery.js'
import { modes } from './steering.js'
import { styleFor, comboSeconds } from './style.js'
import { decals } from './badges.js'
import {
  canWear,
  cupOpen,
  trackOrder,
  trackOpen,
  mystery, storyProgress,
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
import { handling, driftBands, trickWindow } from './sim.js'
import { approach } from './dynamics.js'
import { launchCue } from './start.js'
import { crew, nextDriver } from './career.js'
import { items, duration, reel, signatures, canAimBack, canSwap, canBlock, blockWindow } from './items.js'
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
  camera:
    'M3 6h4l1.5-3h7L17 6h4a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM16.4 13a4.4 4.4 0 1 1-8.8 0 4.4 4.4 0 0 1 8.8 0Z',
  movie: 'M2 5h13v14H2zM15 10l7-4v12l-7-4z',
  download: 'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6',
  share: 'M12 15V2m-5 5 5-5 5 5M7 10H4v12h16V10h-3',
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
  `<i aria-hidden="true" class="portrait${id >= 12 ? ' legends' : id >= 10 ? ' guest' : ''}" style="--offset:${id >= 12 ? (id-12)*25 : id >= 10 ? (id-10)*100 : (100 * id) / 9}%;--style:${(100 * look) / 3}%"></i>`
const stars = (n) => '<b class="stars">' + '★'.repeat(n) + '<i>' + '★'.repeat(3 - n) + '</i></b>'
const clue = (id) => id >= 12 ? crew[id].secret : (id === 8 ? 'Make every jump count.' : 'The view is best from the top.')
// Display order only. Driver IDs are stable in saves, race packets and sprite sheets.
export const lineup = [...crew.slice(0, 8), ...crew.slice(10,12), ...crew.slice(8, 10), ...crew.slice(12)]
// Zero has no public challenge or empty slot. Keep the same list for the
// keyboard, garage, lobby, home strip, progress counter and goals.
export const listedDriver = (p,k) => k.id !== 16 || unlocked(p,k)
export const visibleLineup = p => lineup.filter(k => listedDriver(p,k))
export function roster(s, p, preview, fresh = [], inGarage = false) {
  const drivers = visibleLineup(p)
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
          : drivers.every((k) => unlocked(p,k))
            ? 'Full roster'
            : 'See Goals for driver unlocks'
  return (
    '<div class="roster"><div class="driver-title"><strong>' +
    (hidden ? '???' : chosen.name) +
    '</strong>' +
    (preview !== null ? icon('lock') : stars(p.stars[chosen.id])) +
    '<span>' +
    caption +
    '</span></div><div class="lineup" style="--driver-count:' + drivers.length + '">' +
    drivers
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
    <nav class="grid-choices" aria-label="Play">
      ${[
        ['races', 'Solo race', '12 circuits', 0, 0],
        [p.testDrive ? 'friends' : 'pit', p.testDrive ? 'Race friends' : 'Multiplayer', p.testDrive ? 'Private room' : 'Online', 1, 3],
        ['story', 'Story', storyProgress(p) === 25 ? 'Replay chapters' : 'Chapter ' + (1 + Math.floor(storyProgress(p)/5)), 6, [1,10,12,13,14,15][Math.floor(storyProgress(p)/5)]],
        ['party', 'Party', '12 modes', 11, 4],
      ].map(([action, title, sub, track, id]) =>
        `<button data-action="${action}" class="mode-card" style="${coursePhoto(track)}">
          <strong>${title}</strong><small>${sub}</small>${face(id)}</button>`).join('')}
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
  ${reward.style?.total ? '<div class="earned"><b>Style</b> ' + reward.style.total + ' pts · Best ×' + reward.style.best + '</div>' : ''}
  ${reward.rally ? '<div id="weekly-prize"></div>' : ''}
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
export function pauseSound(on) {
  return `Tailwhip<button class="pause-sound" data-action="sound" role="switch" aria-label="Game sound" aria-checked="${on}">
    ${icon(on ? 'volume' : 'mute')} Sound ${on ? 'on' : 'off'}
  </button>`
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
function recipeList(interactive) {
  return recipes
    .map(([a, b, name, hint], i) => {
      const tag = interactive ? 'button' : 'div'
      return (
        '<' +
        tag +
        (interactive ? ' data-action="practice-fuse-' + i + '"' : '') +
        '>' +
        icon(a) +
        icon(b) +
        '<span><b>' +
        name +
        '</b> · ' +
        items[a][0] +
        ' + ' +
        items[b][0] +
        '<small>' +
        hint +
        '</small></span></' +
        tag +
        '>'
      )
    })
    .join('')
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
      '<details class="mixlist"><summary>Try a fusion · 9 recipes</summary>' +
      recipeList(true) +
      '</details>' +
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
      (canDodge
        ? btn('practice-dodge', 'Dodge a Crownshot', 'play') +
          btn('practice-block', 'Swap & perfect block', 'shield') +
          '<p>Move the shield to the front, then use it when the warning turns blue for a burst of speed.</p>'
        : '') +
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
        ['Trick after takeoff', 'Tap Drift'],
        ['Slow down', 'Brake'],
        ['Use item', 'Tap item'],
        ['Swap items', 'Tap reserve'],
        ['Aim behind', 'Swipe item ↓'],
        ['Look back', 'Hold mirror'],
      ]
    : [
        ['Start boost', 'W / ↑'],
        ['Accelerate', 'W / ↑'],
        ['Brake', 'S / ↓'],
        ['Steer', 'A D / ← →'],
        ['Drift', 'Space'],
        ['Trick after takeoff', 'Tap Space'],
        ['Use item', 'Shift / E'],
        ['Swap items', 'X'],
        ['Aim behind', 'Q'],
        ['Look back', 'R'],
        ['Pause', 'Esc'],
      ]
  return panel(
    'How to play',
    btn('school', 'Driving school', 'flag', true) +
      steeringChoices(s) +
      '<div class="guide-keys">' +
      bindings.map(([name, key]) => '<div class="row">' + name + '<kbd>' + key + '</kbd></div>').join('') +
      '</div><details open><summary>Drifting &amp; tricks</summary><p><b>Drift</b> · Hold ' +
      (touch ? 'Drift' : 'Space') +
      ' in a bend. Steer into the corner to tighten your line or out to widen it. Release on blue, orange or violet for a boost.</p>' +
      '<p><b>Tailwhip</b> · On gold, flick the other way as you release. Time it right to boost, swat shots and nudge rivals. A late flick costs speed.</p>' +
      '<p><b>Trick</b> · Look for the yellow AIR signs. Tap ' + (touch ? 'Drift' : 'Space') +
      ' just after takeoff. On the ground, tap while steering to hop over a trap.</p></details>' +
      '<details class="mixlist"><summary>Fuse two powers · 9 recipes</summary><p>Tap Fuse or press F or RB to spend both items. Practice any pair in Test Drive.</p>' +
      recipeList(false) +
      '</details><details><summary>Attack &amp; defense</summary><p>Double cores fill both slots. Tap the smaller item or press X to swap. Aim Seeker, Zap, Frost or Ricochet behind you. Oil and mines drop behind automatically.</p>' +
      '<p>Hold Tail guard to block and release to fire. Raise a shield or hold a defensive item in the last 0.32 seconds for a Perfect Block boost. To dodge a Crownshot, tap Drift just as the gold bar runs out.</p></details>' +
      '<details><summary>Speed, style &amp; shortcuts</summary><p>Time your revs for a boost off the line. Follow a kart for a slipstream or catch its glowing line. Avoid fire!</p>' +
      '<p>Release a drift on gold for a clean exit. Link an opposite clean exit within 2.65 seconds for a longer boost. Chain boosts, tricks, slipstreams and perfect blocks within 3.5 seconds for up to ×5 style. Drive clean to bank the points.</p>' +
      '<p>Green arrows mark shortcuts. Hit a cyan switch with your kart, Tailwhip or a projectile for five seconds of control. Open Alpine’s pass, raise the Neon drawbridge, divert lava, stall the press or surf the manta’s wake. Grapple the helicopter on Coconut Coast. Burst through the noodle shop window on Lantern Pass.</p></details>' +
      '<details><summary>Gamepad</summary><p>RT accelerates, LT brakes, A drifts or tricks in the air, B fires, X aims back, Y looks behind and LB swaps items.</p></details><details><summary>All ' +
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
    '<h3>Driving</h3>' + steeringChoices(s) +
      '<div class="row paint-row"><span>Kart color</span><div class="paints">' +
      palette
        .map(
          (color, i) =>
            '<button class="swatch ' +
            (s.color === i && !s.wrap ? 'selected' : '') +
            '" data-action="color-' +
            i +
            '" style="--paint:' +
            color +
            '" aria-pressed="' +
            (s.color === i && !s.wrap) +
            '" aria-label="' +
            ['Vermilion', 'Azure', 'Yellow', 'Violet', 'Mint', 'White', 'Rose', 'Midnight', 'Indigo', 'Gold', 'Coral', 'Cobalt'][
              i
            ] +
            '"></button>',
        )
        .join('') +
      '</div></div>' +
      (touch ? row('sensitivity', 'Drag & stick', ['Soft', 'Std', 'Quick'], [0.8, 1, 1.25]) : '') +
      row('driftAssist', 'Drift assist', ['Off', 'On'], [false, true]) +
      row('haptics', 'Vibration', ['Off', 'On'], [false, true]) +
      row(
        'level',
        'Rivals',
        rivals.map((r) => r.name),
        rivals.map((r) => r.id),
      ) +
      '<h3>Display</h3>' +
      row('quality', 'Graphics', ['Auto', 'Fast', 'High'], ['auto', 'fast', 'high']) +
      row('cam', 'Camera', ['Chase', 'Close']) +
      (s.quality === 'fast' || (s.quality === 'auto' && touch)
        ? ''
        : row('blur', 'Motion blur', ['Off', 'On'], [false, true])) +
      '<h3>Sound</h3>' +
      row('sound', 'All sound', ['Off', 'On'], [false, true]) +
      row('music', 'Music', ['Off', 'On'], [false, true]) +
      row('banter', 'Driver banter', ['Off', 'On'], [false, true]) +
      row('voices', 'Driver voices', ['Off', 'On'], [false, true]) +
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
      (launchTables && !testDrive && !navigator.globalPrivacyControl && navigator.doNotTrack !== '1' ? row('diagnostics','Game diagnostics',['Off','On'],[false,true]) : '') +
      '<a class="account-privacy" href="/privacy" target="_blank" rel="noopener noreferrer">Privacy &amp; data</a>' +
      '<button class="bench-link" data-action="benchmark">Run a 20-second performance test ›</button>' +
      btn('home', 'Done', 'left', true),
  )
}
function rivalIntro(duel) {
  if (!duel) return ''
  if (duel.human) return rivalryIntro(duel, face)
  if (!duel.previous)
    return '<div class="versus intro-versus"><small>Grand Prix</small><strong>Find your rival</strong></div>'
  const id = duel.opponent.character
  const { wins, races, last } = duel.previous || {}
  const plan = {
    pass: 'Covering the inside',
    defend: 'Defending the lead',
    payback: 'Out for payback',
    chase: 'Hunting your slipstream',
    close: 'Close finish last race',
  }
  return `<div class="versus intro-versus" style="--driver:${palette[id]}">${face(id)}
    <div><small>Rival · You ${wins}–${races - wins}</small><strong>${crew[id].name}</strong></div>
    <span>${plan[last]}</span></div>`
}
export function racing(trial, online, s, duel = null) {
  const touchBtn = (key, label, content, extra = '') =>
    '<button class="' + extra + '" aria-label="' + label + '" data-key="' + key + '">' + content + '</button>'
  return (
    '<section class="hud ' +
    (trial ? 'time-trial' : online ? 'room-grid' : 'solo-grid') +
    '">' +
    rivalIntro(duel) +
    '<div class="preamble"><small>3 LAPS &nbsp; / &nbsp; ' +
    (trial
      ? 'TIME TRIAL'
      : online
        ? online.warming
          ? 'PRACTICE'
          : online.kind?.toUpperCase() || 'FRIENDS'
        : duel
          ? 'GRAND PRIX'
          : 'SOLO') +
    '</small><b>' +
    courses[courseId].name +
    '</b>' +
    (online ? '' : '<button data-action="skip">Skip intro ›</button>') +
    '</div><div id="launch" hidden><b id="digit"></b><div class="rev-info"><strong id="rev-prompt"></strong><div id="tach"><i></i></div></div></div><div id="style-score" hidden></div><div id="driftHud"><span id="driftName"></span><div id="driftBands"><i></i><i></i><i></i></div></div><div class="position" id="place"></div><div class="timer" id="timer"></div><button class="round" aria-label="Pause" data-action="pause">' +
    icon('pause') +
    '</button><canvas id="map" width="460" height="480"></canvas><div class="speed"><b id="speed"></b> <span class="unit">KM/H</span><div class="bar" id="bar"><i></i></div></div><div class="nitro" id="nitro">' +
    '<i id="item-icon"></i><div><strong id="item-name"></strong><small id="item-hint"></small></div><kbd>SHIFT / E</kbd></div><div class="challenge" id="challenge"></div><div id="reel" hidden></div><div id="crown-alert" hidden>' +
    icon('crown') +
    '<span id="crown-name"></span><i></i></div><button id="fuse" type="button" data-key="KeyF" hidden></button><button id="pocket" type="button" data-key="KeyX" hidden></button><div id="target" hidden></div><div id="say" hidden></div><div id="msg" class="message"></div><div class="tip" id="tip">W / ↑ &nbsp; Accelerate &nbsp; · &nbsp; A D / ← → &nbsp; Steer &nbsp; · &nbsp; Space &nbsp; Drift</div>' +
    (duel ? '<div id="rival-marker" hidden></div>' : '') +
    (trial
      ? ''
      : '<div id="pursuit" hidden><svg viewBox="0 0 46 18"><path d="M2 2h11l10 4 10-4h11L23 16Z"/></svg></div>') +
    '<div class="touch">' +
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
function mini(el, cars, rival, guide, ghost) {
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
  // Map-scale interpolation shares the cached road samples across all
  // drivers, including the ghost, without constructing more 3D road frames.
  const point = (d) => {
    const n = (mod(d, L) * course.length) / L
    const i = Math.floor(n),
      f = n - i
    const a = course[i],
      b = course[(i + 1) % course.length]
    c.translate(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f)
  }
  if (guide) {
    c.save()
    point(guide.turn)
    c.rotate(Math.PI / 4)
    c.lineWidth = 7
    c.strokeStyle = '#0b1733'
    c.strokeRect(-18, -18, 36, 36)
    c.fillStyle = guide.danger ? '#ffb636' : '#39efb8'
    c.fillRect(-18, -18, 36, 36)
    c.restore()
  }
  if (Number.isFinite(ghost)) {
    c.save()
    point(ghost)
    c.beginPath()
    c.arc(0, 0, 26, 0, Math.PI * 2)
    c.lineWidth = 14
    c.strokeStyle = '#0b1733'
    c.stroke()
    c.lineWidth = 8
    c.strokeStyle = '#39e7ff'
    c.stroke()
    c.restore()
  }
  for (let i = cars.length - 1; i >= 0; i--) {
    const car = cars[i]
    if (car.offline) continue
    c.save()
    point(car.d)
    if (car === rival) {
      c.beginPath()
      c.moveTo(0, -27)
      c.lineTo(23, 0)
      c.lineTo(0, 27)
      c.lineTo(-23, 0)
      c.closePath()
      c.lineWidth = 5
      c.strokeStyle = '#25120c'
      c.stroke()
      c.fillStyle = '#ffd245'
      c.fill()
    }
    c.beginPath()
    c.arc(0, 0, car.i ? 10 : 16, 0, Math.PI * 2)
    c.strokeStyle = car.i ? '#172232' : '#fff'
    c.lineWidth = 5
    c.stroke()
    c.fillStyle = palette[car.color]
    c.fill()
    c.restore()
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
export function update(
  cars,
  ranking,
  sim,
  count,
  toast,
  until,
  job,
  duel = null,
  pace = null,
  lesson = false,
  gamepad = false,
) {
  if (!$('place')) return
  const c = cars[0],
    place = ranking.indexOf(c) + 1
  document.querySelector('.hud').classList.toggle('cinematic', count > 3)
  const large = !lesson && (count > 0 || (!c.lineChallenge && sim < 0.68))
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
  const routeClear = !large && !lesson && !c.mark
  const sector = routeClear ? approach(c, sim) : null
  const trigger = routeClear ? nextSwitch(c) : null
  // Give a hazard priority over an optional switch until a lane is safe.
  const guide = c.openTime && trigger ? trigger : sector || trigger
  let message = !large && until > sim && toast !== guide?.label ? toast : ''
  if (!large) {
    if (c.blocked) message = c.rail > 0 ? 'Steer left' : 'Steer right'
    else if (c.parry && c.stats.saves && toast?.match(/save|Captured|Return fire/)) message = toast
    else if (c.parry) message = 'Perfect block!'
    else if (c.whip) message = c.chain > 1 ? 'Tailwhip ×' + c.chain + '!' : 'Tailwhip!'
    else if (c.incoming > Math.max(c.shield, c.guard, c.giant, c.immune)) {
      const defend = !c.stun && !c.heldUse && canBlock(c.item)
      message =
        defend && c.incoming <= blockWindow
          ? touch
            ? 'Block now!'
            : 'E · Block!'
          : !defend && c.incoming > blockWindow && canSwap(c) && canBlock(c.reserve)
            ? touch
              ? 'Swap to block'
              : 'X · Swap to block'
            : c.incomingRearShot
              ? 'Head on · Dodge!'
              : 'Incoming · Dodge!'
    } else if (c.exitPerfect) message = c.chain > 1 ? 'Switchback ×' + c.chain + '!' : 'Clean exit!'
    else if (c.confirm > 0) {
      const victim = cars[c.lastVictim]
      message =
        c.hitCount > 1
          ? c.hitCount === 2
            ? 'Double hit!'
            : c.hitCount === 3
              ? 'Triple hit!'
              : c.hitCount + ' hits!'
          : victim?.character === c.rival
            ? 'Rival hit!'
            : victim?.reaction === 9
              ? 'Flattened!'
              : 'Direct hit!'
    } else if (trickWindow(c)) {
      const key = gamepad ? 'A' : touch ? 'Drift' : 'Space'
      message = c.heldDrift ? 'Release ' + key : 'Tap ' + key + ' to trick'
    }
  }
  $('msg').classList.toggle('parry', !!c.parry && !c.blocked)
  writeText($('msg'), message)
  const tier = $('driftHud')
  tier.classList.toggle('sweet', c.exitWindow > 0)
  tier.hidden = large || !(c.surfCharge || c.drift || c.draft > 0.08 || c.guard || c.iced || c.chainTime > 0)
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
              ? c.driftDir > 0
                ? '← Flick + release'
                : 'Flick + release →'
              : ['Drift', 'Release · Boost', 'Release · Super', 'Release · Perfect'][c.tier]
            : c.chainTime > 0
              ? (c.chain > 1 ? '×' + c.chain + ' · ' : '') + (c.linkDir > 0 ? '‹ Link left' : 'Link right ›')
              : c.surfCharge
                ? 'Line boost ' + Math.floor(100 * c.surfCharge) + '%'
                : 'Slipstream ' + Math.round(c.draft * 100) + '%',
    )
  if (!tier.hidden) {
    const meter = $('driftBands')
    meter.hidden = !c.drift || !!c.guard || !!c.iced
    const remaining = c.exitWindow ? c.exitWindow / (c.exitSpan || 0.36) : !c.drift ? c.chainTime / 2.65 : 0
    tier.classList.toggle('timing', remaining > 0 && !c.guard && !c.iced)
    if (remaining > 0) tier.style.setProperty('--remaining', remaining.toFixed(3))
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
  const badge = $('style-score'),
    style = styleFor(c)
  badge.hidden = large || !style?.phase
  if (!badge.hidden) {
    if (badge._value !== style.label) {
      writeText(badge, style.label)
      badge.dataset.phase = style.phase
      badge.dataset.level = style.multi
    }
    if (style.multi) badge.style.setProperty('--life', ((style.expires - sim) / comboSeconds).toFixed(3))
  }
  writeText($('timer'), clock(sim))
  const position = $('place')
  const keyRank = place + c.lap * 10
  if (position._key !== keyRank) {
    position._key = keyRank
    position.innerHTML = c.lineChallenge
      ? 'VS<span>LINE</span>'
      : (c.trial && !c.competitive ? 'TT' : place + ' <small>/ ' + cars.length + '</small>') +
        (c.partyId === 7
          ? '<span>SPRINT</span>'
          : '<span>LAP ' + Math.min(c.lap + 1, c.raceLaps || 3) + ' / ' + (c.raceLaps || 3) + '</span>')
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
  const swappable = canSwap(c)
  const pocketState = held + swappable
  if (pocket.dataset.id !== pocketState) {
    pocket.dataset.id = pocketState
    pocket.disabled = !swappable
    pocket.innerHTML = held
      ? icon(held) + (swappable ? '<span>' + (touch ? 'Swap' : 'X · Swap') + '</span>' : '')
      : ''
    pocket.style.setProperty('--reserve', items[held]?.[1] || 'white')
    pocket.setAttribute(
      'aria-label',
      held ? (swappable ? 'Swap to ' : 'Next · ') + (items[held]?.[0] || 'Shuffling') : 'Empty',
    )
  }
  pocket.hidden = large || !held
  const mix = fusion(c)
  const fuse = $('fuse')
  fuse.hidden = large || !mix
  if (!fuse.hidden)
    writeText(fuse, (gamepad ? 'RB · Fuse' : touch ? 'Fuse' : 'F · Fuse') + ' · ' + recipes[mix - 1][2])
  const rolling = !!c.roll && !c.item && !c.guardItem
  const active = c.guardItem || c.item
  const key = rolling ? reel[Math.floor((duration - c.roll) * 12) % reel.length] : active || 'mystery'
  const next = key + rolling + !!c.guardItem
  const alert = $('crown-alert')
  alert.hidden = !c.mark || large
  if (!alert.hidden) {
    const protectedNow = Math.max(c.shield, c.giant, c.guard, c.immune) >= c.mark
    const block = !protectedNow && canBlock(c.item) && !c.stun && !c.heldUse && c.mark <= blockWindow
    const swap =
      !protectedNow && !canBlock(c.item) && swappable && canBlock(c.reserve) && c.mark > blockWindow
    writeText(
      $('crown-name'),
      protectedNow
        ? 'Protected'
        : block
          ? touch
            ? 'Block now!'
            : 'E · Block!'
          : swap
            ? touch
              ? 'Swap to block'
              : 'X · Swap to block'
            : c.mark > 0.36 || canBlock(c.item)
              ? 'Crownshot'
              : touch
                ? 'Tap Drift!'
                : 'Tap Space!',
    )
    alert.lastChild.style.transform = 'scaleX(' + (c.mark / 1.6).toFixed(3) + ')'
    alert.classList.toggle('urgent', !protectedNow && !block && c.mark <= 0.36)
    alert.classList.toggle('block', block)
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
    const [name, color, help] = items[key] || ['Item', '#e6f2fc', 'Collect a gold tail']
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
  const objective = $('challenge')
  const fresh = pace && sim < pace.until
  // An early hazard can be only 110 m from the lap line. Don't leave a
  // fast kart without a lane cue while the previous split is on screen.
  const route = guide && (!fresh || guide.distance <= Math.max(42, c.v * 1.85))
  const showPace = !route && pace && sim > 2.7 && (fresh || pace.delta != null)
  const gap = showPace ? (fresh ? pace.splitDelta : pace.delta) : null
  const advantage = gap == null || Math.abs(gap) < 0.005 ? 'even' : gap < 0 ? 'ahead' : 'behind'
  const state = showPace ? advantage : ''
  if (objective.dataset.pace !== state) objective.dataset.pace = state
  objective.classList.toggle('complete', !route && !showPace && current === job.target)
  const direction = route ? (guide.x < 0 ? 'left' : 'right') : ''
  if (objective.dataset.turn !== direction) objective.dataset.turn = direction
  objective.classList.toggle('hazard', !!(route && guide.danger))
  const newRival = duel?.opponent && sim - duel.announced < 3
  objective.classList.toggle('new-rival', !!newRival)
  writeText(
    objective,
    route
      ? guide.name + ' · ' + (guide.distance < 5 ? 'Now' : guide.distance + ' m')
      : showPace
        ? fresh
          ? 'S' +
            pace.split +
            ' · ' +
            pace.seconds.toFixed(2) +
            's' +
            (gap == null ? '' : '  /  ' + signedGap(gap))
          : safeName(pace.label) + '  ·  ' + signedGap(gap) + 's'
        : duel?.human
          ? duel.label()
          : newRival
            ? 'Rival · Beat ' + crew[duel.opponent.character].name + '  +25 XP'
            : (current === job.target ? '✓ ' : '') +
              job.title +
              '  ·  ' +
              (current === job.target ? '+50 XP' : current + '/' + job.target),
  )
  const trackMap = $('map')
  if (trackMap._t == null || Math.abs(sim - trackMap._t) >= 0.05) {
    mini(trackMap, cars, duel?.opponent, guide, pace?.ghostD)
    trackMap._t = sim
  }
}

export function pursuit(pressure, duel) {
  const flag = $('pursuit')
  if (!flag) return
  const { car, gap, offset } = pressure
  flag.hidden = !car
  if (!car) return
  if (flag._car !== car || flag._giant !== !!car.giant || flag._rival !== (car === duel?.opponent)) {
    flag._car = car
    flag._giant = !!car.giant
    flag._rival = car === duel?.opponent
    flag.style.color = car.giant ? '#ff4031' : flag._rival ? '#ffd245' : palette[car.color]
    flag.setAttribute('aria-label', (car.name || crew[car.character].name) + ' behind')
  }
  const dx = Math.round(Math.min(1, Math.max(-1, offset / 1.25)) * 32)
  const scale = Math.min(1.1, Math.max(0.65, 1.35 - gap * 0.12))
  flag.style.transform = 'translateX(calc(-50% + ' + dx + 'px)) scale(' + scale.toFixed(2) + ')'
}

// Place the marker after the camera moves, so it stays attached through
// boost, side hops and rear view. The map covers drivers beyond this range.
export function rivalMarker(duel, view, player) {
  const marker = $('rival-marker')
  if (!marker) return
  const racer = duel.opponent
  const gap = racer ? Math.abs(racer.d - player.d) : Infinity
  const point = gap < 40 && !racer.done && !player.mark && view.projectRacer(racer)
  marker.hidden = !point
  if (!point) return
  const name = duel.human ? safeName(racer.name) : crew[racer.character].name
  writeText(marker, name)
  marker.style.transform = 'translate3d(' + point.x + 'px,' + point.y + 'px,0) translate(-50%,-100%)'
}

function tabs(group, choices, selected) {
  return (
    '<div class="tabs">' +
    (Array.isArray(choices) ? choices : Object.entries(choices))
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
export function coursePhoto(id) {
  if (id === 9) return `--tone:${courses[id].accent};--photo:url(/redrock.jpg) center / cover`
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
      const best = p.records[id][trial ? 3 : difficulty(s.level).column]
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
          tabs(
            'set-level',
            [s.level === 0 ? 0 : 1, 3, s.level === 4 ? 4 : 2].map((id) => [String(id), difficulty(id).name]),
            String(s.level),
          ) +
          '</div>' +
          '<div class="pace-note">' + ['Gentle pace', 'Relaxed pace', 'Fast, precise rivals', 'Close racing', 'Maximum pace'][s.level] +
          ' · <button data-action="paces">All difficulties</button></div>') +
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
      '<nav class="solo-extra"><button data-action="story">' +
      icon('play') +
      ' Story mode</button><button data-action="party">' +
      icon('flag') +
      ' Party races</button></nav>' +
      '<div class="solo-links"><button class="textbtn" data-action="school">Driving school</button><button class="textbtn" data-action="home">Back to menu</button></div>',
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
      '<h3>Driver challenges</h3>' +
      crew
        .slice(8)
        .filter(k => listedDriver(p,k))
        .map((k) =>
          mystery(p, k.id)
            ? row('<i class="unknown-mark">?</i> ???', clue(k.id))
            : row(face(k.id) + k.name, unlocked(p,k) ? 'Unlocked' : k.secret),
        )
        .join('')
    if (!p.testDrive)
      body = '<div class="rally-goals"><div id="weekly-rally"></div><div>' + body + '</div></div>'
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
            recordTabs
              .map(
                ({ name, column: i }) =>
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
          ' / ' + visibleLineup(p).length + ' drivers',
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
    `<section class="menu workshop${tab === 'outfit' ? ' fitting' : ''}">` +
    btn('home', 'Done', 'left', true) +
    (p.testDrive
      ? ''
      : '<button class="wrap-link" data-action="wraps"><i class="wrap-chip"></i>Wraps</button>') +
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
    (tab === 'outfit'
      ? `<div class="suit-turn" role="group" aria-label="Rotate driver">
         <button aria-label="Turn left" data-action="turn-left">${icon('left')}</button>
         <span>Drag to rotate</span>
         <button aria-label="Turn right" data-action="turn-right">${icon('right')}</button>
         </div>`
      : '<div class="paints">' +
        palette
          .map(
            (c, i) =>
              '<button class="swatch ' +
              (s.color === i && !s.wrap ? 'selected' : '') +
              '" aria-label="Paint ' +
              (i + 1) +
              '" style="--paint:' +
              c +
              '" data-action="color-' +
              i +
              '"></button>',
          )
          .join('') +
        '</div>') +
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
function duelResult(m, final) {
  const { id, wins, races, won, late, roundPasses, roundHits, roundTaken } = m
  const title = late ? 'Last-second pass' : won ? 'Rival beaten' : 'Rival ahead'
  const note = final
    ? wins > races - wins
      ? 'Duel won'
      : wins === races - wins
        ? 'Draw'
        : 'Duel lost'
    : roundPasses
      ? roundPasses + (roundPasses === 1 ? ' pass' : ' passes')
      : 'Cup duel'
  return `<div class="versus duel-score" style="--driver:${palette[id]}">${face(id)}
    <div><small>${title}${won ? ' · +25 XP' : ''}</small><strong>You ${wins}–${races - wins} ${crew[id].name}</strong></div>
    <div><small>${note}</small><span>Hits ${roundHits}–${roundTaken}</span></div></div>`
}
function signedGap(delta) {
  if (Math.abs(delta) < 0.005) return '0.00'
  return (delta < 0 ? '−' : '+') + Math.abs(delta).toFixed(2)
}

function sectorSheet(times, report) {
  const { seconds, reference, label, delta } = report
  const best = [0, 1, 2].map((i) => Math.min(seconds[i], seconds[i + 3], seconds[i + 6]))
  const vs = reference ? 'vs ' + safeName(label) + ' · ' + signedGap(delta) + 's' : 'Best in gold'
  const laps = times
    .map((time, lap) => {
      const cells = [0, 1, 2]
        .map((col) => {
          const i = lap * 3 + col
          const diff = reference ? seconds[i] - reference[i] : null
          const gap =
            diff == null
              ? ''
              : '<small class="' +
                (Math.abs(diff) < 0.005 ? '' : diff < 0 ? 'ahead' : 'behind') +
                '">' +
                signedGap(diff) +
                '</small>'
          return (
            '<td class="' +
            (seconds[i] === best[col] ? 'fastest' : '') +
            '">' +
            seconds[i].toFixed(2) +
            gap +
            '</td>'
          )
        })
        .join('')
      return (
        '<tr><th scope="row">' +
        (lap + 1) +
        '</th>' +
        cells +
        '<td class="' +
        (time === Math.min(...times) ? 'fastest' : '') +
        '">' +
        clock(time) +
        '</td></tr>'
      )
    })
    .join('')
  return (
    '<div class="sector-sheet"><div><strong>Sector times</strong><span>' +
    vs +
    '</span></div>' +
    '<table aria-label="Sector times in seconds"><thead><tr><th>Lap</th><th>S1</th><th>S2</th><th>S3</th><th>Time</th></tr></thead><tbody>' +
    laps +
    '</tbody></table></div>'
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
    ${reward.sectors ? sectorSheet(c.times, reward.sectors) : '<div class="split">' + c.times.map((t, i) => '<span>L' + (i + 1) + ' &nbsp;' + clock(t) + '</span>').join('') + '</div>'}
    ${reward.match ? duelResult(reward.match, series.round === 4) : ''}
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

export const filmAngles = ['Flyby', 'Chase', 'Aerial', 'Trackside']
export function reelChoices(highlights) {
  if (!highlights.length) return ''
  return `<nav class="moments" aria-label="Race highlights">${highlights
    .map(
      (h, i) =>
        `<button class="film-link" data-action="film-${i ? h.category : 'play'}">${icon('play')}
      <span><small>${i ? clock(h.stamp) : 'Replay'}</small>${h.title}</span></button>`,
    )
    .join('')}</nav>`
}
export function screening(clip, list) {
  const index = list.findIndex((h) => h.category === clip.category)
  return `<section class="film">
    <div class="film-title"><small>REPLAY &nbsp; ${index + 1}/${list.length} &nbsp; · &nbsp; ${clock(clip.stamp)}</small>
      <b>${clip.title}</b></div>
    <div class="film-actions">
      <button data-action="film-link" aria-label="Share replay challenge" title="Share this racing line">${icon('share')}</button>
      <button data-action="film-studio" aria-label="Open replay studio" title="Frame a photo or save the clip">${icon('camera')}</button>
      <button data-action="film-stop">Skip ›</button>
    </div>
    <div class="film-deck">
      <input aria-label="Scrub replay" id="film-scrub" type="range" min="0" max="1000" value="0">
      <div>
        <button id="film-pause" data-action="film-pause" aria-label="Pause replay">${icon('pause')}</button>
        <button id="film-camera" data-action="film-camera" aria-label="Switch camera">Flyby</button>
        <time id="film-clock"></time>
        ${
          list.length > 1
            ? '<button data-action="film-prev" aria-label="Previous highlight">' +
              icon('left') +
              '</button><button data-action="film-next" aria-label="Next highlight">' +
              icon('right') +
              '</button>'
            : ''
        }
      </div>
    </div>
  </section>`
}
export function playbackControls(clip) {
  const slider = $('film-scrub')
  if (!slider) return
  slider.value = Math.round(clip.progress * 1000)
  slider.style.setProperty('--played', (clip.progress * 100).toFixed(1) + '%')
  const control = $('film-pause')
  if (control._paused !== clip.paused) {
    control._paused = clip.paused
    control.setAttribute('aria-label', clip.paused ? 'Play replay' : 'Pause replay')
    control.innerHTML = icon(clip.paused ? 'play' : 'pause')
  }
  writeText($('film-camera'), filmAngles[clip.angle])
  writeText($('film-clock'), clock(clip.time))
}
