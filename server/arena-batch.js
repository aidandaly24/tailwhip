import { arena } from './arena.js'
import { transaction } from './arena-store.js'

// Public race polls often arrive together. Combine up to eight in-flight
// updates for one room on this instance, still under one Postgres row lock.
// Other instances use that same lock. Never cache state past commit.
export async function syncBatch(store, requests, now) {
  const id = requests[0].room
  if (requests.some((m) => m.op !== 'sync' || m.room !== id)) throw Error('Mixed race updates')
  let loaded = false,
    dirty = false,
    current
  const view = {
    ...store,
    async room(key, read) {
      if (key !== id) return store.room(key, read)
      if (!loaded) {
        current = await store.room(key)
        loaded = true
      }
      return current
    },
    async save(r) {
      if (r.id !== id) return store.save(r)
      dirty = true
      current = r
    },
  }
  const replies = []
  for (const msg of requests) {
    const reply = await arena(view, msg, null, now)
    if (msg.gridKnown && reply.epoch && reply.epoch === msg.epoch) delete reply.grid
    replies.push(reply)
  }
  if (dirty) await store.save(current)
  return replies
}

export function poller(run = transaction, clock = Date.now) {
  const waiting = new Map()
  async function flush(id, queue) {
    // Keep the room's queue in place during the transaction. This also stops
    // waiters from occupying every Postgres connection with the same lock.
    const group = queue.splice(0, 8)
    try {
      const results = await run((store) =>
        syncBatch(
          store,
          group.map((x) => x.msg),
          clock(),
        ),
      )
      group.forEach((x, i) => x.resolve(results[i]))
    } catch (e) {
      group.forEach((x) => x.reject(e))
    } finally {
      if (!queue.length) waiting.delete(id)
      else void flush(id, queue)
    }
  }
  return (msg) =>
    new Promise((resolve, reject) => {
      let queue = waiting.get(msg.room)
      if (!queue) {
        if (waiting.size >= 512) return reject(Error('Busy'))
        queue = []
        waiting.set(msg.room, queue)
        setTimeout(() => flush(msg.room, queue), 6)
      }
      if (queue.length >= 24) return reject(Error('Busy'))
      queue.push({ msg, resolve, reject })
    })
}
export const racePoll = poller()
