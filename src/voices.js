import { crew } from './career.js'

// Each 1.6-second slot is one dry line. The shared pack holds just one
// passing call per opponent, so an eight-kart grid needs two small files.
const slot = 1.6
// Guest racers share their teammates’ short racing callouts. Story dialogue is separate.
const cast = crew.map(({ id }) => [0,1,2,3,4,5,6,7,8,9,5,6,9,1,3,0,7][id])
const drivers = cast.map((id) => 'voices/' + crew[id].name.toLowerCase())
const rivals = 'voices/pack'

export function raceVoices(ctx, prepare, shot, fade, speech = () => {}) {
  let active, previous, winner, sample, passAt, inAir, stunned
  let quiet = 0,
    nextJump = 0,
    nextPass = 0,
    nextHit = 0,
    jump = 0,
    hit = 0,
    taunt = 0,
    win = 0

  function stop() {
    if (sample) {
      fade(sample)
      speech(false)
    }
    sample = null
  }
  function say(file, line, level = 0.32) {
    if (!file) return false
    stop()
    sample = shot(file, slot * line, slot - 0.04, level)
    if (!sample) return false
    speech(true)
    const playing = sample
    playing.source.onended = () => {
      if (sample !== playing) return
      sample = null
      speech(false)
    }
    quiet = ctx.currentTime + 4.5
    return true
  }

  return (car, scene, enabled, won) => {
    const c = enabled && car?.i === 0 && !car.offline ? car : null
    if (scene === 'results' && c && won && !c.trial) {
      if (winner !== c) {
        say(drivers[c.character], win++ % 2 ? 7 : 8, 0.36)
        winner = c
      }
      active = null
      return
    }
    if (!c || scene !== 'race' || c.done) {
      stop()
      active = null
      return
    }

    // A new grid gets fresh cooldowns. On resuming the same grid, prime
    // the edges so an old hit or a paused jump cannot play a second time.
    if (c !== active) {
      stop()
      active = c
      if (c !== previous) {
        previous = c
        quiet = nextJump = nextPass = nextHit = 0
        jump = c.character % 2
      }
      prepare(drivers[c.character])
      if (!c.trial) prepare(rivals)
    } else if (ctx.currentTime >= quiet) {
      const now = ctx.currentTime
      const voice = drivers[c.character]
      const age = c.elapsed - Math.abs(c.passAt)
      if (c.air && !inAir && c.rise > 3 && !c.stun && now >= nextJump) {
        if (say(voice, jump)) {
          nextJump = now + 7
          jump = 1 - jump
        }
      } else if (c.stun && !stunned && now >= nextHit) {
        if (say(voice, 5 + (hit++ % 2), 0.27)) nextHit = now + 12
      } else if (
        !c.trial && !c.mark && !c.stun && c.passAt && passAt !== c.passAt &&
        age >= -0.02 && age < 0.32 && now >= nextPass
      ) {
        // When beaten, hear the actual passing character. Winning a
        // duel alternates a quip, a laugh and a second passing line.
        const ok = c.passAt > 0
          ? say(voice, [2, 4, 3][taunt++ % 3])
          : drivers[c.passBy] && say(rivals, cast[c.passBy], 0.245)
        if (ok) nextPass = now + 9
      }
    }
    passAt = c.passAt
    inAir = !!c.air
    stunned = !!c.stun
  }
}
