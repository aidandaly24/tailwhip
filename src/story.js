import { volumes, continuation, volumeOf, airstrip, stampName } from './campaign.js'
import { crew, storyProgress, storyStars } from './career.js'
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
export const chapters=[...episodes,...continuation]
export function pursuitGoal(index, player, rival) {
  if (index == null) return
  const e = chapters[index]
  if (e.stat === 'rival')
    return (
      (player.d >= rival.d ? 'Lead '+crew[e.cast[1]].name+' by ' : 'Catch '+crew[e.cast[1]].name+' · ') + Math.abs(player.d - rival.d).toFixed(1) + ' m'
    )
  const value = Math.min(e.count, player.stats[e.stat] || 0)
  return (value >= e.count ? '★ ' : '☆ ') + e.goal + (e.count > 1 ? ' · ' + value + '/' + e.count : '')
}
// The cup has its own three scripted passes. Its route is driven by distance,
// so it can lead players toward a switch without becoming a collidable kart.
export function trophyRun(index, player, time) {
  if (index == null || index >= 5 || !player || player.done) return null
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
  const episode = chapters[index]
  const win = !!player.done && (!rival.done || player.done < rival.done)
  const earned = episode.stat === 'rival' ? win : (player.stats[episode.stat] || 0) >= episode.count
  const first = storyProgress(career) <= index
  if (!player.done || player.dnf || (!career.testDrive && index > storyProgress(career))) return {first:false,earned:false,stamp:false,win:false}
  const stamp = earned && !(storyStars(career) & (1 << index))
  const key = index < 5 ? 'tour' : 'journey', bits = index < 5 ? 'badges' : 'medallions'
  const step = index < 5 ? index : index-5
  career[key] = Math.max(career[key] || 0, step + 1)
  if (stamp) career[bits] = (career[bits] || 0) | (1 << step)
  return { first, earned, stamp, win }
}
export function storyGrid(index) {
  const e = chapters[index]
  return [...e.cast, ...crew.map((k) => k.id).filter((k) => !e.cast.includes(k) && k < 8)].slice(0, 8)
}
const tally = bits => bits.toString(2).split('1').length-1
const raceLabel = (e) => e.stop||courses[e.track].name
const discipline = (e) => ({pursuit:'Hot Pursuit',highway:'Highway Havoc',sprint:'Street sprint',drag:'Drag racing',duel:'Head to head'})[e.discipline]||'Kart race'
function pin(ui,index,current,complete,action,title,star=false,future=false) {
 const state=star?'star earned':future?'locked':complete?'complete':'open'
 return `<button class="map-pin stop-${index} ${future?'future':complete?'complete':''}" data-action="${action}" aria-pressed="${current}" aria-label="${index+1}. ${title}, ${state}">
 <em>${star?'★':complete?'✓':future?ui.icon('lock'):index+1}</em><strong>${title}</strong></button>`
}
export function storyMenu(ui,career,level,destination,back='races',volume=-1) {
 const progress=storyProgress(career), stars=storyStars(career), world=volume===-1, strip=volume===5
 const start=world||strip?0:volume*5
 const raw=strip?career.street?.strip||0:world?Math.floor(progress/5):Math.max(0,progress-start)
 const completed=Math.min(5,raw),open=career.testDrive?4:Math.min(4,completed)
 const choice=destination==null?Math.min(completed,4):Math.max(0,Math.min(4,destination-start))
 const row=world?choice:strip?1:volume, group=volumes[row], unlocked=progress>=5*(row+1)
 const e=chapters[start+choice], selected=choice<=open, active=choice<completed
 const title=world?'World tour':strip?'Airstrip Cup':group.title
 const nav=world||strip?back:'world'
 const pins=Array.from({length:5},(_,i)=>{
   const name=world?['Alpine','Docks','Harbor','Kingdom','Stadium'][i]:strip?airstrip[i][0]:raceLabel(chapters[start+i])
   const star=world?((stars>>(5*i))&31)===31:strip?false:stars&(1<<(start+i))
   return pin(ui,i,i===choice,i<completed,(world?'isle-':strip?'stripnode-':'pin-')+(start+i),name,star,i>open)
 }).join('')
 const cast=world?[unlocked?group.prize:[1,10,12,13,14][row]]:strip?[[10,12,13,14,15][choice]]:e.cast
 const sub=world?'Chapter '+(choice+1)+' · '+Math.max(0,Math.min(5,progress-choice*5))+'/5':strip?'Duel '+(choice+1)+' · '+airstrip[choice][1]:discipline(e)+' · '+crew[e.cast[0]].name+' &amp; '+crew[e.cast[1]].name
 const text=world?group.hook:strip?airstrip[choice][2]+' · Best of three':(selected?'<b>'+((stars&(1<<(choice+start)))?'★':'☆')+'</b> '+e.goal:'Finish race '+choice+' to open this one')
 const prize=world?`<div class="map-prize"><div><small>Bonus stars</small><b><span>★</span> ${tally(stars)} / 25</b></div></div>`:
   strip?`<div class="map-prize">${ui.icon('trophy')}<b>${completed}/5</b></div>`:
   `<div class="map-prize">${unlocked?ui.face(group.prize):'<i class="map-secret">?</i>'}<div><small>${unlocked?'Driver unlocked':'Mystery driver'}</small><b>${unlocked?crew[group.prize].name:completed+' / 5 races'}</b></div></div>`
 const action=world?'volume-'+(selected?choice:open):strip?'dragcup-'+(selected?choice:open):selected?'chapter-'+(start+choice):'pin-'+(start+open)
 return `<section class="atlas volume-${volume}" aria-label="${strip?'Airstrip Cup':'Story mode'}">
  <header><button class="map-back" data-action="${nav}" aria-label="Back to ${nav==='world'?'world map':nav==='home'?'menu':strip?'Party':'solo'}">${ui.icon('left')} Back</button>
  <div><small>${world?'Story mode · '+progress+' / 25 races':strip?'Party · Drag racing':'Chapter '+(volume+1)+' · '+difficulty(level).name}</small><h2>${title}</h2></div>${prize}</header>
  <div class="sea"><div class="islands">${islands(completed,volume,choice)}${pins}
  ${world?`<button class="at-strip" data-action="airstrip" aria-label="Airstrip Cup, ${progress>=9||career.testDrive?'open':'unlocks in Chapter 2'}"><svg aria-hidden="true" viewBox="-96 -94 192 111"><use href="#is-strip"/></svg><strong>${progress>=9||career.testDrive?'Airstrip Cup':ui.icon('lock')+' Airstrip'}</strong></button>`:''}</div></div>
  <footer aria-live="polite"><div class="crew-pair">${cast.map(id=>ui.face(id)).join('')}</div>
  <div class="brief"><small>${sub}</small><h3>${world?group.title:strip?airstrip[choice][0]:e.title}</h3>
  <div>${world&&!selected?'Finish Chapter '+choice+' to unlock · ':strip&&!selected?'Win duel '+choice+' · ':''}${text}</div></div>
  <button class="btn hot map-race" data-action="${action}">${!selected?world?'Current chapter':'Current race':world?'Open chapter':active?'Replay':'Race'} ${ui.icon('right')}</button>
  </footer></section>`
}
export function stage(index, ending = false, result = null) {
  const e = chapters[index]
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
  const e = chapters[scene.index]
  const [i, line] = scene.lines[scene.line]
  const cast = e.cast[i],
    name = crew[cast].name
  const finale = scene.line === scene.lines.length - 1
  const action = scene.ending ? 'Continue' : 'Race as ' + crew[e.cast[0]].name
  const result = scene.result
  const prize = result?.first && (scene.index % 5 === 4
    ? crew[volumes[volumeOf(scene.index)].prize].name
    : scene.index === 8 ? 'Airstrip Cup' : null)
  const tag = result
    ? (result.earned ? '★ Objective complete' : 'Race complete') +
      ' · ' +
      (result.place ? result.place + '/8 · ' : '') +
      '+' +
      result.gain +
      ' XP'
    : '★ ' + e.goal
  return `<section class="screenplay">
    <header><span><i>${stampName(scene.index)}</i> ${e.title}</span><div><button data-action="scene-pause" aria-label="${scene.paused ? 'Resume' : 'Pause'} dialogue">${scene.paused ? 'Play' : 'Pause'}</button><button data-action="scene-skip">Skip ››</button></div></header>
    <button data-action="scene-next" class="speech" aria-label="Next line">
    ${ui.face(cast)}<span aria-live="polite"><b>${name}</b>${line}</span><i>${finale ? action : 'Next'} ›</i>
    <u style="--read:${(scene.line + 1) / scene.lines.length}"></u></button>
    <footer>${prize ? '<strong>' + prize + ' unlocked</strong>' : ''}${tag}</footer></section>`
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
