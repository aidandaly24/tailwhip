import {
  flags,
  signals,
  medals,
  prizes,
  earned,
  dailyTrack,
  tiers,
  thresholds,
  seasonLabel,
  opening,
  openingEnd,
  firstGrid,
  seasonEnd,
  isOpening,
  quickOffer,
} from './league.js'
import { icon, face, safeName, coursePhoto } from './ui.js'
import { courses } from './courses.js'
import { crew } from './career.js'
import { clock } from './sim.js'
import { roomOrder } from './scores.js'

const titles = { casual: 'Quick Play', daily: 'Daily Cup', ranked: 'Ranked' }
const action = (key, text, style = '') =>
  `<button class="pit-button ${style}" data-action="${key}">${text}</button>`
const line = (label, value = '') => `<div class="pit-line"><span>${label}</span><b>${value}</b></div>`
const panel = (
  title,
  inside,
  eyebrow = 'Tailwhip · Online',
  back = 'pit',
) => `<section class="arena-screen"><article><header>
  <div><small>${eyebrow}</small><h2>${title}</h2></div>${action(back, icon('left') + ' Back')}</header>${inside}</article></section>`
const track = (id) => courses[id].name
const photo = (id) => `<i class="pit-photo" style="${coursePhoto(id)}"></i>`
const driver = (p) => `${flags[p.flag] || ''} ${safeName(p.name)}`
const signed = (n) => (n > 0 ? '+' + n : String(n))
const seconds = (until, now) => Math.max(0, Math.ceil((until - now) / 1000)) + 's'
const loading = '<p role="status">Checking the grid…</p>'
const score = (p) => (p.races < 5 ? p.races + ' / 5 placements' : p.rating + ' RP')
function stats(p) {
  return `<div class="pit-stat"><strong>${p.rank}</strong><b>${score(p)}</b></div>`
}
export function feed(data, online) {
  if (!Array.isArray(data?.rooms)) return ''
  const casual = data.casualWaiting ??
    data.rooms.filter((r) => !r.epoch && r.count < 8).reduce((total, r) => total + r.count, 0)
  const status = []
  if (Number.isSafeInteger(online) && online > 0) status.push(online.toLocaleString('en-US') + ' online')
  if (casual) status.push(casual + ' waiting in Quick Play')
  if (data.waiting) status.push(data.waiting + ' waiting in Ranked')
  if (!casual && !data.waiting) {
    if (data.online) status.push(data.online + ' in public multiplayer')
    else status.push('Start a Quick Play lobby')
  }
  return '<i aria-hidden="true"></i>' + status.join(' · ')
}
const swatch = '<i class="founder-paint" aria-hidden="true"></i>'
function launch(now, p) {
  if (now < opening - 7 * 86400000 || now >= seasonEnd) return ''
  const hint =
    now < opening
      ? 'Jan 1–7 · Earn the Founder’s wrap'
      : now >= openingEnd
        ? 'Opening week standings'
        : p?.founder
          ? 'Founder’s wrap unlocked'
          : 'Finish Ranked or the Daily Cup by Jan 8 UTC'
  return `<button class="pit-row opening-week" data-action="pit-opening">${swatch}<span>Season 1 <small>${hint}</small></span>${icon('right')}</button>`
}
function openWeek(now, p, top, error) {
  const active = isOpening(now),
    finished = now >= openingEnd
  const schedule =
    now < firstGrid ? 'Jan 1 · 20:00–21:00 UTC' : now < firstGrid + 3600000 ? 'Live now · Join Ranked' : ''
  return panel(
    'Opening week',
    `<div class="pit-row opening-week">${swatch}<span>Founder’s wrap<small>${p?.founder ? 'Unlocked · Yours to keep' : finished ? 'Event closed' : 'Jan 1–7 · Yours to keep'}</small></span>${p?.founder ? action('pit-profile', 'Equip') : ''}</div>` +
      (finished
        ? ''
        : '<p>Finish a Ranked race or a solo Daily Cup during opening week to keep this gold wrap for online races. Sign in first. Races count from the green light.</p>') +
      (schedule ? line('Ranked kickoff', schedule) : '') +
      (!finished
        ? `<div class="pit-actions">${action('pit-ranked', 'Ranked', 'fire-up')}${action('pit-day', active ? 'Today’s Cup' : 'Daily Cup')}</div>`
        : '') +
      '<h3>Opening week top 100</h3><p>One point for finishing the Daily Cup and one for winning a Ranked race each day. Two per day, 14 total. Ties go to the first to reach the score.</p>' +
      (p && active ? line('Your score', (p.openingScore || 0) + ' / 14') : '') +
      (error ||
        (!top
          ? loading
          : top
              .map(
                (k, i) =>
                  `<div class="pit-row"><b>${i + 1}</b>${face(k.character)}<span>${driver(k)}</span><b>${k.score} / 14</b></div>`,
              )
              .join('') ||
            (now < opening
              ? '<p>Scoring starts Jan 1 at 00:00 UTC.</p>'
              : finished
                ? '<p>No scores recorded.</p>'
                : '<p>Finish today’s Cup to get on the board.</p>'))),
    'Season 1 · Jan 1–7 UTC',
  )
}
export function hub(s, state, account, online) {
  const { page, data, profile: p, top, error } = state
  const now = data?.now || Date.now(),
    today = dailyTrack(now)
  const need = account ? '' : 'Sign in · '
  const alert = error
    ? '<p role="status">Couldn’t reach the grid. ' + action('pit-' + page, 'Retry') + '</p>'
    : ''
  if (page === 'opening') return openWeek(now, p, top, alert)
  if (page === 'rooms')
    return panel(
      'Public lobbies',
      alert +
        `<div class="pit-actions">${action('queue-create', 'Create public lobby', 'fire-up')}${action('pit-rooms', 'Refresh')}</div>
    <p>Up to eight racers. Watch a live race to join the next grid.</p>` +
        (!data
          ? loading
          : data.rooms
              .map(
                (r) =>
                  `<button class="pit-row" data-action="queue-${r.epoch ? 'watch' : 'join'}-${r.id}" ${!r.epoch && r.count === 8 ? 'disabled' : ''}>${photo(r.course)}<span>${track(r.course)}<small>Grid ${r.id.slice(-4)} · ${r.count} / 8 drivers</small></span><b>${r.epoch ? 'Watch' : r.count >= 8 ? 'Full' : 'Join ›'}</b></button>`,
              )
              .join('') ||
            '<p>No open rooms yet. Start one and we’ll fill spare seats with CPU drivers.</p>'),
    )
  if (page === 'season' || page === 'day') {
    const day = page === 'day'
    return panel(
      day ? (isOpening(now) ? 'Opening Cup' : 'Daily Cup') : 'World top 100',
      `<div class="pit-actions">${action('pit-season', 'Season', day ? '' : 'bright')}${action('pit-day', 'Today', day ? 'bright' : '')}</div>` +
        launch(now, p) +
        (day
          ? `<div class="pit-row">${photo(today)}<span>${track(today)}<small>Fastest three laps · Resets at 00:00 UTC</small></span></div><p>Solo run · No items or launch boosts. Finish today to wear Daybreak foil until midnight UTC.</p>${action(account ? 'queue-daily' : 'sync', need + 'Enter cup', 'fire-up')}`
          : '<p>Five ranked races to qualify. ' + seasonLabel(now) + '.</p>') +
        alert +
        (!top
          ? loading
          : top
              .map(
                (k, i) =>
                  `<div class="pit-row"><b>${i + 1}</b>${face(k.character)}<span>${driver(k)}<small>${k.rank}</small></span><b>${day ? (k.best / 1000).toFixed(3) + ' s' : k.rating + ' RP'}</b></div>`,
              )
              .join('') || '<p>Be the first to qualify.</p>'),
      day ? 'Daily tournament · UTC' : seasonLabel(now),
    )
  }
  if (page === 'ranked')
    return panel(
      'Ranked',
      `<div class="rank-intro${p ? ' pit-stat' : ''}" style="${coursePhoto(1)}"><small>Solo queue · 2–8 drivers</small><b>${p ? p.rank : 'Race for a rank'}</b>
      <span>${p ? score(p) : 'Five finishes set your starting rank'}</span></div>
    <p>Everyone drives their own line. Karts pass through each other. Items, drafting and launch boosts are off.</p>
    ${data?.typical ? '<p>Recent grids found a rival in about ' + data.typical + 's.</p>' : ''}
    ${action(account ? 'queue-ranked' : 'sync', account ? 'Find ranked race' : 'Sign in to race', 'fire-up')}
    <h3>Season ranks</h3><div class="rank-steps">${tiers.map((k, i) => line(k, thresholds[i] + '+ RP')).join('')}</div>
    <p>Beat stronger rivals for more points. Leaving early starts a one-minute cooldown. Disconnects over 20 seconds count as a DNF.</p>` +
        alert,
      seasonLabel(now),
    )
  if (page === 'profile') {
    const gear = s.league || {}
    return panel(
      'Driver profile',
      `<div class="pit-id">${face(s.character, s.looks[s.character])}<label>Flag<select id="pit-flag" aria-label="Flag">${flags.map((f, i) => `<option value="${i}" ${(gear.flag || 0) === i ? 'selected' : ''}>${f}</option>`).join('')}</select></label><label>Public racing name<input id="pit-name" maxlength="14" placeholder="${crew[s.character].name}" value="${safeName(s.league?.name)}"></label></div>
    <p>Shown in public races and standings. Use a nickname. ${action('pit-save', 'Save')}</p>` +
        alert +
        (!account
          ? '<p>Sign in to keep a competitive profile.</p>' + action('sync', 'Sign in', 'fire-up')
          : !p
            ? loading
            : stats(p) +
              line('Ranked wins / podiums', p.wins + ' / ' + p.podiums) +
              line('Average place · ' + p.races + ' races', p.races ? (p.places / p.races).toFixed(1) : '—') +
              line('Best today', p.best ? (p.best / 1000).toFixed(3) + ' s' : '—') +
              '<h3>Online gear</h3><p>Equip for public races. Daybreak lasts today. Season gear lasts until reset. Founders keep their gold wrap.</p>' +
              earned(p)
                .map(
                  (won, i) =>
                    `<div class="pit-row">${i === 3 ? swatch : ''}<span>${prizes[i]}<small>${['Place this season', 'Win a ranked race', 'Finish the Daily Cup', 'Opening week · Jan 1–7 UTC'][i]}</small></span>${won ? action('gear-' + i, (i ? gear.paint === i : gear.dress) ? 'Remove' : 'Wear') + action('crest-' + i, (gear.badge === i ? '✓ ' : '') + medals[i]) : icon('lock')}</div>`,
                )
                .join('') +
              '<h3>Rivals · head to head</h3>' +
              (p.rivals.map((o) => line(safeName(o.name), o.wins + ' W · ' + o.losses + ' L')).join('') ||
                '<p>Meet a rival in ranked.</p>') +
              '<h3>Race history</h3>' +
              (p.history
                .map((h) =>
                  line(
                    titles[h.kind] + ' · ' + track(h.course),
                    h.place
                      ? h.kind === 'ranked'
                        ? '#' + h.place + ' · ' + signed(h.change) + ' RP'
                        : clock(h.time)
                      : 'DNF',
                  ),
                )
                .join('') || '<p>Your competitive results will appear here.</p>')),
    )
  }
  const tile = (key, title, copy, id, mark) =>
    `<button class="pit-tile" data-action="${key}" style="${coursePhoto(id)}">${icon(mark)}<strong>${title}</strong><span>${copy}</span></button>`
  const link = (key, title, mark) => action(key, icon(mark) + title)
  return panel(
    'Multiplayer',
    `<div class="pit-live" role="status">${feed(data, online) || (error ? 'Live count unavailable' : 'Checking the grid…')}</div>
    <div class="pit-tiles">${tile('queue-casual', 'Quick Play', 'CPU joins after 15s', 2, 'play')}${tile('pit-ranked', 'Ranked', p ? (p.races < 5 ? score(p) : p.rank + ' · ' + score(p)) : 'Solo queue · Humans only', 1, 'trophy')}</div>
    <div class="pit-nav">${link('pit-rooms', 'Public lobbies', 'flag')}${link('friends', 'Race friends', 'group')}${link('pit-day', 'Daily Cup', 'trophy')}${link('pit-season', 'Leaderboards', 'arrow')}</div>
    ${launch(now, p)}<button class="pit-row" data-action="pit-profile">${face(s.character, s.looks[s.character])}<span>${flags[s.league?.flag || 0]} ${safeName(s.league?.name) || crew[s.character].name}<small>Profile · Stats · Online gear</small></span>${icon('right')}</button>${alert}`,
    'Tailwhip · Online',
    'home',
  )
}
const chat = (room) =>
  room.watching || room.kind === 'daily' || (room.closed && room.competitive)
    ? ''
    : `<div class="pit-chat">${signals.map((s, i) => action('say-' + i, s)).join('')}</div>`
