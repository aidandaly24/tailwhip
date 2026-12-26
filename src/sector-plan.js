// The section of road that changes with each lap. Distances are in metres,
// clear of existing gates, hazards, boost strips and shortcut barriers.
export const sites = [
  { d: 470, name: 'Avalanche pass', cut: true },
  { d: 1129, name: 'Drawbridge', launch: true },
  { d: 1065, name: 'Surf tunnel' },
  { d: 130, name: 'Firefly trail' },
  { d: 1135, name: 'Ion sling' },
  { d: 125, name: 'Lava fissure', gap: true },
  { d: 110, name: 'Lantern rush' },
  { d: 875, name: 'Foundry locks', press: true },
  { d: 1185, name: 'Manta crossing', reef: true },
  { d: 135, name: 'Dust devil' },
  { d: 1475, name: 'Aurora slip' },
  { d: 135, name: 'Breakaway deck', gap: true },
]

export const cutStart = sites[0].d - 46,
  cutEnd = sites[0].d + 46
export const bridgeX = -2.98,
  bridgeWidth = 5.5,
  bridgeLength = 9
export const lipHeight = (lap) => (lap >= 2 ? 1.62 : lap >= 1 ? 1.04 : 0)
// The panel nearest the centre line lets go on the last lap as well.
export const gapInset = (lap) => (lap >= 2 ? 0 : 2.1)
export const gapSide = (id) => (id === 5 ? 1 : -1)
export const gapLength = 12
export const lapOf = (d, L) => (d < L ? 0 : d < 2 * L ? 1 : 2)
