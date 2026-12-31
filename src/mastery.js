// Independent of handling and item odds. All upgrades are visual.
export const missions = [
  ['Thread the needle', 'clean', 2, 'Time 2 clean drift exits'],
  ['Deep bite', 'hits', 3, 'Hit 3 rivals'],
  ['Air mail', 'tricks', 2, 'Land 2 tricks'],
  ['Heat wave', 'slides', 8, 'Release 8 drift boosts'],
  ['Pond hopper', 'shortcuts', 1, 'Take a shortcut'],
  ['White streak', 'pads', 7, 'Hit 7 boost strips'],
  ['Wake rider', 'drafts', 2, 'Slipstream twice'],
  ['Full charge', 'uses', 10, 'Use 10 items'],
  ['Night flight', 'tricks', 3, 'Land 3 tricks'],
  ['King of the hill', 'podium', 1, 'Finish on the podium'],
  ['Catlike reflexes', 'clean', 3, 'Time 3 clean drift exits'],
  ['Catch the beat', 'pads', 5, 'Hit 5 boost strips'],
  ['Overtime', 'drafts', 3, 'Slipstream three times'],
  ['Speed trap', 'hits', 4, 'Hit 4 rivals'],
  ['Catwalk', 'clean', 4, 'Time 4 clean drift exits'],
  ['Victory lap', 'podium', 1, 'Finish on the podium'],
  ['Off the radar', 'shortcuts', 2, 'Take two shortcuts'],
]
export const colors = [
  '#ff6429',
  '#28c7ff',
  '#ffcf24',
  '#bc81ff',
  '#aeff52',
  '#ffdfe7',
  '#ff70c9',
  '#47ffe3',
  '#818dff',
  '#ffd266', '#ff947d', '#46eaff','#49dfd8','#61beff','#d6bbff','#ff905b','#ffdb68',
]
export const wings = [
  'Afterburn',
  'Hammerhead',
  'Flight deck',
  'Dragon fins',
  'Lily pad',
  'Snowdrift',
  'Coral reef',
  'Ion vane',
  'Nightfall',
  'Sunburst', 'Lucky paw', 'Soundwave','Twin tusks','Blue light','Crescent','Silverback','Blackout',
]
const steps = [0, 125, 350, 680, 1100, 1650]
export const liveryXP = 2400
const champion = 'Champion livery'
export const rewards = (id) => [
  'Rookie',
  wings[id] + ' wing',
  'Racing scarf',
  'Victory routine',
  'Prism trim',
  'Prestige crown',
]
export function standing(xp = 0) {
  const level = steps.filter((t) => xp >= t).length
  const prestige = level === 6 ? 1 + Math.floor((xp - 1650) / 750) : 0
  const lo = prestige ? 1650 + (prestige - 1) * 750 : steps[level - 1],
    next = prestige ? lo + 750 : steps[level]
  return { level, prestige, xp, next, percent: Math.round((100 * (xp - lo)) / (next - lo)) }
}
export function awardMastery(next, car, rank) {
  const id = car.character,
    [title, key, target, goal] = missions[id]
  const n = key === 'podium' ? Number(rank <= 3 && !car.trial) : car.stats[key] || 0
  const met = n >= target
  const before = standing(next.mastery[id])
  const gain =
    60 +
    (!car.trial && rank <= 3 ? 20 : 0) +
    (met ? 65 : 0) +
    Math.min(30, (car.stats.clean || 0) * 5 + car.stats.tricks * 5 || 0)
  next.mastery[id] += gain
  const result = standing(next.mastery[id])
  const prizes = rewards(id).slice(before.level, result.level)
  if (result.prestige > 1 && result.prestige > before.prestige)
    prizes.push(result.prestige === 2 ? champion : 'Prestige ' + result.prestige)
  return { ...result, id, met, title, goal, n, target, gain, prizes }
}
export function masteryCard(m, name) {
  return (
    '<div class="pilot-level" style="--driver:' +
    colors[m.id] +
    '"><div><b>' +
    name +
    ' · LV ' +
    m.level +
    (m.prestige ? ' ★' + m.prestige : '') +
    '</b><span>+' +
    m.gain +
    ' mastery</span></div><i><em style="width:' +
    m.percent +
    '%"></em></i><small>' +
    (m.prizes.length
      ? 'Unlocked · ' + m.prizes.join(' and ')
      : m.met
        ? '✓ ' + m.title + ' · Challenge complete'
        : m.goal + ' · ' + m.n + '/' + m.target) +
    '</small></div>'
  )
}
// Outlined level badges remain readable on a phone, even before unlocking the item.
const emblems = [
  'M5 21V3m0 1 7-1 8 2v10l-8-2-7 1M12 3v10M5 9l7-1 8 2',
  'M2 7l10 2 10-2-1 4-9 2-9-2zM7 12v5m10-5v5M5 18h14',
  'M4 5q7 4 16 0v6q-8 4-16 0zM8 13l-4 7 6-1 3-6m0 2 3 5 4-2-4-5',
  'M7 4h10v6a5 5 0 0 1-10 0zM7 6H3q0 6 4 6m10-6h4q0 6-4 6m-5 3v5m-4 0h8',
  'M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6zM5 2v4M3 4h4',
  'M3 6l5 5 4-7 4 7 5-5-2 11H5zM6 20h12',
  'M3 5h9l-5 7h6L4 21l3-7H2l5-7H3zM15 5h7l-4 6h4l-8 8 2-6h-5z',
]
export function masteryPage(m, id, driver, equipped, inspect = m.prestige >= 2 ? 7 : m.level) {
  const [title, , , goal] = missions[id]
  const names = [...rewards(id), champion]
  const earned = m.prestige >= 2 ? 7 : m.level
  const locked = inspect > earned
  const next = m.prestige > 1 ? 'Prestige ' + (m.prestige + 1) : names[m.level]
  const badge = m.prestige ? 'Prestige ' + m.prestige : 'Level ' + m.level
  const hint = locked
    ? (inspect === 7 ? liveryXP : steps[inspect - 1]) - m.xp + ' mastery to unlock'
    : inspect === 1
      ? 'Base look'
      : inspect === 4
        ? 'Win a race to celebrate'
        : equipped
          ? inspect === 7
            ? 'Equipped · boost trails'
            : 'Equipped'
          : 'Unlocked'
  return `<div class="pit" style="--paint:${colors[id]}">
 <button class="pit-back" data-action="garage"><svg viewBox="0 0 20 20"><path d="M12 3l-7 7 7 7M5 10h14"/></svg>Garage</button>
 <span class="pit-spin">Drag to rotate</span>
 <section class="pit-sheet">
 <header><div><small>Driver mastery</small><h1>${driver}</h1></div><strong>${badge}</strong></header>
 <div class="pit-meter"><i style="width:${m.percent}%"></i></div>
 <div class="roadmap"><b>${m.xp} / ${m.next}</b><span>Next · ${next}</span></div>
 <nav aria-label="Preview mastery rewards">${names.map((name, i) => `<button data-action="inspect-${i + 1}" aria-label="${i === 6 ? 'Prestige 2' : 'Level ' + (i + 1)} · ${name}${i >= earned ? ' locked' : ''}" aria-pressed="${inspect === i + 1}" class="${i >= earned ? 'sealed' : ''}"><svg viewBox="0 0 24 24"><path d="${emblems[i]}"/></svg>${i === 6 ? 'P2' : 'LV ' + (i + 1)}</button>`).join('')}</nav>
 <div class="fitting" aria-live="polite"><div><small>${locked ? 'Preview · ' : ''}${hint}</small><h2>${names[inspect - 1]}</h2></div>
 <button data-action="dress-${id}" aria-label="${equipped ? 'Hide' : 'Wear'} earned mastery gear">${equipped ? 'Hide' : 'Wear'} gear</button></div>
 <footer><div><b>${title}</b><span>${goal} in one race</span></div><strong>+65</strong></footer>
 </section></div>`
}
