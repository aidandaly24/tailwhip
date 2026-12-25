import { test } from 'node:test'
import assert from 'node:assert/strict'
import { benchmark, summary } from '../src/benchmark.js'
test('frame timing counts total elapsed time and tail latency', () => {
  assert.equal(summary([]), null)
  assert.deepEqual(summary([16, 32, 16, 16]), { fps: 50, median: 16, p95: 32, slow: 25 })
})
test('test excludes the countdown and restarts after a hidden tab', () => {
  const label = {}
  globalThis.document = { getElementById: () => label }
  try {
    const rate = benchmark()
    rate(10, 1, true)
    assert.equal(label.textContent, 'Warming up')
    rate(30, 0, true)
    rate(1000, 0, true)
    rate(1100, 0, false)
    for (let i = 0; i < 1000; i++) assert.equal(rate(5000 + i * 20, 0, true), undefined)
    assert.deepEqual(rate(25000, 0, true), { fps: 50, median: 20, p95: 20, slow: 0 })
  } finally {
    delete globalThis.document
  }
})
