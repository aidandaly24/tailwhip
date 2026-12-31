// Shared between the room service and the client. Private parties never
// submit a result to ranked, Time Trial, or a traditional championship.
export const games = [
  ['Classic', 'Race three laps with your usual items.'],
  ['Hot Potato', 'Bump another kart to pass the core. Every 11 seconds it blows. Be first to finish.'],
  ['Bounty Hunt', 'Hit or bump your marked rival for 3 points. Finish higher for bonus points. Highest score wins.'],
  ['Chaos Director', 'Race to the line while spectators vote on rocket fuel, low gravity or ice every 12 seconds. Racers vote if nobody’s watching.'],
  [
    'Relay Rush',
    'Share a kart. Every half lap your teammate takes the wheel. First team through two laps wins.',
  ],
  [
    'King of the Corner',
    'Own the most corners. Drift clean and carry speed through each marked bend to steal its crown.',
  ],
  [
    'Risk It',
    'Chain stunts to build a pot. Press B or tap Bank to keep it before a crash. Biggest bank wins.',
  ],
  ['Photo Finish', 'One tight grid. Drive as far as you can in 30 seconds. Every centimetre counts.'],
  [
    'Double Trouble',
    'Two karts share one item stash. Fire both signatures with Duo. Get both teammates across the line first.',
  ],
  [
    'Tail Battle',
    'Grab a gold pickup and hit a rival to take a tail. Crashing costs nothing. Keep the most tails until time runs out.',
  ],
  ['Hot Pursuit','Lose the patrols for five seconds to bank your score. Smash through a roadblock for extra heat. Getting boxed in costs the pot.'],
  ['Highway Havoc','Pass close to build a multiplier. Risk oncoming traffic for double points. One touch ends the run.'],
  ['Drag Racing','Rev into the green, time five shifts and burn your nitro. First to win two heats takes the set.'],
]
export const pursuitId = 10, highwayId = 11, dragId = 12
export const streetId = id => id === pursuitId || id === highwayId || id === dragId
export const battleId = 9
export const partyMask = (1 << (games.length - 1)) - 1
export const eventNames = ['Rocket fuel', 'Moon hop', 'Ice storm']
export const partyId = (n) => (Number.isInteger(n) && n > 0 && n < games.length ? n : 0)
export const teamRace = (id) => id === 4 || id === 8
export const keyOf = (c) => c.slot ?? c.i

export function partyGrid(grid, id) {
  const racers = grid.filter((p) => !(p.director && id === 3))
  if (id !== 4) return racers
  return racers
    .filter((_, i) => i % 2 === 0)
    .map((driver, i) => ({
      ...driver,
      copilot: racers[i * 2 + 1],
      name: driver.name + ' + ' + racers[i * 2 + 1].name,
    }))
}
export function pairGrid(grid, id, slots) {
  if (!teamRace(id)) return grid
  // Group consecutive human seats together before assigning CPU partners.
  const human = grid.filter((x) => !x.bot),
    cpu = grid.filter((x) => x.bot)
  const ordered = [...human, ...cpu]
  while (ordered.length < 4 || ordered.length % 2) {
    const slot = slots.find((j) => !ordered.some((p) => p.slot === j))
    if (slot == null) break
    ordered.push({ slot, seat: 'bot' + slot, bot: true, color: slot, character: slot, kit: [], name: 'CPU' })
  }
  return ordered
}

// Six monotonic edge counters preserve taps that fall between snapshots.
const edgeKeys = ['use', 'swap', 'fuse', 'trick', 'bank', 'duo']
export const newPad = () => [0, 0, 0, 0, 0, 0, 0, 0, 0]
export function writePad(p, keys, vote = 0) {
  const now = ['gas', 'brake', 'drift', 'rear', 'touch', 'driftAssist', ...edgeKeys].reduce(
    (sum, k, i) => sum + (keys[k] ? 1 << i : 0),
    0,
  )
  for (let i = 0; i < edgeKeys.length; i++)
    if (now & ~p[1] & (1 << (6 + i))) p[i + 2] = (p[i + 2] + 1) % 65536
  p[0] = Math.round(1000 * Math.max(-1, Math.min(1, keys.steer || 0)))
  p[1] = now
  p[8] = vote
  return p
}
export function readPad(p, old) {
  if (!p) return { gas: false, steer: 0 }
  const keys = { steer: p[0] / 1000 }
  const names = ['gas', 'brake', 'drift', 'rear', 'touch', 'driftAssist', ...edgeKeys]
  for (let i = 0; i < names.length; i++)
    keys[names[i]] = !!(p[1] & (1 << i)) || (i >= 6 && p[i - 4] !== old[i - 4])
  for (let i = 0; i < p.length; i++) old[i] = p[i]
  return keys
}
export const validPad = (a) =>
  Array.isArray(a) &&
  a.length === 9 &&
  a.every(Number.isInteger) &&
  Math.abs(a[0]) <= 1000 &&
  a[1] >= 0 &&
  a[1] < 4096 &&
  a.slice(2, 8).every((n) => n >= 0 && n <= 65535) &&
  a[8] >= 0 &&
  a[8] <= 3
    ? a
    : null
