import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto'
import { mailHandler, message } from '../server/mail.js'

const now = Date.UTC(2027, 0, 1, 11, 40, 0)
const base = 'https://account.invalid/auth'
const data = {
  event_id: randomUUID(),
  event_type: 'send.otp',
  user: { email: 'qa@example.test', name: '<a>Guest</a>' },
  event_data: {
    otp_type: 'email-verification',
    otp_code: '042156',
    expires_at: new Date(now + 300000).toISOString(),
  },
}
const { publicKey, privateKey } = generateKeyPairSync('ed25519')
const key = { ...publicKey.export({ format: 'jwk' }), kid: randomUUID() }
const b64 = (x) => Buffer.from(x).toString('base64url')
function build(event = data, time = now, change = (x) => x) {
  const body = JSON.stringify(event, null, 2),
    header = b64(JSON.stringify({ alg: 'EdDSA', kid: key.kid }))
  const input = header + '.' + b64(time + '.' + b64(body))
  const signature = header + '..' + sign(null, Buffer.from(input), privateKey).toString('base64url')
  return new Request('https://www.playtailwhip.com/api/account-mail', {
    method: 'POST',
    body: change(body),
    headers: {
      'Neon-Better-Auth-Event-Type': 'send.otp',
      'Neon-Better-Auth-Event-Id': event.event_id,
      'Neon-Better-Auth-Timestamp': String(time),
      'Neon-Better-Auth-Signature-Kid': key.kid,
      'Neon-Better-Auth-Signature': signature,
    },
  })
}
function suite(status = 200, reason = '') {
  const sent = [],
    metrics = []
  const hook = mailHandler({
    base,
    key: 'fixture',
    clock: () => now,
    db: async (_sql, event) => metrics.push(event),
    request: async (url, options) => {
      if (url === base + '/.well-known/jwks.json') return Response.json({ keys: [key] })
      assert.equal(url, 'https://api.resend.com/emails')
      sent.push(options)
      return Response.json({ name: reason }, { status })
    },
  })
  return { hook, sent, metrics }
}
test('Verification, reset and sign-in templates preserve leading zeroes, never embed the player name', () => {
  for (const type of ['email-verification', 'forget-password', 'sign-in']) {
    const mail = message({ ...data, event_data: { ...data.event_data, otp_type: type } }, now)
    assert.match(mail.html, /042156/)
    assert.match(mail.text, /042156/)
    assert(!mail.html.includes('Guest'))
    assert(!mail.subject.includes('042156'))
    assert.deepEqual(mail.to, ['qa@example.test'])
  }
  assert.equal(message(data, now + 300001), null)
  assert.equal(message({ ...data, event_type: 'user.created' }, now), null)
  assert.equal(
    message({ ...data, event_data: { ...data.event_data, delivery_preference: 'sms' } }, now),
    null,
  )
})
test('Only a current authentic event can send a code. Provider retries use identical requests', async () => {
  const { hook, sent } = suite()
  assert.equal((await hook(build(data, now - 300001))).status, 401)
  assert.equal((await hook(build(data, now + 300001))).status, 401)
  assert.equal((await hook(build(data, now, (x) => x + ' '))).status, 401)
  assert.equal(sent.length, 0)
  assert.equal((await hook(build())).status, 204)
  assert.equal((await hook(build(data, now + 2000))).status, 204)
  assert.equal(sent.length, 2)
  assert.equal(sent[0].headers['Idempotency-Key'], sent[1].headers['Idempotency-Key'])
  assert.equal(sent[0].body, sent[1].body)
  assert.equal((await mailHandler({ base })(build())).status, 503)
})
test('Distinguish quota exhaustion from a temporary retry without logging an address or code', async () => {
  for (const [name, status, metric] of [
    ['daily_quota_exceeded', 422, 'daily_limit'],
    ['monthly_quota_exceeded', 422, 'monthly_limit'],
    ['rate_limit_exceeded', 503, 'delivery_failed'],
  ]) {
    const { hook, metrics } = suite(429, name)
    const response = await hook(build())
    assert.equal(response.status, status)
    assert.equal(await response.text(), '')
    assert.deepEqual(metrics, [metric])
  }
})
