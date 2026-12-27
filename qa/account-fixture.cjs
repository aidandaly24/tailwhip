// Disposable local identity provider for browser tests only. No email or storage.
const http = require('node:http')
const { randomUUID, randomInt } = require('node:crypto')
const { spawn } = require('node:child_process')
module.exports = async function fixture() {
  const sessions = new Map()
  let user = null,
    otp
  const server = http.createServer(async (req, res) => {
    let raw = ''
    for await (const chunk of req) raw += chunk
    const data = JSON.parse(raw || '{}')
    const send = (status, payload) => {
      res.writeHead(status, { 'content-type': 'application/json' })
      res.end(JSON.stringify(payload))
    }
    const cookie = req.headers.cookie?.split('=')[1]
    const enter = () => {
      const id = randomUUID()
      sessions.set(id, user)
      res.setHeader(
        'Set-Cookie',
        '__Secure-neon-auth.session_token=' + id + '; HttpOnly; Max-Age=604800; Secure',
      )
      send(200, { user, token: id })
    }
    const issue = () => {
      otp = String(randomInt(100000, 999999))
    }
    switch (req.url) {
      case '/sign-up/email':
        user = { email: data.email, id: randomUUID(), emailVerified: false, password: data.password }
        issue()
        return send(200, { user })
      case '/email-otp/verify-email':
        if (!otp || data.otp !== otp || user.email !== data.email) return send(400, { code: 'INVALID_OTP' })
        user.emailVerified = true
        otp = null
        return enter()
      case '/email-otp/send-verification-otp':
      case '/forget-password/email-otp':
        if (user.email === data.email) issue()
        return send(200, { success: true })
      case '/email-otp/reset-password':
        if (!otp || data.otp !== otp || user.email !== data.email) return send(400, { code: 'INVALID_OTP' })
        user.password = data.password
        otp = null
        sessions.clear()
        return send(200, { success: true })
      case '/sign-in/email':
        if (user.email !== data.email || data.password !== user.password)
          return send(401, { code: 'INVALID_EMAIL_OR_PASSWORD' })
        if (!user.emailVerified) return send(403, { code: 'EMAIL_NOT_VERIFIED' })
        return enter()
      case '/get-session':
        return send(200, sessions.has(cookie) ? { user: sessions.get(cookie) } : null)
      case '/sign-out':
        sessions.delete(cookie)
        return send(200, { success: true })
      default:
        return send(404, {})
    }
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const base = 'http://localhost:' + (process.env.FIXTURE_PORT || 4199)
  const game = spawn(process.execPath, ['tools/serve.mjs'], {
    stdio: 'inherit',
    env: {
      ...process.env,
      RACING_DATABASE_URL: '',
      VERCEL: '',
      QA_PORT: process.env.FIXTURE_PORT || '4199',
      LOCAL_RACING_TEST: '1',
      NEON_AUTH_BASE_URL: 'http://127.0.0.1:' + server.address().port,
    },
  })
  for (let i = 0; i < 60; i++) {
    if (await fetch(base).catch(() => null)) break
    await new Promise((r) => setTimeout(r, 100))
  }
  return {
    base,
    code: () => otp,
    stop() {
      game.kill()
      server.close()
    },
  }
}
