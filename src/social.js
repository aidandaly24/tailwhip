import { teamQuery } from './travel.js'
import { courses } from './courses.js'
import { clock } from './sim.js'
import { btn, panel, safeName, icon } from './ui.js'
export const linkId = (s) => (typeof s === 'string' && /^[a-f0-9]{32}$/.test(s) ? s : null)
export async function postRace(payload) {
  const res = await fetch('/api/paddock', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-race-sync': '1' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(12000),
  })
  if (!res.ok)
    throw Error(
      res.status === 404
        ? 'This link has expired.'
        : res.status === 429
          ? 'Try again in a minute.'
          : 'Connection lost. Please retry.',
    )
  return res.json()
}
export function memberId() {
  const key = 'tw.club.member'
  let value
  try {
    value = linkId(localStorage.getItem(key))
  } catch {}
  if (!value) {
    value = crypto.randomUUID().replaceAll('-', '')
    try {
      localStorage.setItem(key, value)
    } catch {}
  }
  return value
}
export const socialUrl = (kind, id) =>
  location.origin +
  '/' +
  (kind === 'team'
    ? '?' + teamQuery(id)
    : kind === 'ghost' && id.startsWith('v1.')
      ? '#chase=' + id
      : '?' + kind + '=' + id)
export const copyBox = (kind, id) =>
  '<div class="share"><input readonly aria-label="Share link" id="social-link" value="' +
  socialUrl(kind, id) +
  '"><button id="copy-social" data-action="share-copy">' +
  icon('copy') +
  'Copy link</button></div>'
export function clubsUI(list, selected, status) {
  if (status) return panel('Race clubs', '<p>' + status + '</p>' + btn('clubs', 'Back', 'left'))
  if (!selected) {
    const recent = list
      .map(
        (c) =>
          '<button class="club-row" data-action="club-' +
          c.id +
          '">' +
          icon('group') +
          '<b>' +
          String(c.name).replace(/[^a-zA-Z0-9 _.-]/g, '') +
          '</b>' +
          icon('right') +
          '</button>',
      )
      .join('')
    return panel(
      'Race clubs',
      recent +
        '<form id="club-form"><label class="eyebrow" for="club-title">New club</label><input class="text-field" required id="club-title" maxlength="26" placeholder="Sunday racers" autocomplete="off"><p>Anyone with the link can join, host and see racing names and times. Sign in to keep one entry across devices. Guests keep their entry in this browser.</p>' +
        btn('clubnew', 'Create club', 'group', true).replace('<button', '<button type="button"') +
        '</form>' +
        btn('home', 'Main menu', 'home'),
      'Race friends',
    )
  }
  const { id, rows, room, races } = selected
  const table = rows
    .map(
      (r, i) =>
        '<li class="' +
        (r.you ? 'mine' : '') +
        '"><b>' +
        (i + 1) +
        '</b><strong>' +
        safeName(r.name) +
        (r.you ? ' · You' : '') +
        '</strong><span>' +
        r.wins +
        ' W</span><b>' +
        r.points +
        ' pts</b></li>',
    )
    .join('')
  const bests = courses
    .map((k, i) => {
      const ranked = rows.filter((r) => r.bests[i]).sort((a, b) => a.bests[i] - b.bests[i])
      if (!ranked.length) return ''
      const you = ranked.find((r) => r.you),
        lead = ranked[0]
      return (
        '<div class="club-time"><b>' +
        k.name +
        '</b><b>' +
        clock(lead.bests[i]) +
        '</b><small>' +
        safeName(lead.name) +
        '</small><small>' +
        (you === lead
          ? 'Your record'
          : you
            ? 'You +' + (you.bests[i] - lead.bests[i]).toFixed(2) + 's'
            : '') +
        '</small></div>'
      )
    })
    .join('')
  return panel(
    selected.name,
    (selected.device
      ? copyBox('team', selected) +
        '<p>Standings use races saved here, grouped by racing name. Host a race and send its room link to play together.</p>'
      : copyBox('club', id) +
        '<p>Keep this link to return on any device. Share it with your group to join an open race.</p>') +
      (room ? btn('clubjoin', 'Join open room', 'play', true) : '') +
      btn('clubhost', room ? 'Host a new room' : 'Host a race', 'flag', !room) +
      '<div class="club-head"><h3>Club standings</h3><button data-action="club-' +
      id +
      '">Refresh</button></div>' +
      (table
        ? '<ol class="club-rows">' +
          table +
          '</ol><p>Last ' +
          races +
          ' race' +
          (races === 1 ? '' : 's') +
          ' · Human finishers only</p><h3>Track records</h3>' +
          bests
        : '<p>Race with a friend to start your standings. Return with the same link next time.</p>') +
      btn('clubs', 'All clubs', 'left') +
      btn('home', 'Main menu', 'home'),
    'Private race club',
  )
}
export function ghostUI(run, status) {
  return panel(
    'Ghost challenge',
    (status
      ? '<p>' + status + '</p>'
      : '<div class="ghost-target"><b>' +
        courses[run.track].name +
        '</b><strong>' +
        clock(run.time) +
        '</strong>' +
        safeName(run.name) +
        ' · 3 laps</div><p>Beat their time in a solo run. Your own best ghost stays saved separately.</p>' +
        btn('ghostgo', 'Chase ghost', 'flag', true)) + btn('home', 'Main menu', 'home'),
    'Time trial',
  )
}
export function linkResults(reward) {
  if (!reward?.shareable) return ''
  return (
    '<div class="ghost-share">' +
    (reward.shared
      ? copyBox('ghost', reward.shared) +
        '<small>' +
        (reward.shared.startsWith('v1.')
          ? 'Your racing line travels in this link.'
          : 'Challenge link · 60 days') +
        '</small>'
      : '<button class="pass" data-action="share-ghost">' +
        (reward.sharing ? 'Preparing ghost…' : 'Share ghost') +
        '</button><small>' +
        (reward.shareFailed || 'Send this run and racing name to a friend.') +
        '</small>') +
    '</div>'
  )
}
