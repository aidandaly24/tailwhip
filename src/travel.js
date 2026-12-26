// Portable links require no server state. The racing line lives in the URL
// fragment. Limit its size and validate it before constructing a ghost.
const limit = (n, a, b) => Math.max(a, Math.min(b, n))
const clean = (s, n = 14) =>
  String(s || '')
    .replace(/[^a-zA-Z0-9 _.-]/g, '')
    .trim()
    .slice(0, n)
export function packGhost(run, name) {
  const { character, color, look, time, track, data } = run
  // Keep up to 550 markers. Store absolute position every sample so a
  // missed marker or a portal never offsets the rest of the run.
  const stride = Math.max(2, Math.ceil(data.length / 550))
  const bytes = []
  for (let i = 0; i < data.length; i += stride) {
    const [d, x, yaw, , air] = data[i]
    const z = limit(Math.round(d / 100) + 512, 0, 65535)
    bytes.push(
      z >> 8,
      z & 255,
      limit(Math.round(x / 130) + 128, 0, 255),
      limit(Math.round(yaw / 10) + 128, 0, 255),
      limit(Math.round(air / 40), 0, 255),
    )
  }
  return (
    'v1.' +
    btoa(
      JSON.stringify([
        character,
        color,
        look,
        Math.round(time * 1000),
        track,
        stride,
        clean(name) || 'Racer',
      ]) +
        '|' +
        String.fromCharCode(...bytes),
    )
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
  )
}
export function unpackGhost(code) {
  try {
    if (code.length > 4096 || !code.startsWith('v1.')) return null
    const raw = atob(code.slice(3).replaceAll('-', '+').replaceAll('_', '/'))
    const cut = raw.indexOf('|')
    if (cut < 1 || cut > 90) return null
    const [character, color, look, ms, track, stride, name] = JSON.parse(raw.slice(0, cut))
    if (
      ![character, color, look, ms, track, stride].every(
        (v, i) => Number.isInteger(v) && v >= 0 && v <= [9, 9, 3, 900000, 11, 18][i],
      ) ||
      stride < 2 ||
      ms < 20000 ||
      name !== clean(name)
    )
      return null
    const stream = raw.slice(cut + 1)
    if (
      stream.length % 5 ||
      stream.length > 2750 ||
      Math.abs((stream.length * stride) / 5 - ms / 100) > stride + 3
    )
      return null
    const data = []
    for (let i = 0; i < stream.length; i += 5) {
      const [hi, lo, x, yaw, air] = Array.from(stream.slice(i, i + 5), (s) => s.charCodeAt(0))
      const y = (yaw - 128) * 10
      const key = [
        ((hi << 8) + lo - 512) * 100,
        (x - 128) * 130,
        y,
        limit(y * 2, -1000, 1000),
        air * 40,
        0,
        0,
        0,
      ]
      const prev = data.at(-1)
      if (prev)
        for (let j = 1; j < stride; j++)
          data.push(prev.map((v, k) => Math.round(v + ((key[k] - v) * j) / stride)))
      data.push(key)
    }
    while (data.length < Math.ceil(ms / 100) + 1) data.push(data.at(-1))
    return { character, color, look, time: ms / 1000, track, name, data }
  } catch {
    return null
  }
}
export function teamQuery(c) {
  return 'team=' + c.id + '&title=' + encodeURIComponent(clean(c.name, 26))
}
export function deviceClub(id, title, history) {
  const rounds = history.filter((r) => r.team === id && r.entries?.length > 1)
  const table = new Map()
  for (const race of rounds) {
    const names = new Map()
    race.entries.forEach((e, i) => {
      const n = clean(e.name)
      const seq = names.get(n) || 0
      if (!e.you) names.set(n, seq + 1)
      const k = e.you ? 'me' : n + ':' + seq
      const p = table.get(k) || { name: n, you: e.you, wins: 0, points: 0, bests: {} }
      p.wins += +(i === 0)
      p.points += [15, 12, 10, 8, 6, 4, 2, 1][i]
      p.bests[race.course] = Math.min(e.time, p.bests[race.course] || Infinity)
      table.set(k, p)
    })
  }
  return {
    id,
    device: true,
    name: clean(title, 26) || 'Race club',
    rows: [...table.values()].sort((a, b) => b.points - a.points || b.wins - a.wins),
    races: rounds.length,
  }
}
