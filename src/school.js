import { deck, deflect, markLeader } from './items.js'

// Rolling starts on the actual circuits. Lessons supply throttle only.
// Every hop, line correction, release and block uses the normal race physics.
export const lessons = [
  { name: 'Golden exit', goal: 'Charge a violet drift and release on gold.', d: 705, x: -2, v: 34 },
  { name: 'Switchback', goal: 'Link a right drift into a left drift.', d: 110, x: -0.5, v: 34 },
  { name: 'Perfect block', goal: 'Swap to a shield and stop a Crownshot.', d: 2, x: 0, v: 26 },
  {
    name: 'Air trick',
    goal: 'Flip off the Coconut Coast ramp for a landing boost.',
    track: 2,
    d: 435,
    x: -0.58,
    v: 33,
  },
  { name: 'Tailwhip', goal: 'Flick left on gold as you release a right drift.', d: 705, x: -2, v: 34 },
  { name: 'Fire Trail', goal: 'Fuse Nitro and Oil to light up your line.', d: 3, x: 0, v: 32 },
]

// The coach can only show one cue per painted frame. During a stall,
// leave at least six frames to react to the 320 ms shield window.
// The lesson clock still uses the regular 120 Hz physics steps.
export function lessonDelta(dt, slow) {
  return Math.min(dt, 1 / 20) * (slow ? 0.65 : 1)
}

export function lessonRun(id, car) {
  const task = lessons[id]
  const block = id === 2
  const link = id === 1
  const jump = id === 3
  const whip = id === 4,
    mix = id === 5
  Object.assign(car, { d: task.d, x: task.x, v: task.v, trial: true })
  if (block || mix) {
    if (mix) car.trial = false
    car.item = 'nitro'
    car.reserve = mix ? 'oil' : 'shield'
    car.loot = deck.indexOf(car.item) + 1
    car.reserveLoot = deck.indexOf(car.reserve) + 1
  }
  let opened = 0,
    previous = 0,
    sliding = false,
    tookOff = false,
    finishAt = 0
  const run = {
    id,
    block,
    link,
    jump,
    whip,
    mix,
    task,
    started: false,
    result: null,
    clean: 0,
    timing: 0,
    begin(input) {
      if (!run.started) {
        const start = mix
          ? input.fuse || input.use
          : block
            ? input.swap
            : jump
              ? input.drift
              : input.steer > 0.25 && input.drift
        if (!start) return false
        run.started = true
        if (block) markLeader(car, 1.6, 0)
      }
      return true
    },
    tick(t) {
      if (run.result) {
        run.result.speed = Math.round(car.v * 3.6)
        return t >= finishAt
      }
      const finish = (stars, title, advice) => {
        run.result = { stars, title, advice, speed: Math.round(car.v * 3.6) }
        finishAt = t + (stars === 3 ? 0.48 : 0.24)
      }
      if (mix) {
        if (car.stats.fusions)
          finish(
            3,
            'Fire Trail!',
            'A line of fire slows down pursuers. Find the other seven recipes in How to Play.',
          )
        else if (car.stats.uses || t > 0.4)
          finish(1, 'One at a time', 'Try Fuse with both items in your pocket. It uses the pair together.')
        if (run.result?.stars === 3) finishAt = t + 1.05
        return false
      }
      if (jump) {
        if (car.air) tookOff = true
        if (car.stats.tricks) {
          finish(
            3,
            'Trick landing!',
            'That flip gave you a boost. Land three tricks in one race to unlock Rook.',
          )
        } else if (tookOff && !car.air) {
          finish(1, 'Almost!', 'Let go before takeoff. Tap again as soon as the wheels leave the ramp.')
        } else if (t > 3 || car.d > 513 || car.rail) {
          finish(0, 'Missed the ramp', 'Leave the steering centered and let the kart roll onto the arrows.')
        }
        return false
      }
      if (block) {
        if (car.mark) return false
        if (car.stats.parries) finish(3, 'Perfect block!', 'You absorbed the hit and turned it into a boost.')
        else if (car.reaction === deflect)
          finish(2, 'Safe but early', 'Your shield worked. Wait for the blue warning to earn a boost.')
        else finish(0, 'Missed the block', 'Use the shield as soon as the warning turns blue.')
        return false
      }
      if (car.exitWindow && !opened) opened = t
      if (car.rail || car.hit || car.blocked)
        finish(run.clean, 'Clipped the rail', 'Ease off the steering a little while keeping Drift held.')
      else if (car.stats.clean > run.clean) {
        run.clean = car.stats.clean
        run.timing = Math.max(0, t - opened)
        opened = 0
        if (whip) {
          if (car.stats.whips)
            finish(
              3,
              'Tailwhip!',
              'That snap can deflect shots and shove a rival. Look for a glowing line to follow.',
            )
          else
            finish(
              2,
              'Clean exit',
              'On gold, steer hard left just before you let go of Drift. Try slow motion to see the timing.',
            )
        } else if (!link) {
          if (car.exitTier === 3) finish(3, 'Golden exit!', 'Violet charge and a clean release.')
          else finish(2, 'Clean exit!', 'Hold a tighter line to charge violet before releasing.')
        } else if (car.stats.chains > 0) finish(3, 'Switchback ×2!', 'Two clean releases, one linked boost.')
        else if (run.clean === 2)
          finish(2, 'Two clean exits', 'Change direction between the two corners to link your boosts.')
      } else if (sliding && !car.drift) {
        const stars = run.clean || Number(previous > 0)
        if (opened) finish(stars, 'Late release', 'Let go of Drift before the gold bar runs out.')
        else finish(stars, 'Early release', 'Stay on Drift until the bar turns gold, then let go.')
      } else if (car.d > (link ? 253 : 782) || t > 5) {
        if (link && run.clean)
          finish(1, 'One clean exit', 'As soon as you release, steer left and press Drift again.')
        else finish(0, 'Missed the exit', 'Keep turning through the bend. Release Drift on gold.')
      }
      sliding = !!car.drift
      previous = car.tier
      return false
    },
  }
  return run
}
