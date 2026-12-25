// Evaluate the press against the same countdown used by the HUD. In a room
// that clock comes from the shared start epoch, not the local frame count.
export function revGrid(car, remaining, pressed, dt) {
  if (car.launched) return
  if (!pressed) car.revAt = 0
  else if (!car.revAt && remaining > 0) car.revAt = remaining
  const target = !pressed ? 0 : car.revAt > 2 ? 1 : car.revAt > 1 ? 0.8 : 0.52
  car.rev = target + (car.rev - target) * Math.exp(-dt * (pressed ? 7.5 : 12))
  if (remaining > 0) return
  car.launched = true
  const grade = pressed && car.revAt <= 2 ? (car.revAt > 1 ? 2 : car.revAt > 0.18 ? 1 : 0) : 0
  car.startGrade = grade
  if (grade) {
    car.v = grade === 2 ? 5.2 : 2.6
    car.boost = grade === 2 ? 0.56 : 0.32
  }
  car.rev = 0
}
export function launchCue(c, count, touch) {
  const gas = touch ? 'REV' : 'W'
  if (count <= 0) return ['', 'Quick start', 'Perfect start'][c.startGrade]
  if (c.revAt > 2) return 'Too early · Release'
  if (c.revAt > 1) return 'Hold through GO'
  if (c.revAt) return 'Keep holding'
  if (count > 2) return 'Hold ' + gas + ' on 2'
  return 'Hold ' + gas + ' now'
}

// Alternate inside and outside lanes so a good launch opens a passing line.
// Both the simulation and the painted grid use the same spacing.
export const gridLane = (slot) => (slot % 2 ? 1 : -1) * (slot % 4 < 2 ? 3.55 : 1.05)
