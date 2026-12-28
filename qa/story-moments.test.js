import { test } from 'node:test'
import assert from 'node:assert/strict'
import { driver } from '../src/sim.js'
import { selectCourse, L } from '../src/courses.js'
import { finishReel } from '../src/replay.js'
import { captions, motionScale, cleanMoment } from '../src/moment-data.js'
import { freezeMoment, cinematic, weeklyRecap, recapText } from '../src/moments.js'
import { profile, crew, encodeSave, decodeSave, resolveRevenge } from '../src/career.js'
import { saveChoice } from '../src/save-choice.js'
import { reactionLine, banter } from '../src/banter.js'
import { rivalSeries, restoreBook } from '../src/grudge.js'
import { finishChapter, episodes, storyGrid, stage, storyShot, pursuitGoal, trophyRun } from '../src/story.js'
import { roomOrder } from '../src/scores.js'

test('each original driver takes part in the five chapters, which save without losing legacy records', () => {
  const cast = new Set()
  const career = profile({ records: [[105, 108, 102, 98]] })
  const code = () => encodeSave(career, { character: 0, color: 0 }, [105, 108, 102])
  const before = code()
  for (let i = 0; i < episodes.length; i++) {
    const e = episodes[i]
    e.cast.forEach((k) => cast.add(k))
    selectCourse(e.track)
    assert.equal(new Set(storyGrid(i)).size, 8)
    assert.deepEqual(storyGrid(i).slice(0, 2), e.cast)
    const [a, b] = stage(i).actors
    assert(pursuitGoal(i, a, b))
    assert(trophyRun(i, a, 0))
    assert.equal(trophyRun(null, a, 0), null)
    a.done = 62
    b.done = 63
    a.stats[e.stat] = e.count
    assert.equal(trophyRun(i, a, 0), null)
    const r = finishChapter(i, a, b, career)
    assert(r.first && r.stamp && r.earned)
    assert.equal(finishChapter(i, a, b, career).stamp, false)
    assert.equal(career.tour, i + 1)
    const ending = stage(i, true, r)
    const toView = {
      draw({ conversation }) {
        assert.equal(conversation.index, i)
      },
    }
    ending.paused = true
    assert.equal(storyShot(ending, toView, 1), false)
    assert.equal(ending.clock, 0)
    ending.paused = false
    assert.equal(storyShot(ending, toView, 10, true), true)
    assert(ending.lines.every(([n, text]) => ending.actors[n] && text.length < 90))
  }
  assert.deepEqual([...cast].sort(), crew.slice(0,10).map(k=>k.id))
  assert.equal(career.badges, 31)
  const after = code()
  assert.equal(saveChoice(before, after), 'account')
  assert.equal(saveChoice(after, before), 'device')
  assert.equal(decodeSave(after).career.tour, 5)
  assert.deepEqual(decodeSave(after).career.records[0], [105, 108, 102, 98])
  career.badges = 3
  const one = code()
  career.badges = 21
  assert.equal(saveChoice(one, code()), 'ask')
})
test('a lost bonus still advances the story and a better repeat earns its star exactly once', () => {
  const p = profile(),
    a = driver(0),
    b = driver(1)
  a.done = 90
  b.done = 87
  assert.deepEqual(finishChapter(0, a, b, p), { first: true, earned: false, stamp: false, win: false })
  a.stats.whips = 1
  assert.equal(finishChapter(0, a, b, p).stamp, true)
  assert.equal(p.tour, 1)
  assert.equal(p.badges, 1)
})
test('character reactions depend on the pair and respect a caption cooldown', () => {
  const a = driver(0, 4),
    b = driver(1, 1)
  assert.notEqual(reactionLine(4, 1, 0), reactionLine(1, 4, 0))
  a.passBy = 1
  a.passAt = 2
  banter([a, b], 2)
  assert.equal(a.caption.line, reactionLine(4, 1, 0))
  const first = a.caption
  a.stats.parries++
  banter([a, b], 2.2)
  assert.equal(a.caption, first)
  assert.equal(a.waveAt, 2.2)
  a.stats.parries++
  banter([a, b], 13)
  assert.notEqual(a.caption, first)
  assert.equal(a.caption.line, reactionLine(4, 1, 1))
  assert.equal(a.emote, 1)
})
test('private rematches persist a 40 ms gap across nickname changes without paying for a pending loss', () => {
  const a = Object.assign(driver(0), { slot: 0, alias: '1'.repeat(24), name: 'A' })
  const b = Object.assign(driver(1), { slot: 1, alias: '2'.repeat(24), name: 'Alex' })
  const book = []
  let duel = rivalSeries(book, [a, b], 101, 0)
  a.done = 93.44
  duel.commit()
  assert(duel.settle().pending)
  assert.equal(book.length, 0)
  b.done = 93.4
  duel.commit()
  duel.commit()
  assert.equal(duel.result.gap, 40)
  assert(!duel.result.last)
  assert.equal(book[0].losses, 1)
  const copy = restoreBook(book)
  b.name = 'Robin'
  a.done = b.done = 0
  duel = rivalSeries(copy, [a, b], 103, 1)
  assert.equal(duel.previous.losses, 1)
  b.d = 350
  a.d = 345
  duel.observe(91.3)
  a.d = 352
  duel.observe(92)
  assert.equal(a.rivalPass, 92)
  a.done = 93.4
  const reward = { match: duel.settle(), gain: 100, bonuses: [], drops: [], unlocks: [] }
  const c = profile({ xp: 95 })
  resolveRevenge(c, reward, duel.settle())
  assert.equal(c.xp, 95)
  b.done = 93.44
  duel.commit()
  assert.equal(duel.result.gap, 40)
  assert.equal(duel.result.steals, 1)
  assert(duel.result.late && duel.result.revenge && a.celebrateRival)
  assert.equal(copy.length, 1)
  assert.equal(copy[0].name, 'Robin')
  for (let i = 0; i < 4; i++) resolveRevenge(c, reward, duel.settle())
  assert.equal(c.xp, 130)
  assert.equal(reward.gain, 135)
  assert.equal(reward.bonuses.length, 1)
  assert.equal(reward.unlocks[0].name, 'Zippy')
  assert.equal(rivalSeries([], [a, { ...b, bot: true }], 106, 2), null)
  assert.equal(rivalSeries([], [a, { ...b, alias: a.alias }], 109, 2), null)
  a.done = 92.3352
  b.done = 92.335
  const tied = rivalSeries([], [a, b], 201, 2)
  assert.equal(tied.settle().won, roomOrder(a, b) < 0)
})
function capture() {
  selectCourse(0)
  const cars = Array.from({ length: 8 }, (_, i) =>
    Object.assign(driver(i), { v: 33, slot: i, seat: 'private', alias: 'private', token: 'secret' }),
  )
  const reel = finishReel(cars)
  for (let i = 0; i <= 80; i++) {
    const s = i / 20
    for (const c of cars) c.d = 3 * L - 33 * (4 - s) - c.i * 6
    const c = cars[0]
    if (i === 30) c.stats.whips++
    c.whip = i >= 30 && i < 34 ? 0.2 : 0
    c.paint = i >= 30 && i < 46 ? 0.7 : 0
    c.stun = i === 52 ? 0.65 : 0
    if (i === 80) c.done = 4
    reel.record(s)
  }
  return { cars, reel }
}
test('a six-second cinematic and its real-time ghost share the same path without importing items or changing the race', () => {
  const { cars, reel } = capture()
  const live = JSON.stringify(cars)
  const clip = reel.clip()
  clip.seek(0.7)
  const data = freezeMoment(clip, 0, 'Reef <3', 40)
  assert.equal(clip.progress, 0.7)
  assert.equal(data.length, 2450)
  assert.equal(data.cars.length, 4)
  assert.equal(data.frames.length, 61)
  assert.equal(data.name, 'Reef 3')
  assert(!JSON.stringify(data).includes('secret') && !JSON.stringify(data).includes('private'))
  const movie = cinematic(data)
  const c = Object.assign(driver(0, 8), { character: 7, gear: 3 })
  movie.start(c)
  assert(c.trial && c.lineChallenge && c.launched)
  assert.equal(c.character, 7)
  assert.equal(c.gear, 3)
  for (let j = 0; j <= 20; j++) {
    const t = (j * 2.45) / 20
    assert(Math.abs(movie.ghost(t).d - (3 * L - 33 * (2.45 - t))) < 0.17)
  }
  for (let j = 0; j < 60; j++) movie.sample(0.1)
  assert(Math.abs(movie.age - 6) < 0.01)
  movie.reset()
  assert.equal(movie.age, 0)
  assert.equal(JSON.stringify(cars), live)
  const crash = reel.clip('crash')
  assert(crash.score > 0)
  assert.equal(captions[freezeMoment(crash, 0, 'Blue').title], 'Crash reel')
  const skill = reel.clip('skill')
  skill.seek(0.8)
  assert(skill.cars[0].line.length > 0)
  skill.seek(0)
  assert.equal(skill.cars[0].line.length, 0)
})
test('reject malformed highlight dimensions and numbers, sanitize the displayed name, discard extra data', () => {
  const { reel } = capture()
  const data = freezeMoment(reel.clip('skill'), 0, '<B>Fox')
  assert.equal(data.name, 'BFox')
  assert(!Object.hasOwn(cleanMoment({ ...data, password: 'test' }), 'password'))
  for (const set of [
    (r) => (r.track = -1),
    (r) => (r.title = 999),
    (r) => (r.length = 0),
    (r) => (r.focus = 10),
    (r) => r.frames.pop(),
    (r) => r.frames[0].pop(),
    (r) => r.frames[1][0].pop(),
    (r) => (r.frames[2][0][0] = 1e8),
    (r) => (r.frames[1][1][1] = NaN),
    (r) => (r.frames[0][0][0] = 6.2),
    (r) => (r.cars[0][0] = 12),
  ]) {
    const invalid = structuredClone(data)
    set(invalid)
    assert.equal(cleanMoment(invalid), null)
    assert.equal(cinematic(invalid), undefined)
  }
  data.frames[5][0][0] = 4900 * motionScale[0]
  assert.equal(cinematic(data), undefined)
})
test('the last seven days recap ignores single drivers, future races and stale history', () => {
  const now = 1700000000000
  const entries = [
    { name: 'Me', time: 99.761, you: true },
    { name: 'Zippy', alias: 'b', time: 99.791 },
  ]
  const a = { epoch: now - 1e4, entries }
  const recap = weeklyRecap(
    [a, { ...a, epoch: now + 60 }, { ...a, epoch: now - 7 * 86400000 }, { ...a, entries: [entries[0]] }],
    now,
  )
  assert.equal(recap.total, 1)
  assert.equal(recap.wins, 1)
  assert.match(recapText(recap), /Zippy by 0.030s/)
})
