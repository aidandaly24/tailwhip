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
  '#ffd266',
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
  'Sunburst',
]
const steps = [0, 125, 350, 680, 1100, 1650]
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
  if (result.prestige > 1 && result.prestige > before.prestige) prizes.push('Prestige ' + result.prestige)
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
export function masteryPage(m, id, driver, equipped) {
  const [title, , , goal] = missions[id]
  return (
    '<div class="pilot-level" style="--driver:' +
    colors[id] +
    '"><div><b>' +
    driver +
    ' · LV ' +
    m.level +
    '</b><span>' +
    m.xp +
    ' / ' +
    m.next +
    '</span></div><i><em style="width:' +
    m.percent +
    '%"></em></i><small>' +
    title +
    ' · ' +
    goal +
    ' in one race for +65</small></div><ol class="ladder">' +
    rewards(id)
      .slice(1)
      .map(
        (s, i) =>
          '<li class="' +
          (m.level >= i + 2 ? 'earned-part' : '') +
          '"><b>LV ' +
          (i + 2) +
          '</b><span>' +
          s +
          '</span><em>' +
          (m.level >= i + 2 ? '✓' : steps[i + 1]) +
          '</em></li>',
      )
      .join('') +
    '</ol><p>Prestige ' +
    m.prestige +
    ' · Earn another rank every 750 mastery after level 6. All rewards are cosmetic.</p><button class="pass" data-action="dress-' +
    id +
    '">' +
    (equipped ? 'Hide' : 'Show') +
    ' mastery gear</button>'
  )
}
