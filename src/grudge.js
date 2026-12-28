// Private room history is local to this player. Only a public, server-scoped
// alias is saved. Neither the invite link nor a seat token is a rivalry ID.
const safe = (s) =>
  String(s || '')
    .replace(/[^A-Za-z0-9 _.-]/g, '')
    .slice(0, 14)
const id = (c) => (/^[a-f0-9]{24}$/.test(c.alias) ? c.alias : null)
const gap = (a, b) => Math.abs(Math.round(a * 1000) - Math.round(b * 1000))
const won = (a, b) =>
  Math.round(a.done * 1000) < Math.round(b.done * 1000) ||
  (Math.round(a.done * 1000) === Math.round(b.done * 1000) && a.slot < b.slot)
const clean = (v, hi = 1e6) => (Number.isSafeInteger(v) && v >= 0 && v <= hi ? v : 0)
export function restoreBook(queue) {
  if (!Array.isArray(queue)) return []
  return queue
    .filter((e) => e && id(e))
    .slice(0, 64)
    .map((e) => ({
      name: safe(e.name),
      alias: e.alias,
      character: clean(e.character, 11),
      wins: clean(e.wins),
      losses: clean(e.losses),
      gap: clean(e.gap, 7200e3),
      last: !!e.last,
      epoch: clean(e.epoch, Number.MAX_SAFE_INTEGER),
      track: clean(e.track, 11),
      steals: clean(e.steals),
      passes: clean(e.passes),
    }))
}
export function rivalSeries(book, cars, epoch, course) {
  const me = cars[0]
  const candidates = cars.filter((o) => o !== me && !o.bot && id(o) && o.alias !== me.alias)
  if (!candidates.length) return null
  const opponents = new Map(candidates.map((o) => [o, book.find((r) => r.alias === o.alias)]))
  const priority = (o) => {
    const r = opponents.get(o)
    return r ? 100 + Math.min(30, r.wins + r.losses) - Math.abs(r.wins - r.losses) + (r.gap < 250 ? 8 : 0) : 0
  }
  const op = candidates.sort((a, b) => priority(b) - priority(a) || a.slot - b.slot)[0]
  const previous = opponents.get(op)
  const rematch = previous && !previous.last
  me.rival = op.character
  me.rivalSlot = op.slot
  if (rematch) me.rematchPeer = op.character
  let passes = 0,
    behind = false,
    lastPass = -999,
    lastAhead = 0,
    observed = false
  let result = null
  return {
    human: true,
    opponent: op,
    previous,
    announced: -10,
    get result() {
      return result
    },
    observe(t) {
      if (op.offline || me.done || op.done || t < 1.5) return
      const delta = me.d - op.d
      if (delta < -0.98) {
        if (observed && !behind) lastAhead = t
        behind = true
        observed = true
      }
      if (delta > 0.98) {
        if (behind) {
          passes++
          lastPass = t
          me.rivalPass = t
          me.emote = 2
          me.emoteTime = 1.26
        }
        behind = false
        observed = true
      }
    },
    label() {
      if (op.offline) return safe(op.name) + ' · offline'
      const delta = me.d - op.d
      const lead = delta >= 0 ? 'Ahead' : 'Behind'
      const seconds = Math.abs(delta) / Math.max(14, (me.v + op.v) / 2)
      return safe(op.name) + ' · ' + lead + ' ~' + seconds.toFixed(1) + 's'
    },
    settle() {
      // The bonus is granted once, by the local reward transaction. If
      // the second kart is still on track we wait to commit the record.
      if (!me.done || !op.done || op.offline) return { pending: true, won: false, revenge: false }
      const first = won(me, op)
      return { won: first, revenge: !!(first && rematch) }
    },
    commit() {
      if (!me.done) return
      for (const [other, prior] of opponents) {
        if (!other.done || other.offline || book.some((e) => e.alias === other.alias && e.epoch >= epoch))
          continue
        const first = won(me, other),
          margin = gap(me.done, other.done)
        const late =
          other === op &&
          margin < 500 &&
          (first ? me.done - lastPass < 2.25 : lastAhead && other.done - lastAhead < 2.25)
        const record = {
          alias: other.alias,
          name: safe(other.name),
          character: other.character,
          track: course,
          wins: (prior?.wins || 0) + Number(first),
          losses: (prior?.losses || 0) + Number(!first),
          gap: margin,
          epoch,
          last: first,
          passes: (prior?.passes || 0) + (other === op ? passes : 0),
          steals: (prior?.steals || 0) + Number(!!late && first),
        }
        const index = book.findIndex((e) => e.alias === other.alias)
        if (index !== -1) book.splice(index, 1)
        book.unshift(record)
        if (other === op) {
          result = { ...record, late: !!late, revenge: !!(first && rematch) }
          me.celebrateRival = first
        }
      }
      book.length = Math.min(book.length, 64)
    },
  }
}
export function rivalryIntro(duel, face) {
  const o = duel.opponent,
    r = duel.previous
  return `<div class="versus intro-versus duel-human">${face(o.character)}<div><small>${r ? 'Settle the score' : 'First meeting'}</small><strong>You ${r?.wins || 0}–${r?.losses || 0} ${safe(o.name)}</strong></div>
  <span>${r ? 'Last gap ' + (r.gap / 1000).toFixed(3) + 's' + (r.last ? '' : ' · Revenge +35 XP') : 'Win the head-to-head'}</span></div>`
}
export function rivalryRecap(duel, face) {
  const r = duel?.result
  if (!r) return ''
  const headline =
    r.wins === r.losses
      ? 'All square!'
      : r.late
        ? 'Stolen on the line!'
        : r.revenge
          ? 'Payback!'
          : r.last
            ? 'You take this one'
            : 'Run it back?'
  return `<div class="rival-recap">${face(r.character)}<span><strong>${headline}</strong><small>You ${r.wins}–${r.losses} ${safe(r.name)} · ${(r.gap / 1000).toFixed(3)}s</small></span></div>`
}
export function rivalryPage(book, ui) {
  if (!book.length) return ''
  return (
    '<h3>Head to head</h3>' +
    book
      .slice(0, 8)
      .map(
        (r) =>
          '<div class="rival-recap">' +
          ui.face(r.character) +
          '<span><strong>' +
          safe(r.name) +
          ' · ' +
          r.wins +
          'W ' +
          r.losses +
          'L</strong><small>' +
          (r.last ? 'Won' : 'Lost') +
          ' by ' +
          (r.gap / 1000).toFixed(3) +
          's · ' +
          r.passes +
          ' passes · ' +
          r.steals +
          ' late wins</small></span></div>',
      )
      .join('')
  )
}
