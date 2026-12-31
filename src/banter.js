import { crew } from './career.js'
const lines = [
  ['Get my good side!', 'Autographs after the race.', 'Is that my bumper?', 'I meant to do that.'],
  ['Ha! Look, no fins!', 'That one tickled.', 'Who’s in my wake?', 'Good thing I float.'],
  ['Fastest bee alive!', 'Buzz off!', 'Is there a bee behind me?', 'Still got both wings!'],
  ['Witness my triumph!', 'How dare you.', 'I demand more room!', 'My magnificent paint!'],
  ['I left you a present.', 'Oh! Was that yours?', 'Hi, friend!', 'Nobody saw that.'],
  ['Cold enough?', 'Have a nice slide!', 'Ears down!', 'On thin ice.'],
  ['Bubble delivery!', 'Pop!', 'We have company.', 'That was a close one.'],
  ['Position acquired.', 'Request denied.', 'Rear clearance critical.', 'Recalculating dignity.'],
  ['Try to keep up.', 'Saw that coming.', 'Right on my tail.', 'Feathers intact.'],
  ['Follow my lead!', 'I’ll take that.', 'A challenger!', 'Keep the mane dry!'],
  ['Pardon my paws.', 'Bad luck!', 'Who rang the bell?', 'Eight lives left.'],
  ['On the beat!', 'Skipped a beat?', 'I hear you.', 'That was the remix.'],
  ['Easy does it.', 'Sorry about the dent!', 'Need a tow?', 'That’ll buff out.'],
  ['Clear lane!', 'License, please.', 'I see you.', 'Dash cam was off.'],
  ['Make way!', 'A royal pardon.', 'Mind the cape.', 'A graceful exit.'],
  ['Still got it.', 'School’s in.', 'Watch the line!', 'I felt that one.'],
  ['Gone.', 'Missed.', 'Company.', 'Still here.'],
]
const duos = {
  '4,1': 'Reef! Don’t step on the round one.',
  '1,4': 'Pip, is that another mine?',
  '0,1': 'Eat my dust, fish stick!',
  '1,0': 'Nice tail, Ember. Mine’s faster.',
  '7,2': 'Zippy, check your brakes.',
  '2,7': 'Orbit, time THAT!',
  '9,8': 'Race you to the clouds!',
  '3,4': 'You owe me dinner, Pip.',
  '4,3': 'See you at the noodle shop!',
  '5,6': 'Last one in is a popsicle.',
  '6,5': 'Save me a snow cone!',
}
export function reactionLine(id, peer, event, rematch = false) {
  const other = crew[peer]
  if (event === 0 && rematch && other) return other.name + ', we’re even.'
  return (event === 0 && duos[id + ',' + peer]) || lines[id]?.[event] || ''
}

// Pose clocks are visual only. No dialogue decision can advance the race RNG.
export function banter(cars, now) {
  const me = cars[0]
  if (!me || me.trial || me.competitive || me.done) return
  for (const c of cars) {
    if (c.offline || c.done) continue
    if (c.emoteTime && c.local !== false) c.emoteTime = Math.max(0, c.emoteTime - 0.1)
    const freshPass = c.passAt && c.passAt !== c.lastQuip
    const blocked = c.stats.parries + c.stats.saves > (c.lastBlock || 0)
    const recovery = (c.hit || 0) < 0.02 && c.wasHit
    c.wasHit = (c.hit || 0) >= 0.02
    c.lastBlock = c.stats.parries + c.stats.saves
    c.lastQuip = c.passAt
    if (c.talkAfter > now && !blocked) continue
    let peer = c.passBy,
      actor = c,
      event = -1
    if (blocked) event = 1
    else if (freshPass && c.passAt > 0) event = 0
    else if (recovery) event = 3
    else if (c === me && freshPass && c.passAt < 0) {
      actor = cars.find((o) => o !== c && o.character === c.passBy) || c
      peer = c.character
      event = 0
    } else if (c === me && c.v > 17 && !c.drift && !c.stun) {
      const threat = cars.find(
        (o) =>
          o !== me &&
          !o.done &&
          !o.offline &&
          o.d < c.d &&
          c.d - o.d < 6 &&
          o.v - c.v > 4 &&
          Math.abs(o.x - c.x) < 2.2,
      )
      if (threat) {
        event = 2
        c.lookSide = threat.x < c.x ? 1 : -1
      } else if (c.nearShot && !c.incoming && !c.hit && !c.immune) event = 3
    }
    c.nearShot = c.incoming > 0 && c.incoming < 0.27
    if (event < 0) continue
    actor.emote = [2, 1, 3, 4][event]
    actor.emoteTime = 1.34
    actor.talkAfter = now + 4.6
    if (event === 1) actor.waveAt = now
    if (c !== me || me.nextCaption > now || now < 1.65) continue
    me.caption = {
      id: actor.character,
      until: now + 1.9,
      line: reactionLine(
        actor.character,
        peer,
        event,
        actor === me && c.rematchPeer === peer && peer != null,
      ),
    }
    me.nextCaption = now + (event === 2 ? 10 : 7.4)
  }
}
export function showBanter(ui, driver, time, container) {
  if (!container) return
  const line = driver?.caption
  container.hidden = !line || line.until < time || !!driver.mark || !!driver.incoming
  if (container.hidden || container.dataset.until === String(line.until)) return
  container.dataset.until = line.until
  container.innerHTML = ui.face(line.id) + '<span><b>' + crew[line.id].name + '</b>' + line.line + '</span>'
}
