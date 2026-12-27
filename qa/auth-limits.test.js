import test from 'node:test'
import assert from 'node:assert/strict'
import { attemptBudget, authLimited } from '../server/auth-limits.js'

test('only email authentication attempts use shared counters', async () => {
  for (const op of ['read', 'write', 'logout', 'arena']) {
    assert.equal(await authLimited(null, op), false)
  }
  for (const op of ['signup', 'forgot', 'resend']) assert.equal(attemptBudget(op), 4)
  for (const op of ['login', 'reset', 'verify']) assert.equal(attemptBudget(op), 12)
})

test('shared sign-in budgets separate actions, normalize email and send only hashed keys', async () => {
  const seen = []
  let attempts = 4
  const query = async (_, account, source, a, s) => {
    assert.match(account, /^[a-f0-9]{64}$/)
    assert.match(source, /^[a-f0-9]{64}$/)
    assert.equal(a, account)
    assert.equal(s, source)
    seen.push({ account, source })
    return [{ attempts }]
  }
  assert.equal(await authLimited(query, 'forgot', 'device1', ' A@Example.test '), false)
  attempts++
  assert.equal(await authLimited(query, 'forgot', 'device2', 'a@example.test'), true)
  assert.equal(await authLimited(query, 'login', 'device2', 'a@example.test'), false)
  assert.equal(seen[0].account, seen[1].account)
  assert.notEqual(seen[0].source, seen[1].source)
  assert.notEqual(seen[1].account, seen[2].account)
  assert.notEqual(seen[1].source, seen[2].source)
})
