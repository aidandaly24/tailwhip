// The same eight drivers keep their slots throughout a solo cup. Race
// distance is unwrapped here so passing a backmarker never counts twice.
export function restoreDuel(saved, round) {
  const valid = (n, hi) => Number.isInteger(n) && n >= 0 && n <= hi
  if (!round || !saved || !saved.slot || !valid(saved.slot, 7)) return null
  const { slot, wins, races, dealt, taken, passes, last } = saved
  if (
    !races ||
    !valid(races, round) ||
    !valid(wins, races) ||
    ![dealt, taken, passes].every((v) => valid(v, 999)) ||
    !['pass', 'payback', 'defend', 'chase', 'close'].includes(last)
  )
    return null
  return { slot, wins, races, dealt, taken, passes, last }
}

export function cupDuel(series, cars) {
  const player = cars[0]
  const field = cars.map(() => ({
    side: 0,
    passes: 0,
    repasses: 0,
    lastPass: -10,
    nearby: 0,
    lastGain: 0,
  }))
  const previous = series.rivalry
  let slot = previous?.slot || 0
  let announced = -10
  function pair(i) {
    slot = i
    const opponent = cars[i]
    opponent.rival = player.character
    opponent.matchPlan = previous?.last || 'close'
    player.rival = opponent.character
  }
  if (slot) pair(slot)
  function pick(t) {
    let high = -1,
      choice = 1
    for (let i = 1; i < cars.length; i++) {
      const row = field[i]
      const hits = player.strikes[i] + cars[i].strikes[0]
      const points = Math.abs(series.totals[0] - series.totals[i])
      const score =
        hits * 6 +
        (row.passes + row.repasses) * 3 +
        Math.min(10, row.nearby) +
        2 / (1 + points) +
        1 / (1 + Math.abs(cars[i].d - player.d))
      if (score > high) {
        high = score
        choice = i
      }
    }
    pair(choice)
    announced = t
  }
  // Called at 10 Hz, independently of the render loop. Commit the match
  // once, after the launch pack has had a chance to separate and fight.
  function observe(t) {
    if (t < 3) return
    for (let i = 1; i < cars.length; i++) {
      if ((slot && i !== slot) || cars[i].done) continue
      const row = field[i]
      const gap = player.d - cars[i].d
      if (Math.abs(gap) < 9) row.nearby += 0.1
      if (Math.abs(gap) < 2) continue
      const side = Math.sign(gap)
      if (row.side && row.side !== side && t - row.lastPass >= 1.2) {
        if (side > 0) {
          row.passes++
          row.lastGain = t
        } else row.repasses++
        row.lastPass = t
      }
      row.side = side
    }
    if (!slot && t >= 20) pick(t)
  }
  function settle(ranking) {
    if (!slot) pick(player.elapsed)
    const other = cars[slot]
    const row = field[slot]
    const won = ranking.indexOf(player) < ranking.indexOf(other)
    const dealt = player.strikes[slot],
      taken = other.strikes[0]
    const late = won && row.lastGain > 0 && player.elapsed - row.lastGain < 8
    const close =
      player.done && other.done
        ? Math.abs(player.done - other.done) < 0.55
        : Math.abs(player.d - other.d) < 12
    const last = late ? 'pass' : dealt > taken ? 'payback' : close ? 'close' : won ? 'chase' : 'defend'
    const memory = {
      slot,
      wins: (previous?.wins || 0) + Number(won),
      races: (previous?.races || 0) + 1,
      dealt: Math.min(999, (previous?.dealt || 0) + dealt),
      taken: Math.min(999, (previous?.taken || 0) + taken),
      passes: Math.min(999, (previous?.passes || 0) + row.passes + row.repasses),
      last,
    }
    series.rivalry = memory
    return {
      ...memory,
      id: other.character,
      won,
      late,
      roundHits: dealt,
      roundTaken: taken,
      roundPasses: row.passes + row.repasses,
    }
  }
  return {
    get opponent() {
      return slot ? cars[slot] : null
    },
    get announced() {
      return announced
    },
    previous,
    observe,
    settle,
  }
}
