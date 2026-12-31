// IDs are also used in replays. Ordering is stable and pairing is commutative.
export const recipes = [
  ['nitro', 'oil', 'Fire Trail', 'Boost and scorch the road behind you.', 0xff6029],
  ['shield', 'missile', 'Counterstrike', 'Block a hit and send a Seeker back.', 0x5bf6ff],
  ['hook', 'nitro', 'Slingshot', 'Tow up to a racer, then surge past.', 0x89f6ff],
  ['freeze', 'mine', 'Glacier', 'Drop a wide sheet of ice.', 0x81deff],
  ['portal', 'bounce', 'Wormhole', 'Skip a disc 23 m down the track.', 0xc58bff],
  ['magnet', 'shield', 'Vortex', 'Catch shots and turn them into speed.', 0xff71ea],
  ['giant', 'nitro', 'Stampede', 'Charge at full size with heavy steering.', 0xffcc39],
  ['pulse', 'freeze', 'Blizzard', 'Freeze everyone within 38 m.', 0xc3faff],
  ['portal', 'comet', 'Supernova', 'Warp into the leader’s slipstream. Get a shield if already ahead.', 0xffe872],
]
const pair = new Map()
export const partners = {}
for (let i = 0; i < recipes.length; i++) {
  const [a, b] = recipes[i]
  for (const [left, right] of [
    [a, b],
    [b, a],
  ]) {
    pair.set(left + '/' + right, i + 1)
    ;(partners[left] ||= []).push(right)
  }
}
export function fusion(c) {
  return c.item && c.reserve && !c.trial && !c.stun && !c.guard && !c.roll && !c.heldUse
    ? pair.get(c.item + '/' + c.reserve) || 0
    : 0
}
