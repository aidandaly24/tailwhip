import { createPublicKey, verify } from 'node:crypto'
import { count } from './launch.js'

const copy = {
  'email-verification': [
    'Verify your email',
    'Finish setting up your Tailwhip account. Enter this code in the game to save your progress across devices.',
  ],
  'forget-password': [
    'Reset your password',
    'Enter this code in Tailwhip to choose a new password. Your current password stays the same until you finish.',
  ],
  'sign-in': [
    'Sign in to Tailwhip',
    'Enter this code in the game to sign in and pick up where you left off.',
  ],
}
export function message(event, now = Date.now()) {
  const { otp_code: code, otp_type: type, expires_at, delivery_preference } = event.event_data || {}
  const to = event.user?.email
  const expires = Date.parse(expires_at)
  if (
    event.event_type !== 'send.otp' ||
    !Object.hasOwn(copy, type) ||
    (delivery_preference && delivery_preference !== 'email') ||
    typeof code !== 'string' ||
    !/^\d{6}$/.test(code) ||
    typeof to !== 'string' ||
    to.length > 254 ||
    !/^([^\s@,;<>]+)@([^\s@,;<>]+)\.[^\s@,;<>]+$/.test(to) ||
    !Number.isFinite(expires) ||
    expires <= now
  )
    return null
  const [title, explain] = copy[type]
  const until = 'Expires at ' + new Date(expires).toISOString().slice(11, 16) + ' UTC.'
  const note = 'Never share your code. If you didn’t request it, you can ignore this email.'
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;background:#edf1f7;color:#0c1831;font:16px Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">Your one-time Tailwhip code is inside. ${until}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" cellspacing="0" cellpadding="0" width="100%" style="max-width:500px;background:#ffffff;border-radius:18px;overflow:hidden">
<tr><td style="padding:22px 28px;background:#101934;border-bottom:5px solid #ff510d">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>
    <td style="color:#fff3ce;font:bold italic 25px Arial,sans-serif;letter-spacing:-1px">TAIL<span style="color:#ff6828">WHIP</span></td>
    <td width="48" align="right" style="color:#ffd04e;font:bold 24px Arial,sans-serif;letter-spacing:-2px">›››</td>
  </tr></table>
</td></tr>
<tr><td style="padding:30px 28px 24px">
<h1 style="font-size:28px;line-height:1.12;letter-spacing:-.9px;margin:0 0 14px">${title}</h1>
<p style="font-size:16px;line-height:1.5;color:#364462;margin:0 0 22px">${explain}</p>
<div style="text-align:center;padding:19px 0 16px;background:#fff3cf;border-radius:12px">
  <div style="font:bold 34px 'Courier New',monospace;letter-spacing:6px;color:#0d1732;padding-left:6px">${code}</div>
  <div style="margin-top:8px;font-size:14px;color:#69481a">${until}</div>
</div>
<p style="color:#56637a;margin:24px 0 0;font-size:14px;line-height:1.45">${note}</p>
</td></tr>
<tr><td style="padding:17px 28px;border-top:1px solid #e3e8f0;color:#56637a;font-size:13px">Tailwhip &nbsp;·&nbsp; <a style="color:#273f76" href="https://www.playtailwhip.com/">PlayTailwhip.com</a></td></tr>
</table></td></tr></table></body></html>`
  return {
    from: 'Tailwhip <accounts@playtailwhip.com>',
    to: [to],
    subject: title + ' · Tailwhip',
    text: [title, explain, code, until, note, 'PlayTailwhip.com'].join('\n\n'),
    html,
  }
}

// Neon signs the timestamp and unmodified request bytes as a detached JWS.
// Trust only Ed25519 signing keys from the configured authentication branch.
export function mailHandler({ base, key, db, request = fetch, clock = Date.now }) {
  let keys = [],
    loaded = -Infinity,
    flight
  async function lookup(kid) {
    const find = () =>
      keys.find((k) => k.kid === kid && k.kty === 'OKP' && k.crv === 'Ed25519' && (!k.use || k.use === 'sig'))
    const age = clock() - loaded
    if (age < 300000 && (find() || age < 5000)) return find()
    if (!flight)
      flight = (async () => {
        const res = await request(base.replace(/\/$/, '') + '/.well-known/jwks.json', {
          redirect: 'error',
          signal: AbortSignal.timeout(2100),
        })
        if (!res.ok) throw Error('Key service')
        const json = await res.json()
        if (!Array.isArray(json.keys)) throw Error('Key service')
        keys = json.keys
        loaded = clock()
      })().finally(() => {
        flight = null
      })
    await flight
    return find()
  }
  return async (req) => {
    const end = (status) => new Response(null, { status, headers: { 'cache-control': 'no-store' } })
    if (req.method !== 'POST') return end(405)
    if (!key || !base?.startsWith('https://')) return end(503)
    const get = (k) => req.headers.get('neon-better-auth-' + k)
    const ts = get('timestamp'),
      kid = get('signature-kid'),
      sig = get('signature')
    if (
      !/^\d{13}$/.test(ts) ||
      Math.abs(clock() - Number(ts)) > 300000 ||
      !kid ||
      kid.length > 128 ||
      !sig ||
      sig.length > 1024 ||
      !/^[-_a-zA-Z0-9]+\.\.[-_a-zA-Z0-9]+$/.test(sig)
    )
      return end(401)
    if (Number(req.headers.get('content-length')) > 32768) return end(413)
    const raw = Buffer.from(await req.arrayBuffer())
    if (raw.length > 32768) return end(413)
    const [header, , signature] = sig.split('.')
    let protectedHeader
    try {
      protectedHeader = JSON.parse(Buffer.from(header, 'base64url'))
    } catch {
      return end(401)
    }
    if (
      protectedHeader?.alg !== 'EdDSA' ||
      protectedHeader.kid !== kid ||
      protectedHeader.crit ||
      protectedHeader.b64 === false
    )
      return end(401)
    let jwk
    try {
      jwk = await lookup(kid)
    } catch {
      return end(503)
    }
    if (!jwk) return end(401)
    const payload = Buffer.from(ts + '.' + raw.toString('base64url')).toString('base64url')
    let event
    try {
      const publicKey = createPublicKey({ key: jwk, format: 'jwk' })
      if (!verify(null, Buffer.from(header + '.' + payload), publicKey, Buffer.from(signature, 'base64url')))
        return end(401)
      event = JSON.parse(raw)
    } catch {
      return end(401)
    }
    const id = event?.event_id
    if (
      typeof id !== 'string' ||
      !/^[\da-f-]{36}$/i.test(id) ||
      get('event-id') !== id ||
      get('event-type') !== 'send.otp'
    )
      return end(400)
    const mail = message(event, clock())
    if (!mail) return end(400)
    try {
      const res = await request('https://api.resend.com/emails', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(3200),
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + key,
          'Idempotency-Key': 'tailwhip-otp/' + id,
        },
        body: JSON.stringify(mail),
      })
      if (res.ok) {
        await count(db, 'code_sent')
        return end(204)
      }
      const reason = (await res.json().catch(() => null))?.name
      if (res.status === 429 && ['daily_quota_exceeded', 'monthly_quota_exceeded'].includes(reason)) {
        await count(db, reason.startsWith('daily') ? 'daily_limit' : 'monthly_limit')
        console.error('Tailwhip account email quota reached')
        return end(422)
      }
    } catch {}
    await count(db, 'delivery_failed')
    console.error('Tailwhip account email unavailable')
    return end(503)
  }
}
