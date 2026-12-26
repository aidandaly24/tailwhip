import test from 'node:test'
import assert from 'node:assert/strict'
import { framePacer } from '../src/pacing.js'
test('60 Hz target tolerates isolated stalls and high refresh', () => {
  const p = framePacer()
  for (let i = 0; i < 720; i++) assert.equal(p.sample(i % 31 ? 1 / 60 : 0.072, 1), 1)
  for (const t of [1 / 120, 1 / 90, 1 / 60, 0.24]) assert.equal(p.sample(t, 1), 1)
})
test('persistent missed frames reduce resolution within one sample window, with a floor', () => {
  const p = framePacer()
  let s = 1
  for (let i = 0; i < 24; i++) s = p.sample(i % 3 ? 1 / 60 : 1 / 30, s)
  assert.ok(s < 1 && s >= 0.85)
  for (let i = 0; i < 300; i++) s = p.sample(1 / 30, s)
  assert.equal(s, 0.62)
})
test('quality recovers gradually, discarding pressure across camera cuts', () => {
  const p = framePacer()
  for (let i = 0; i < 23; i++) assert.equal(p.sample(0.027, 0.8), 0.8)
  p.reset()
  let s = 0.8
  for (let i = 0; i < 167; i++) s = p.sample(1 / 60, s)
  assert.equal(s, 0.8)
  assert.ok(p.sample(1 / 60, s) > 0.8)
  for (let i = 0; i < 1400; i++) s = p.sample(1 / 60, s)
  assert.equal(s, 1)
})
