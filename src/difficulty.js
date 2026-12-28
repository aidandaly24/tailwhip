// IDs are persisted in cups and settings. Never use menu position as a save key.
// Column 3 has always been Time Trial, and the legacy Alpine bests have three slots.
export const rivals = [
  { id: 0, name: 'Rookie', column: 0, skill: 0, pace: 28.4, error: 0.43, cut: 0.38, dodge: 0 },
  { id: 1, name: 'Sport', column: 1, skill: 1, pace: 35.1, error: 0.205, cut: 0.95, dodge: 0.17 },
  { id: 3, name: 'Turbo', column: 4, skill: 1.5, pace: 37.9, error: 0.135, cut: 1.16, dodge: 0.31 },
  { id: 2, name: 'Pro', column: 2, skill: 2, pace: 40.8, error: 0.07, cut: 1.42, dodge: 0.47 },
  { id: 4, name: 'Elite', column: 5, skill: 2.55, pace: 43.5, error: 0.025, cut: 1.62, dodge: 0.64 },
]
export const recordTabs = [...rivals, { name: 'Trial', column: 3 }]
const byId = Object.fromEntries(rivals.map((r) => [r.id, r]))
export const difficulty = (id) => byId[id] || byId[1]
export const validLevel = (id) => Number.isInteger(id) && Object.hasOwn(byId, id)
