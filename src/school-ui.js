import { btn, panel, icon, touch, steeringChoices } from './ui.js'
import { lessons } from './school.js'
import { trickWindow } from './sim.js'

function stars(n) {
  return (
    '<div class="skill-stars" aria-label="' +
    n +
    ' of 3 stars">' +
    [1, 2, 3]
      .map(
        (i) =>
          '<i class="' +
          (i <= n ? 'lit' : '') +
          '"><svg viewBox="0 0 24 24"><path d="M12 1l3.4 6.9L23 9l-5.5 5.4 1.2 7.6-6.7-3.6L5.2 22l1.3-7.6L1 9l7.6-1.1Z"/></svg></i>',
      )
      .join('') +
    '</div>'
  )
}
export function schoolMenu(best, slow, s) {
  return panel(
    'Driving school',
    '<div class="school-list">' +
      lessons
        .map(
          (task, i) =>
            `<button data-action="lesson-${i}"><em>0${i + 1}</em><div><strong>${task.name}</strong><span>${task.goal}</span></div>${stars(best[i])}</button>`,
        )
        .join('') +
      '</div>' +
      paceToggle(slow) +
      (touch ? steeringChoices(s) : '') +
      '<p>Rolling starts on Alpine GP and Coconut Coast. Stars last for this session. Your races and records stay untouched.</p>' +
      btn('races', 'Back to races', 'left'),
    'Practice · ' + best.reduce((a, b) => a + b, 0) + ' / ' + lessons.length * 3 + ' stars',
  )
}
export function paceToggle(slow) {
  return (
    '<div class="lesson-speeds" role="group" aria-label="Practice speed">' +
    '<button data-action="slow-1" aria-pressed="' +
    slow +
    '">Slow motion · 65%</button>' +
    '<button data-action="slow-0" aria-pressed="' +
    !slow +
    '">Race speed</button></div>'
  )
}
export function coachPanel(run, slow) {
  return `<aside id="coach" class="${run.block || run.mix ? 'defense' : ''}">
    <small>0${run.id + 1} / 0${lessons.length} &nbsp; ${run.task.name}${slow ? ' · 65%' : ''}</small>
    <strong></strong><span></span></aside>
    <button id="retry-lesson" aria-label="Retry" data-action="restart">${icon('retry')}</button>`
}
function jumpCue(run, c, button) {
  if (!run.started) return 'Tap ' + button + ' to roll'
  if (c.trick) return 'Flip!'
  if (c.air && !trickWindow(c)) return 'Too late'
  if (c.heldDrift) return 'Release ' + button
  return c.air ? 'Tap ' + button + ' now!' : 'Wait for takeoff'
}

export function coach(run, c, steering, gamepad = false) {
  const el = document.getElementById('coach')
  if (!el) return
  const left = run.link && run.clean
  const stick = touch && steering !== 'buttons'
  const direction = touch ? (left ? 'left' : 'right') : left ? 'A' : 'D'
  const button = touch ? 'Drift' : 'Space'
  const turn = (stick ? 'Steer ' : 'Hold ') + direction + ' + ' + button
  const done = run.result
  const jumpKey = gamepad ? 'A' : button
  let title,
    detail = ''
  if (done) title = done.title
  else if (run.mix) {
    title = gamepad ? 'RB · Fuse' : touch ? 'Tap Fuse' : 'F · Fuse'
    detail = 'Use both items together. The same two items work in either order.'
  } else if (run.whip) {
    const turn = gamepad ? 'Right + A' : touch ? 'Right + Drift' : 'D + Space'
    const release = gamepad ? 'Left · release A' : touch ? 'Left · release Drift' : 'A · release Space'
    title = c.exitWindow ? release : c.drift ? 'Keep turning right' : turn
    detail = !run.started ? 'On gold, flick hard left and release the drift.' : ''
  } else if (run.jump) {
    title = jumpCue(run, c, jumpKey)
    if (!run.started) detail = 'Tap ' + jumpKey + ' again in the air to flip and boost on landing.'
  } else if (run.block) {
    title = run.started ? 'Crownshot' : touch ? 'Tap the small shield' : 'X · Swap to shield'
    if (!run.started) detail = 'Use the shield when the warning turns blue.'
  } else {
    title = c.exitWindow ? 'Release ' + button + '!' : c.drift ? 'Hold the turn' : turn
    if (!run.started)
      detail =
        (stick ? 'Start on the left side of the screen. ' : '') +
        (run.link ? 'Release on gold, then switch left.' : 'Release on gold for a clean exit.')
  }
  const heading = el.children[1],
    hint = el.children[2]
  if (heading.textContent !== title) heading.textContent = title
  if (hint.textContent !== detail) hint.textContent = detail
  el.classList.toggle('running', run.started)
  el.classList.toggle('gold', !!c.exitWindow || done?.stars === 3 || (run.jump && !!trickWindow(c)))
  el.hidden = !!(run.block && run.started && c.mark)
}
export function lessonResult(run, slow, attempts, best) {
  const { stars: earned, title, advice, speed } = run.result
  const timing = run.timing && earned >= 2 ? Math.round(run.timing * 1000) + ' ms into gold' : ''
  const next = run.id + 1
  const again = btn('restart', 'Retry', 'retry', earned < 3)
  const advance =
    next < lessons.length
      ? btn('lesson-' + next, 'Next · ' + lessons[next].name, 'play', earned === 3)
      : btn('school', 'Driving school', 'flag', earned === 3)
  return `<section class="practice-result"><article>
    <div class="skill-top"><span>0${run.id + 1} · ${run.task.name}</span>${stars(earned)}</div>
    <h2>${title}</h2><p>${advice}</p>
    <div class="skill-data"><span>Try ${attempts} · Best ${best}/3</span><span>${timing || (slow ? 'Slow motion' : 'Race speed')}</span><span>${speed} km/h</span></div>
    <div class="skill-nav">${earned === 3 ? advance + again : again + advance}</div>
    ${next < lessons.length ? '<button class="textbtn" data-action="school">Driving school</button>' : '<button class="textbtn" data-action="races">Back to races</button>'}
  </article></section>`
}
