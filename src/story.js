import { crew } from './career.js'
import { driver } from './sim.js'
import { courses, L } from './courses.js'
import { switchSite } from './switches.js'
import { islands } from './islands.js'
import { difficulty } from './difficulty.js'

// Two speakers per scene. The last element is the actor's expression.
// Every chapter can be replayed, with a separate optional driving challenge.
export const episodes = [
  {
    title: 'The getaway cup',
    track: 0,
    cast: [1, 0],
    goal: 'Land a Tailwhip',
    stat: 'whips',
    count: 1,
    intro: [
      [0, 'Ember. Why is the trophy in the fast lane?', 3],
      [1, 'I put wheels on it. Saved me a trip to the podium.', 1],
      [0, 'It just passed you.', 2],
      [1, 'Then quit laughing and catch it!', 4],
    ],
    outro: [
      [1, 'It took the mountain cut. How did it know?', 3],
      [0, 'I think your trophy has a coach.', 2],
    ],
  },
  {
    title: 'Table for eight',
    track: 6,
    cast: [4, 3],
    goal: 'Hit the noodle shop switch',
    stat: 'switches',
    count: 1,
    intro: [
      [1, 'My reservation was for two. Who invited a trophy?', 4],
      [0, 'It looked hungry.', 1],
      [1, 'Pip. That is a window.', 3],
      [0, 'Oh, good. A shortcut.', 2],
    ],
    outro: [
      [1, 'We are never eating here again.', 4],
      [0, 'They gave us a clue! Look, a little wet flipper print.', 1],
    ],
  },
  {
    title: 'A fishy alibi',
    track: 8,
    cast: [6, 5],
    goal: 'Catch a line boost or manta wake',
    stat: 'surfs',
    count: 1,
    intro: [
      [0, 'I asked the manta. She saw the whole thing.', 1],
      [1, 'You speak manta?', 3],
      [0, 'Sure. You just have to wave really, really slowly.', 1],
      [1, 'Wave later. We need that tow.', 4],
    ],
    outro: [
      [0, 'She says somebody wired a motor to the cup.', 3],
      [1, 'I know exactly one bee with a soldering iron.', 2],
    ],
  },
  {
    title: 'Flight risk',
    track: 11,
    cast: [2, 8],
    goal: 'Land two tricks',
    stat: 'tricks',
    count: 2,
    intro: [
      [1, 'Explain the motor. Slowly.', 4],
      [0, 'I made a podium delivery drone! Zero to gold in six seconds!', 2],
      [1, 'And the brakes?', 3],
      [0, 'I knew I forgot a page.', 3],
    ],
    outro: [
      [1, 'Orbit picked up its signal. It’s heading for Neon Harbor.', 1],
      [0, 'Tell him to aim for the off switch!', 4],
    ],
  },
  {
    title: 'One more lap',
    track: 1,
    cast: [7, 9],
    goal: 'Beat Sol to the line',
    stat: 'rival',
    count: 1,
    intro: [
      [0, 'I have decoded the trophy’s instructions.', 1],
      [1, 'Let me guess. Go fast, turn left?', 2],
      [0, 'Deliver to winner. No winner detected. Repeat.', 3],
      [1, 'Then let’s give it a winner.', 1],
    ],
    outro: [
      [1, 'It stopped! Does the winner get to keep it?', 1],
      [0, 'Affirmative. Please remove the batteries.', 4],
      [1, 'Where’s the little one?', 3],
      [0, 'Pip has entered it in doubles.', 2],
    ],
  },
]
export function pursuitGoal(index, player, rival) {
  if (index == null) return
  const e = episodes[index]
  if (e.stat === 'rival')
    return (
      (player.d >= rival.d ? 'Lead Sol by ' : 'Catch Sol · ') + Math.abs(player.d - rival.d).toFixed(1) + ' m'
    )
  const value = Math.min(e.count, player.stats[e.stat] || 0)
  return (value >= e.count ? '★ ' : '☆ ') + e.goal + (e.count > 1 ? ' · ' + value + '/' + e.count : '')
}
// The cup has its own three scripted passes. Its route is driven by distance,
// so it can lead players toward a switch without becoming a collidable kart.
export function trophyRun(index, player, time) {
  if (index == null || !player || player.done) return null
  const site = switchSite()
  const section = player.d % L
  const target = player.lap === 0 ? 0 : player.lap === 1 ? site.d : L - 115
  const progress = section - target
  if (progress < -92 || progress > 140) return null
  const lead = player.lap === 0 ? 18 : 16
  let gap = lead + 3 * Math.sin(time * 1.84)
  if (progress < -28) gap += ((progress + 28) / 7) ** 2
  if (progress > 57) gap += ((progress - 57) / 8) ** 2
  const atSwitch = player.lap === 1
  const side = atSwitch ? Math.sign(site.x) : index % 2 ? 1 : -1
  const lane = atSwitch ? Math.min(4.4, Math.abs(site.x)) : 2.15
  return {
    clock: time,
    chase: true,
    wide: true,
    index,
    x: side * lane,
    d: player.d + gap,
    pop: Math.max(0, progress - 52),
  }
}
export function finishChapter(index, player, rival, career) {
  const episode = episodes[index]
  const win = !!player.done && (!rival.done || player.done < rival.done)
  const earned = episode.stat === 'rival' ? win : (player.stats[episode.stat] || 0) >= episode.count
  const first = (career.tour || 0) <= index
  const stamp = earned && !((career.badges || 0) & (1 << index))
  career.tour = Math.max(career.tour || 0, index + 1)
  if (stamp) career.badges = (career.badges || 0) | (1 << index)
  return { first, earned, stamp, win }
}
export function storyGrid(index) {
  const e = episodes[index]
  return [...e.cast, ...crew.map((k) => k.id).filter((k) => !e.cast.includes(k) && k < 8)].slice(0, 8)
}
export function storyMenu(ui, career, level, destination, back = 'races') {
  const progress = career.tour || 0
  const i = destination ?? Math.min(progress, 4)
  const episode = episodes[i]
  const open = i <= progress
  const stars = career.badges || 0
  const pins = episodes.map((e,k) => {
    const star = stars & (1 << k)
    return `<button class="map-pin stop-${k} ${k > progress ? 'future' : k < progress ? 'complete' : ''}"
      data-action="pin-${k}" aria-pressed="${i===k}" aria-label="${k+1}. ${courses[e.track].name}, ${star?'star earned':k<progress?'complete':k>progress?'locked':'open'}">
      <em>${star?'★':k<progress?'✓':k>progress?ui.icon('lock'):k+1}</em><strong>${courses[e.track].name}</strong></button>`
  }).join('')
  return `<section class="atlas" aria-label="Story mode">
    <header><button class="map-back" data-action="${back}" aria-label="Back to ${back === 'home' ? 'menu':'solo'}">${ui.icon('left')} Back</button>
      <div><small>Story mode · ${difficulty(level).name}</small><h2>The Runaway Trophy</h2></div>
      <div class="map-prize" aria-label="${progress === 5 ? 'Miso unlocked' : 'Finish all five races to unlock Miso'}">${ui.face(10)}<div><small>${progress===5 ? 'Driver unlocked' : 'Unlock Miso'}</small><b>${progress===5 ? 'Miso' : progress + ' / 5 races'}</b></div></div>
    </header>
    <div class="sea"><div class="islands">${islands(progress)}${pins}</div></div>
    <footer aria-live="polite">
      <div class="crew-pair">${episode.cast.map(id => ui.face(id)).join('')}</div>
      <div class="brief"><small>0${i+1} · ${crew[episode.cast[0]].name} &amp; ${crew[episode.cast[1]].name}</small>
      <h3>${episode.title}</h3><div>${open ? '<b>'+ (stars & (1<<i) ? '★' : '☆') +'</b> '+ episode.goal : 'Finish chapter '+i+' to open this race'}</div></div>
      <button class="btn hot map-race" data-action="${open?'chapter-'+i:'pin-'+progress}">${open?(i < progress?'Replay':'Race'):'Current race'} ${ui.icon('right')}</button>
    </footer></section>`
}
export function stage(index, ending = false, result = null) {
  const e = episodes[index]
  const actors = e.cast.map((id, i) => {
    const actor = driver(i, id, 0)
    Object.assign(actor, {
      x: i ? 1.57 : -1.57,
      d: i ? 4.26 : 4.65,
      yaw: i ? -0.18 : 0.18,
      trial: true,
      body: i + 1,
      gear: 1,
      look: 0,
      bot: !!i,
    })
    return actor
  })
  const lines = ending ? e.outro : e.intro
  return { index, lines, ending, result, actors, line: 0, age: 0, clock: 0, paused: false }
}
export function dialogue(scene, ui) {
  const e = episodes[scene.index]
  const [i, line] = scene.lines[scene.line]
  const cast = e.cast[i],
    name = crew[cast].name
  const finale = scene.line === scene.lines.length - 1
  const action = scene.ending ? 'Continue' : 'Race as ' + crew[e.cast[0]].name
  const result = scene.result
  const tag = result
    ? (result.earned ? '★ Objective complete' : 'Chapter complete') +
      ' · ' +
      result.place +
      '/8 · +' +
      result.gain +
      ' XP'
    : '★ ' + e.goal
  return `<section class="screenplay">
    <header><span><i>0${scene.index + 1} / 05</i> ${e.title}</span><div><button data-action="scene-pause" aria-label="${scene.paused ? 'Resume' : 'Pause'} dialogue">${scene.paused ? 'Play' : 'Pause'}</button><button data-action="scene-skip">Skip ››</button></div></header>
    <button data-action="scene-next" class="speech" aria-label="Next line">
    ${ui.face(cast)}<span aria-live="polite"><b>${name}</b>${line}</span><i>${finale ? action : 'Next'} ›</i>
    <u style="--read:${(scene.line + 1) / scene.lines.length}"></u></button>
    <footer>${tag}</footer></section>`
}
export function storyShot(scene, view, dt, reduced) {
  const [i, text, expression] = scene.lines[scene.line],
    speaker = scene.actors[i]
  const wide = scene.line === 0 || scene.line === scene.lines.length - 1
  const duration = Math.max(3.05, text.length * 0.064 + 1.17)
  const t = Math.min(1, scene.age / duration)
  const swing = reduced ? 0 : Math.sin((t - 0.5) * 1.95)
  for (const a of scene.actors) {
    const talk = a === speaker
    a.emote = talk ? expression : scene.line % 2 === 1 ? 3 : 0
    a.emoteTime = talk ? 1.24 - 0.5 * t : 0.38
    a.lookSide = a.i ? 1 : -1
    a.speaking = talk && !reduced && t < 0.86
    a.waveAt = talk && expression === 1 ? scene.clock - scene.age : -10
    a.d = (a.i ? 4.26 : 4.65) + (reduced ? 0 : 0.1 * Math.sin(scene.clock * 2 + a.i * 3))
  }
  view.draw({
    mode: 'race',
    cars: scene.actors,
    ranking: scene.actors,
    time: scene.clock,
    dt: scene.paused ? 0 : dt,
    focusIndex: i,
    count: 0,
    cut: scene.age === 0,
    conversation: {
      wide,
      side: i ? 1 : -1,
      pan: swing,
      progress: t,
      index: scene.index,
      line: scene.line,
      ending: scene.ending,
      clock: scene.clock,
    },
  })
  if (scene.paused) return false
  scene.clock += dt
  scene.age += dt
  return scene.age > duration
}
