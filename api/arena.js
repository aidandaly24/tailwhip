import { count } from '../server/launch.js'
import { neon } from '@neondatabase/serverless'
import { racePoll } from '../server/arena-batch.js'
import { arena } from '../server/arena.js'
import { transaction } from '../server/arena-store.js'
import { validKey } from '../src/weekly.js'
import { population } from '../server/presence.js'
const limits = new Map()
const db = process.env.RACING_DATABASE_URL ? neon(process.env.RACING_DATABASE_URL) : null

// Only the session-checked route in save.js can pass an account identity.
export async function dispatch(msg, account, req) {
  if (
    !msg ||
    !['presence', 'join', 'list', 'profile', 'season', 'day', 'opening', 'leave', 'watch', 'sync', 'report'].includes(
      msg.op,
    )
  )
    return { error: 'Invalid action.' }
  if (['sync', 'leave', 'watch', 'report'].includes(msg.op) && !validKey(msg.room))
    return { error: 'Invalid room.' }
  if (['sync', 'leave', 'join', 'report'].includes(msg.op) && !validKey(msg.token))
    return { error: 'Invalid seat.' }
  const ping = msg.op === 'presence'
  if (ping && (!validKey(msg.key) || Object.keys(msg).length !== 2)) return { error: 'Invalid presence.' }
  const limited = ['report', 'join'].includes(msg.op)
  const key = [
    req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress,
    ping ? 'presence' : limited,
    Math.floor(Date.now() / 60000),
  ].join('/')
  const n = (limits.get(key) || 0) + 1
  if (limits.size > 12000) limits.clear()
  limits.set(key, n)
  if (n > (ping ? 90 : limited ? 60 : 3600)) return { error: 'Too many requests. Please wait a minute.' }
  if (ping) {
    try { return await population(db, msg.key) }
    catch { return { error: 'Count unavailable.' } }
  }
  if (msg.op === 'sync' && Number.isSafeInteger(msg.epoch) && msg.epoch > 0) return racePoll(msg)
  return transaction((store) => arena(store, msg, account))
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Content-Type', 'application/json')
  const send = (code, data = {}) => {
    res.statusCode = code
    res.end(JSON.stringify(data))
  }
  const local = !process.env.VERCEL && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host)
  if (
    req.method !== 'POST' ||
    req.headers.origin !== (local ? 'http://' : 'https://') + req.headers.host ||
    req.headers['x-race-sync'] !== '1' ||
    !/^application\/json\b/i.test(req.headers['content-type'])
  )
    return send(403)
  if (+req.headers['content-length'] > 16384) return send(413)
  let msg
  try {
    msg = req.body
    if (msg == null) {
      msg = ''
      for await (const chunk of req) {
        msg += chunk
        if (msg.length > 16384) return send(413)
      }
    }
    if (typeof msg === 'string') msg = JSON.parse(msg)
  } catch {
    return send(400)
  }
  try {
    return send(200, await dispatch(msg, null, req))
  } catch {
    await count(db, 'arena_failed')
    return send(503, { error: 'Multiplayer is temporarily unavailable.' })
  }
}