function latest(r) {
  const p = r.members
    .filter((m) => m.signal && r.now() - m.signal.at < 3500 && !r.muted.has(m.seat))
    .sort((a, b) => b.signal.at - a.signal.at)[0]
  return p ? safeName(p.name) + ' · ' + signals[p.signal.n] : ''
}
export function timer(r) {
  if (r.retrying) return 'Reconnecting…'
  if (r.closed) return 'Next vote in ' + seconds(r.closed + 12000, r.now())
  if (!r.startAt) return 'Finding rivals · ' + Math.floor((r.now() - r.joined) / 1000) + 's'
  return 'Grid locks in ' + seconds(r.startAt, r.now())
}
function report(r) {
  const others = r.members.filter((p) => p.slot !== r.slot)
  if (!others.length) return ''
  const selected = others.find((p) => p.seat === r.reporting)
  return `<div class="pit-report">${r.notice || ''}${selected ? 'Report ' + safeName(selected.name) + ' ' + ['Name', 'Unfair play', 'Spam'].map((k, i) => action('reason-' + i, k)).join('') + action('flagme', 'Cancel') : others.map((p) => action('flagme-' + p.seat, 'Report ' + safeName(p.name))).join('')}</div>`
}
export function grid(r) {
  if (r.error)
    return panel('Grid unavailable', '<p id="problem"></p>' + action('sync', 'Account'), 'Multiplayer')
  if (r.slot === null) return panel('Joining…', '<p>Looking for an open grid.</p>', 'Multiplayer')
  const ranked = r.kind === 'ranked'
  return panel(
    titles[r.kind],
    `<div class="pit-stat"><strong>${r.members.length} / 8</strong><b id="pit-clock">${timer(r)}</b></div>
    <div class="pit-drivers">${r.members.map((p) => `<div class="pit-row">${face(p.character, p.kit[4])}<span>${driver(p)}${p.slot === r.slot ? ' · You' : ''}<small>${p.rank} ${medals[p.badge] || ''}</small></span></div>`).join('')}</div>
    <div class="pit-actions">${action('warm', 'Practice while waiting', 'bright')}${quickOffer(r) ? action('switchqueue', r.switching ? 'Switching…' : 'Switch to Quick Play', 'fire-up') : ''}</div>
    <h3>Vote · ${track(r.course)} leads</h3><div class="pit-vote">${courses.map((c) => action('vote-' + c.id, c.name + ' · ' + r.members.filter((p) => p.vote === c.id).length, r.vote === c.id ? 'bright' : '')).join('')}</div>
    <p>${ranked ? (quickOffer(r) ? 'Keep waiting or race now. Quick Play fills empty seats with CPUs after 15s.' : 'Starts with 2+ humans. Search widens every 5s.') : 'Empty seats fill with CPU drivers.'} ${latest(r)}</p>${chat(r)}${report(r)}`,
    'Online · ' + (ranked ? 'Solo queue' : 'Public lobby'),
  )
}
export function intro(r) {
  if (r.warming)
    return `<button class="pit-warm" data-action="unwarm">‹ Back to lobby · <span id="pit-clock">${timer(r)}</span></button>`
  return `<div class="pit-intro">${r.members.map((p) => `<span>${face(p.character, p.kit[4])}${driver(p)}<small>${p.rank}</small></span>`).join('')}</div>
    ${r.kind === 'daily' ? '' : `<div class="pit-talk">${action('chat', '💬')}<div hidden id="pit-talk">${chat(r)}</div></div><div id="pit-signal" role="status"></div>`}`
}
export function result(r, extra) {
  const a = r.result
  const rows = [...r.cars]
    .sort(roomOrder)
    .map(
      (c, i) =>
        `<li class="${!c.i ? 'own' : ''}"><b>${i + 1}</b>${face(c.character, c.look)}<div><strong>${c.bot ? crew[c.character].name : safeName(c.name)}</strong>${c.bot ? '<em>CPU</em>' : c.i ? '' : '<em>You</em>'}</div><time>${c.done ? clock(c.done) : c.offline ? 'DNF' : 'Racing'}</time><span></span></li>`,
    )
    .join('')
  const delta = a
    ? a.kind === 'daily'
      ? a.best
        ? 'Best · ' + (a.best / 1000).toFixed(3) + ' s'
        : 'No time'
      : (a.before !== a.rank ? a.before + ' → ' : '') +
        a.rank +
        ' · ' +
        (a.races < 5 ? a.races + '/5 · ' : '') +
        a.rating +
        ' RP (' +
        signed(a.change) +
        ')'
    : ''
  return `<section class="finish friend-finish"><article><header><span class="eyebrow">${track(r.course)}</span><b>${titles[r.kind]}</b></header>
    <h2>${r.closed ? 'Race results' : 'Live results'}</h2>
    ${a ? `<div class="pit-award">${delta}${a.unlock.map((n) => '<br>Unlocked · ' + prizes[n]).join('')}</div>` : r.closed ? '<p id="pit-clock">' + timer(r) + '</p>' : '<p>Waiting for the remaining drivers…</p>'}
    <ol class="scores">${rows}</ol>${chat(r)}<p>${latest(r)}</p>${report(r)}${extra}</article>
    <footer>${r.competitive && r.closed ? action('queue-' + r.kind, r.kind === 'ranked' ? 'Find next race' : 'Run again', 'fire-up') : ''}${action('pit', 'Multiplayer')}${action('home', 'Main menu')}</footer></section>`
}
