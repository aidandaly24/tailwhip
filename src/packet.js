import { netFields, deck } from './items.js'
const fmt = (n) => Math.round(n * 1000) / 1000
export function pack(c) {
  return [
    c.d,
    c.x,
    c.v,
    c.yaw,
    c.boost,
    c.done,
    c.steer,
    c.shield,
    c.comet,
    c.stun,
    c.attackSeq,
    c.effect,
    c.mask,
    c.castTime,
    ...netFields.map((k) => (k === 'loot' ? deck.indexOf(c.item) + 1 : Number(c[k]) || 0)),
    ...['slides', 'hits', 'tricks', 'clean'].map((k) => Math.min(1000, c.stats[k] || 0)),
  ].map(fmt)
}
