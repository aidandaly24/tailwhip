import { decodeSave, cups, crew } from './career.js'
import { btn, panel } from './ui.js'

const key = 'motorCloudV1'
function load() {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
function describe(payload) {
  const { career, active, character } = decodeSave(payload)
  return (
    crew[character].name +
    ' · ' +
    career.races +
    ' races · ' +
    career.xp +
    ' XP' +
    (active ? '<br>' + cups[active.id].name + ' · ' + (active.round + 1) + '/4' : '')
  )
}
export function cloudSync(get, apply, idle, notify) {
  let link = load(),
    conflict = null,
    secret = '',
    busy = false,
    error = '',
    timer = 0,
    pending = false,
    last = 0
  function remember(remote) {
    link = remote ? { account: remote.account, payload: remote.payload, revision: remote.revision } : null
    try {
      if (link) localStorage.setItem(key, JSON.stringify(link))
      else localStorage.removeItem(key)
    } catch {}
  }
  function queue(ms = 550) {
    clearTimeout(timer)
    if (!link || conflict) return
    timer = setTimeout(() => run('refresh'), ms)
  }
  function accept(remote) {
    conflict = null
    remember(remote)
    if (remote.payload !== get()) apply(decodeSave(remote.payload))
  }
  async function run(action) {
    if (busy) {
      if (action === 'refresh') pending = true
      return
    }
    if (action === 'copy') {
      const field = document.querySelector('#cloudKey')
      field.focus()
      field.select()
      try {
        await navigator.clipboard.writeText(field.value)
        document.querySelector('#copyKey').textContent = 'Copied'
      } catch {}
      return
    }
    if (action === 'local') {
      if (!conflict) return
      remember(conflict)
      conflict = null
      action = 'push'
    }
    if (action === 'remote') {
      if (conflict) accept(conflict)
      notify()
      return
    }
    if (action === 'refresh' && (!link || conflict)) return
    const payload = get()
    const op =
      action === 'push' || (action === 'refresh' && link.payload !== payload)
        ? 'write'
        : action === 'refresh'
          ? 'read'
          : action
    const code = op === 'connect' ? document.querySelector('#cloudInput')?.value.trim() : undefined
    if (op === 'connect' && !/^[A-Za-z0-9_-]{32}$/.test(code || '')) {
      error = 'Paste the 32-character private key from your other device.'
      notify()
      return
    }
    const expected = link
    busy = true
    error = ''
    clearTimeout(timer)
    if (op !== 'read' && op !== 'write') notify()
    try {
      const response = await fetch('/api/save', {
        method: 'POST',
        keepalive: op === 'write',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Race-Sync': '1' },
        body: JSON.stringify({
          op,
          code,
          ...(op === 'create' || op === 'write' ? { payload } : {}),
          ...(op === 'write' ? { account: expected.account, revision: expected.revision } : {}),
        }),
        signal: AbortSignal.timeout(14000),
      })
      if (response.status === 401) {
        if (op !== 'connect') remember(null)
        error =
          op === 'connect'
            ? 'Key not found. Check the key and try again.'
            : 'Reconnect with your private key. Progress is still on this device.'
        return
      }
      if (response.status === 429) {
        error = 'Too many attempts. Try again in one minute.'
        return
      }
      if (!response.ok && response.status !== 409) throw Error()
      const remote = await response.json()
      last = Date.now()
      if (op === 'unlink') {
        remember(null)
        secret = ''
        conflict = null
        return
      }
      if (!remote.payload) {
        error = 'Profile changed. Reopen Cloud save.'
        return
      }
      decodeSave(remote.payload)
      if (remote.code) secret = remote.code
      if (op === 'create' || (op === 'write' && !remote.conflict)) {
        remember(remote)
        if (get() !== remote.payload) pending = true
      } else if (remote.payload === get()) {
        remember(remote)
        conflict = null
      } else if (op === 'connect' || remote.account !== expected?.account || remote.conflict) {
        conflict = remote
      } else if (get() === expected?.payload) {
        if (idle()) accept(remote)
        else if (remote.revision !== expected.revision) pending = true
      } else if (remote.revision !== expected.revision) conflict = remote
      else pending = true
    } catch {
      error = 'Cloud unavailable. Your local progress stays here. Retry when online.'
    } finally {
      busy = false
      notify()
      if (pending) {
        pending = false
        if (idle() || link?.payload !== get()) queue()
      }
    }
  }
  function ui() {
    let html = ''
    if (busy) html = '<p role="status">Syncing…</p>'
    else if (conflict) {
      html =
        '<p>These saves differ. Pick the one to keep on both devices. The other version will be replaced.</p><h3>On this device</h3><p>' +
        describe(get()) +
        '</p><h3>In the cloud</h3><p>' +
        describe(conflict.payload) +
        '</p>' +
        btn('cloud-remote', 'Use cloud save', 'play', true) +
        btn('cloud-local', 'Use this device', 'retry') +
        btn('cloud-unlink', 'Disconnect instead', 'left')
    } else if (link) {
      html =
        '<h3>' +
        describe(get()) +
        '</h3><p>' +
        (link.payload === get()
          ? 'Saved on this device and in the cloud.'
          : 'Local changes waiting to upload.') +
        '</p>' +
        (secret
          ? '<label for="cloudKey">Private key · anyone with it can access this save</label><input class="code" readonly id="cloudKey" value="' +
            secret +
            '"><button id="copyKey" class="textbtn" data-action="cloud-copy">Copy private key</button>'
          : btn('cloud-reveal', 'Show private key', 'copy', true)) +
        '<p>Open Cloud save on the other device and paste this key. Keep it somewhere private. There is no email recovery.</p>' +
        btn('cloud-refresh', 'Sync now', 'retry') +
        btn('cloud-unlink', 'Disconnect this device', 'left')
    } else {
      html =
        '<h3>On this device</h3><p>' +
        describe(get()) +
        '</p><p>Sync XP, drivers, your garage, records and unfinished cups. No account needed.</p>' +
        btn('cloud-create', 'Create cloud save', 'play', true) +
        '<h3>Playing on another device?</h3><p>Paste the private key from Cloud save on that device.</p><input class="code" id="cloudInput" aria-label="Private key" placeholder="Paste private key" type="password" autocapitalize="none" spellcheck="false" autocomplete="off" maxlength="64">' +
        btn('cloud-connect', 'Connect device', 'copy')
    }
    return panel(
      'Cloud save',
      (error ? '<p class="sync-error" role="status">' + error + '</p>' : '') +
        html +
        '<button class="textbtn" data-action="stats">View progress</button>' +
        btn('home', 'Done', 'left'),
      'Optional · Cross-device',
    )
  }
  addEventListener('online', () => queue(10))
  addEventListener('visibilitychange', () => {
    if (!document.hidden && idle()) queue(100)
  })
  addEventListener('pagehide', () => {
    if (link && !busy && !conflict && link.payload !== get()) run('refresh')
  })
  return {
    ui,
    run,
    reset() {
      secret = ''
    },
    get badge() {
      if (conflict || error) return 'Check sync'
      if (!link) return 'Cloud save'
      if (link.payload !== get()) return 'Sync pending'
      return last ? 'Synced' : 'Cloud save'
    },
    get status() {
      return conflict ? 'Choose a save' : error ? 'Check sync' : link ? 'Cloud save · Linked' : 'Cloud save'
    },
    get alert() {
      return !!conflict || !!error
    },
    saved() {
      if (link && link.payload !== get()) queue()
    },
    resume() {
      if (link && Date.now() - last > 20000) queue(50)
    },
  }
}
