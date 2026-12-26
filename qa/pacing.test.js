import test from 'node:test'
import assert from 'node:assert/strict'
import { framePacer } from '../src/pacing.js'
test('Auto recovers from sustained overload while ignoring a resume or a single shader stall', () => {
  const p = framePacer()
  for (let i = 0; i < 24; i++) {
    assert.equal(p.sample(0.24, 1), 1)
    for (let j = 0; j < 8; j++) assert.equal(p.sample(1 / 60, 1), 1)
  }
  for (let i = 0; i < 3; i++) assert.equal(p.sample(0.25, 1), 1)
  p.reset()
  let scale = 1
  for (const seconds of [0.25, 0.016, 0.25, 0.016, 0.028, 0.186, 0.25]) scale = p.sample(seconds, scale)
  assert.equal(scale, 0.8)
  for (let i = 0; i < 18; i++) scale = p.sample(0.25, scale)
  assert.equal(scale, 0.62)
  for (let i = 0; i < 290; i++) scale = p.sample(0.016, scale)
  assert(scale > 0.62)
})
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
