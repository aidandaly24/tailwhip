import { event, starts, weekAt, ownsWrap, wrapName, designs } from './weekly.js'

const inks = (d) => `--ink-a:${d.colors[0]};--ink-b:${d.colors[1]}`
const chip = (id) => id
  ? `<i aria-hidden="true" class="wrap-chip${id > 4 ? ' foil' : ''}" style="${inks(designs[(id - 1) % 4])}"></i>`
  : ''
const left = (ms) => {
  const minutes = Math.max(1, Math.ceil(ms / 60000))
  const h = Math.floor(minutes / 60)
  return h >= 24 ? Math.floor(h / 24) + 'd ' + h % 24 + 'h' : (h ? h + 'h ' : '') + minutes % 60 + 'm'
}
function meter(label, value, goal) {
  const pct = Math.min(100, (100 * (value || 0)) / goal)
  return `<div class="rally-meter"><span>${label}</span><b>${value ?? '—'} / ${goal}</b>
    <i><i style="width:${pct}%"></i></i></div>`
}
export function board(rally, status = {}, now = Date.now()) {
  const e = event(weekAt(now))
  const points = rally?.play?.week === e.week ? rally.play.points : 0
  const fresh = status.week === e.week
  const total = fresh ? status.total : undefined
  const pending = fresh && status.pending
  const offline = fresh && status.offline
  const base = ownsWrap(rally, e.base)
  const foil = ownsWrap(rally, e.foil)
  const prizes = fresh ? status.awards?.map(wrapName).join(' + ') : ''
  const info = offline
    ? foil
      ? 'Offline · Both wraps collected'
      : points ? 'Offline · Sync before Monday for foil.' : 'Offline · You can still earn the base wrap.'
    : pending ? 'Checking shared progress…'
    : prizes ? 'Unlocked ' + prizes
    : foil ? 'Both wraps collected'
    : base ? 'Wrap earned. When the community finishes, you get foil too.'
    : 'Complete both goals to get the foil version.'
  return `<article class="rally-board" style="${inks(e)}">
      <div class="rally-head" title="Ends Monday 00:00 UTC"><b>Weekly rally</b><span>${left(starts(e.week + 1) - now)} left</span></div>
      <button data-action="wraps-${e.base}" class="rally-hero">${chip(e.base)}
        <span>${e.name}<small>Preview on kart ›</small></span></button>
      <div class="rally-copy">${e.objective} to earn the wrap. Solo and friend races count.</div>
      ${meter('Your wrap', Math.min(points, e.goal), e.goal)}
      ${meter('Community foil', total, e.target)}
      <div class="rally-status"><span role="status">${info}</span><button data-action="rally"${pending ? ' disabled' : ''}>${offline ? 'Retry' : 'Refresh'}</button></div>
      ${points ? `<small>Your contribution · ${points} / ${e.cap} max</small>` : ''}
    </article>`
}
export function payout(result, rally, status) {
  const e = event(result.week)
  const { points, gained, prizes } = result
  const total = status?.week === result.week ? status.total : undefined
  const detail = points >= e.goal
    ? `You · ${points} / ${e.cap} max`
    : `${points} / ${e.goal} for ${e.name}`
  const unit = gained === 1 ? e.unit.slice(0, -1) : e.unit
  const note = status?.offline ? 'Sync in Progress' : total == null ? 'Checking…' : `${total} / ${e.target} shared`
  return `<div class="rally-pay">${chip(e.base)}<span>
    <b>Weekly rally · ${gained ? '+' + gained + ' ' + unit : points === e.cap ? 'Max' : e.unit}</b>
    <small>${detail} · ${note}</small></span></div>` +
    prizes.map((id) => {
      const worn = rally?.wear === id
      return `<button class="wrap-prize" aria-pressed="${worn}" data-action="wrapwear-${id}">
        ${chip(id)} <span>${wrapName(id)} unlocked</span><b>${worn ? 'Equipped' : 'Equip'}</b></button>`
    }).join('')
}
export function collection(rally, selected, icon) {
  const week = weekAt()
  const e = event(week)
  const wear = rally?.wear || 0
  const owned = ownsWrap(rally, selected)
  const active = wear === selected
  const id = (selected - 1) % 4
  const wait = (id - week % 4 + 4) % 4
  const available = new Date(starts(week + wait)).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', timeZone: 'UTC',
  })
  const note = owned
    ? selected ? 'Yours to keep • All drivers' : 'Use your Garage color'
    : wait ? `Back on ${available} · Weekly rally` : selected === e.base
      ? `${e.objective} this week`
      : `${e.objective} + the shared goal`
  const options = designs.flatMap((_, i) => [i + 1, i + 5]).map((n) => {
    const unlocked = ownsWrap(rally, n)
    return `<button data-action="wraptry-${n}" aria-pressed="${selected === n}" aria-label="${wrapName(n)}, ${wear === n ? 'equipped' : unlocked ? 'owned' : 'locked'}">
        ${chip(n)}<span>${n > 4 ? 'Foil' : wrapName(n)}</span>
        ${wear === n ? '<b>✓</b>' : unlocked ? '' : icon('lock')}</button>`
  }).join('')
  return `<article class="build wrap-bay">
    <div class="wrap-bar"><span class="eyebrow">${active ? 'Equipped' : owned ? 'Preview' : 'Locked preview'}</span>
      <button data-action="wraptry-0" aria-pressed="${selected === 0}">Base paint</button></div>
    <h2>${wrapName(selected)}</h2><div class="wrap-note">${note}</div>
    <div class="wrap-list">${options}</div>
    ${owned && !active
      ? `<button class="wrap-equip" data-action="wrapwear-${selected}">Equip ${wrapName(selected)}</button>`
      : '<button class="wrap-equip" data-action="stats">Weekly rally ›</button>'}
    </article>`
}
