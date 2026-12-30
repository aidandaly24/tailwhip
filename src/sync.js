import { launchTables } from './launch-config.js'
import { saveChoice } from './save-choice.js'
import { decodeSave, cups, crew } from './career.js'
import { btn, panel, face } from './ui.js'

const key = 'tailwhipAccountV2'
const ownerKey = 'tailwhipLastProfile'
const clean = (s) => String(s || '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';')
function load() {
  try {
    localStorage.removeItem('motorCloudV1')
    const value = JSON.parse(localStorage.getItem(key))
    if (value?.account && value.payload && Number.isInteger(value.revision)) {
      decodeSave(value.payload)
      return value
    }
  } catch {}
  return null
}
function summary(payload, title) {
  const { career, active, character, looks } = decodeSave(payload)
  return (
    '<div class="profile-row">' +
    face(character, looks?.[character] || 0) +
    '<div><strong>' +
    title +
    '</strong><br>' +
    crew[character].name +
    ' · ' +
    career.races +
    (career.races === 1 ? ' race' : ' races') +
    ' · ' +
    career.xp +
    ' XP' +
    (active ? '<br>' + cups[active.id].name + ' · Round ' + (active.round + 1) + '/4' : '') +
    '</div></div>'
  )
}
const screens = {
  login: ['Sign in', 'Sign in'],
  signup: ['Create account', 'Create account'],
  verify: ['Check your email', 'Verify email'],
  forgot: ['Forgot password?', 'Send reset code'],
  reset: ['New password', 'Reset password'],
}
const errors = {
  email: 'Enter a valid email address.',
  password: 'Use 8–128 characters.',
  login: 'Incorrect email or password.',
  otp: 'Invalid or expired code. Request a new one and try again.',
  exists: 'Try signing in or reset your password.',
  session: 'Sign in again to continue syncing. Your progress is saved here.',
  changed: 'The account changed in another tab. Reload this page.',
  invalid: 'Check your details and try again.',
}
export function cloudSync(get, apply, idle, notify) {
  let link = load(),
    conflict = link?.conflict || null,
    busy = false,
    error = '',
    notice = '',
    timer,
    pending = false,
    retry = 0,
    retryAt = 0,
    // Read first on startup. A missing local save must never clear a good cloud save.
    deferred = !!link,
    last = 0,
    screen = 'login',
    requested = false,
    email = ''
  // Earlier builds asked on any difference, even a paint change. Recheck
  // those pending choices against a fresh account read once on upgrade.
  if (conflict && !priorAccount() && conflict.account === link.account) conflict = null
  function remember(remote) {
    if (!remote && link) {
      try {
        localStorage.setItem(ownerKey, link.account)
      } catch {}
    }
    link = remote
      ? {
          account: remote.account,
          localFixture: !!remote.localFixture,
          clubMember: remote.clubMember,
          email: remote.email,
          payload: remote.payload,
          revision: remote.revision,
          conflict,
        }
      : null
    try {
      if (link) {
        localStorage.setItem(key, JSON.stringify(link))
        localStorage.setItem(ownerKey, link.account)
      } else localStorage.removeItem(key)
    } catch {}
  }
  function priorAccount() {
    try {
      return localStorage.getItem(ownerKey)
    } catch {
      return null
    }
  }
  function retryLater(delay) {
    if (!link || conflict) return
    if (!retry) globalThis.raceHealth?.batch?.(['sync_retry'])
    retry = delay || Math.min(60000, (retry || 1500) * 2)
    retryAt = Date.now() + retry
    queue(retry)
  }
  function queue(ms = 550) {
    clearTimeout(timer)
    if (!link || conflict) return
    timer = setTimeout(() => run('refresh'), Math.max(ms, retryAt - Date.now()))
  }
  function accept(remote) {
    conflict = null
    remember(remote)
    if (remote.payload !== get()) apply(decodeSave(remote.payload))
  }
  function reset() {
    screen = 'login'
    email = notice = ''
    if (!link) error = ''
  }
  async function run(action) {
    if (busy) {
      if (action === 'refresh') pending = true
      return
    }
    if (action === 'retry') {
      if (!link || conflict) return
      if (retryAt > Date.now() && retry >= 60000) return
      retryAt = 0
      action = 'refresh'
    }
    if (action === 'refresh' && (!link || conflict || Date.now() < retryAt)) return
    const reported = error || notice
    const form = document.querySelector('#account-form')
    if (form?.elements.email) email = form.elements.email.value.trim()
    error = notice = ''
    if (action.startsWith('to')) {
      screen = action.slice(2)
      notify()
      return
    }
    if (action === 'local') {
      if (!conflict) return
      action = 'push'
    }
    if (action === 'remote' && !conflict) return
    const expected = action === 'push' ? conflict : link
    const privacy = ['request', 'cancel', 'status'].includes(action)
    if (privacy && !link) return
    if (action === 'request' && document.querySelector('#erase-confirm')?.value !== 'DELETE') {
      error = 'Type DELETE to request removal.'
      notify()
      return
    }
    const ownerAtStart = priorAccount()
    if (expected && ownerAtStart && ownerAtStart !== expected.account) {
      link = conflict = null
      error = errors.changed
      notify()
      return
    }
    const payload = get()
    const op = privacy
      ? 'privacy'
      : action === 'push' || (action === 'refresh' && !deferred && link.payload !== payload)
        ? 'write'
        : action === 'refresh' || action === 'remote'
          ? 'read'
          : action
    const sign = op === 'login' || op === 'verify'
    const auth = Object.hasOwn(screens, op) || op === 'resend'
    const password = form?.elements.password?.value,
      otp = form?.elements.otp?.value.trim()
    if (auth && op !== 'resend' && (!form || !form.reportValidity())) return
    busy = true
    clearTimeout(timer)
    const background = action === 'refresh'
    let repaint = !background || !!reported || link?.payload !== payload
    if (!background) notify()
    try {
      const response = await fetch('/api/save', {
        method: 'POST',
        keepalive: op === 'write',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Race-Sync': '1' },
        body: JSON.stringify({
          op,
          ...(privacy ? { choice: action, ...(action === 'request' ? { confirm: 'DELETE' } : {}) } : {}),
          ...(auth ? { email } : {}),
          ...(['signup', 'login', 'reset'].includes(op) ? { password } : {}),
          ...(['verify', 'reset'].includes(op) ? { otp } : {}),
          ...(sign || op === 'write' ? { payload } : {}),
          ...(expected ? { account: expected.account, revision: expected.revision } : {}),
        }),
        signal: AbortSignal.timeout(16000),
      })
      const remote = await response.json()
      const ownerNow = priorAccount()
      if (expected && ownerNow && ownerNow !== expected.account) {
        link = conflict = null
        error = errors.changed
        return
      }
      if (expected && !link) return
      if (response.status === 429) {
        if (action === 'refresh') retryLater(60000)
        error =
          remote.error === 'mail_limit'
            ? 'Email codes are temporarily unavailable. Sign in with a password, play as a guest, or try again later.'
            : 'Too many attempts. Wait a minute and try again.'
        return
      }
      if (response.status >= 500) throw Error()
      if (response.status === 401) {
        if (op === 'write' || op === 'read') globalThis.raceHealth?.batch?.(['sync_session'])
        retry = retryAt = 0
        conflict = null
        // A stale tab must never clear a newer account's cache.
        if (load()?.account === expected?.account) remember(null)
        else link = null
        deferred = false
        screen = 'login'
      }
      if (remote.error === 'verify') {
        screen = 'verify'
        notice = 'Verify your email to continue.'
        return
      }
      if (!response.ok && response.status !== 409) {
        if (Object.hasOwn(errors, remote.error)) {
          error = errors[remote.error]
          return
        }
        throw Error()
      }
      if (privacy) {
        requested = !!remote.requested
        screen = 'privacy'
        if (action === 'cancel') notice = 'Request cancelled. Your account is unchanged.'
        if (action === 'request') notice = 'Request received. Your account stays active until review.'
        return
      }
      if (op === 'logout') {
        retry = retryAt = 0
        deferred = false
        conflict = null
        remember(null)
        reset()
        notice = 'Signed out. Progress stays on this device.'
        return
      }
      if (op === 'signup' || op === 'resend') {
        screen = 'verify'
        if (op === 'resend') notice = 'New code requested.'
        return
      }
      if (op === 'forgot') {
        screen = 'reset'
        return
      }
      if (op === 'reset' || remote.verified) {
        screen = 'login'
        notice =
          op === 'reset'
            ? 'Password changed. Sign in with your new password.'
            : 'Email verified. Sign in to continue.'
        return
      }
      if (!remote.payload || !remote.account || !Number.isSafeInteger(remote.revision)) throw Error()
      if (!sign && remote.account !== expected?.account) throw Error()
      decodeSave(remote.payload)
      const outcomes = []
      if (retry && (op === 'write' || op === 'read')) outcomes.push('sync_back')
      if (op === 'write') outcomes.push(remote.conflict ? 'write_conflict' : 'write_ok')
      if (outcomes.length) globalThis.raceHealth?.batch?.(outcomes)
      last = Date.now()
      retry = retryAt = 0
      const local = get()
      if (local !== remote.payload || expected?.payload !== remote.payload) repaint = true
      const check = deferred
      deferred = false
      if (op === 'write' && !remote.conflict) {
        conflict = null
        remember(remote)
        if (local !== remote.payload) pending = true
      } else if (remote.payload === local) {
        conflict = null
        remember(remote)
      } else if (action === 'remote' && idle() && local === payload) {
        accept(remote)
      } else if (!idle()) {
        // Never replace a running race. Recheck the revision before uploading
        // its result, even if the player switches straight to another event.
        deferred = true
        if (sign) {
          conflict = remote
          remember(remote)
        }
      } else if (sign || remote.conflict || check || remote.revision !== expected.revision) {
        const owner = priorAccount()
        // A clean copy of this account can follow a later completed cup
        // even when the newer save intentionally clears its active round.
        const cleanRead = !sign && !remote.conflict && local === expected.payload
        const choice =
          sign && owner && owner !== remote.account
            ? 'ask'
            : cleanRead
              ? 'account'
              : saveChoice(local, remote.payload)
        if (choice === 'account') {
          accept(remote)
        } else {
          // Rebase on the latest revision. A concurrent write triggers another
          // comparison on 409, never an unconditional overwrite.
          conflict = choice === 'ask' ? remote : null
          if (conflict) globalThis.raceHealth?.batch?.(['sync_choice'])
          remember(remote)
          if (!conflict) pending = true
        }
      } else if (local !== expected.payload) pending = true
    } catch {
      if (action === 'refresh') retryLater()
      error = 'Couldn’t reach the account service. Your progress is still here. Please try again.'
    } finally {
      busy = false
      if (repaint || error || conflict || notice) notify()
      if (pending) {
        pending = false
        if (!deferred && (idle() || link?.payload !== get())) queue()
      }
    }
  }
  function ui() {
    const text = (action, title) =>
      '<button class="textbtn" data-action="cloud-' + action + '">' + title + '</button>'
    let title = 'Account',
      html = ''
    if (busy) html = '<p role="status">One moment…</p>'
    else if (conflict) {
      title = 'Choose a save'
      html =
        '<p>Each save may have progress the other one lacks. Choose which save to keep on both devices.</p>' +
        summary(conflict.payload, 'Account') +
        btn('cloud-remote', 'Use account save', 'cloud', true) +
        summary(get(), 'On this device') +
        btn('cloud-local', 'Use device save', 'retry') +
        text('logout', 'Sign out instead')
    } else if (link && screen === 'privacy') {
      title = 'Account deletion'
      html =
        '<p class="account-email">' +
        clean(link.email) +
        '</p>' +
        (requested
          ? '<p>Your request is waiting for review. You can cancel it here before processing.</p>' +
            btn('cloud-cancel', 'Cancel request', 'left')
          : '<p>Request permanent removal of your login, cloud save, online gear and ranking. This is reviewed by the game owner. Progress stored in this browser stays here.</p>' +
            '<label>Type DELETE to confirm<input id="erase-confirm" autocomplete="off" autocapitalize="characters" maxlength="6"></label>' +
            text('request', 'Request deletion')) +
        text('tologin', 'Back to account')
    } else if (link) {
      html =
        '<p class="account-email">' +
        clean(link.email) +
        '</p>' +
        summary(get(), link.payload === get() && !error ? 'Synced' : 'On this device') +
        '<p>Your progress saves automatically. Sign in with this email on another device to continue.</p>' +
        (error ? btn('cloud-retry', 'Try again', 'cloud', true) : '') +
        text('logout', 'Sign out') +
        (launchTables || link.localFixture ? text('status', 'Account deletion') : '')
    } else {
      const signup = screen === 'signup',
        verify = screen === 'verify',
        resetting = screen === 'reset',
        login = screen === 'login',
        coded = verify || resetting
      title = screens[screen][0]
      html =
        (coded
          ? '<p>' +
            (verify
              ? 'Enter the six-digit verification code sent to '
              : 'If an account exists, a six-digit reset code was sent to ') +
            '<strong class="account-email">' +
            clean(email) +
            '</strong>.</p>'
          : screen === 'forgot'
            ? '<p>Enter your account email to get a reset code.</p>'
            : signup
              ? summary(get(), 'Save this progress')
              : '<p>Race on any device with your drivers, XP and garage.</p>') +
        '<form id="account-form" data-op="' +
        screen +
        '">' +
        (!coded
          ? '<label>Email<input name="email" type="email" autocomplete="username" inputmode="email" autocapitalize="none" maxlength="254" placeholder="you@example.com" value="' +
            clean(email) +
            '" required></label>'
          : '<label>Verification code<input name="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="6" pattern="[0-9]{6}" placeholder="6 digits" required></label>') +
        (login || signup || resetting
          ? '<label>' +
            (resetting ? 'New password' : 'Password') +
            '<input name="password" type="password" autocomplete="' +
            (login ? 'current-password' : 'new-password') +
            '" placeholder="' +
            (login ? 'Password' : 'At least 8 characters') +
            '" minlength="8" maxlength="128" required></label>'
          : '') +
        btn('submit', screens[screen][1], 'play', true).replace('data-action="submit"', 'type="submit"') +
        '</form>' +
        (login
          ? '<div class="account-links">' +
            text('tosignup', 'Create account') +
            text('toforgot', 'Forgot password?') +
            '</div>'
          : (coded
              ? text(verify ? 'resend' : 'toforgot', verify ? 'Resend code' : 'Request another code')
              : '') + text('tologin', 'Back to sign in'))
    }
    return panel(
      title,
      '<div class="account-body">' +
        (error
          ? '<p class="sync-error" role="alert">' + error + '</p>'
          : notice
            ? '<p class="account-note" role="status">' + notice + '</p>'
            : '') +
        html +
        '<a class="account-privacy" href="/privacy" target="_blank" rel="noopener noreferrer">Privacy &amp; data</a>' +
        (!busy ? btn('home', link ? 'Done' : 'Play as guest', 'left') : '') +
        '</div>',
      'Tailwhip · ' + (link ? 'Driver profile' : 'Optional account'),
    )
  }
  // Poll only visible menus. Focus and reconnect don't require opening Account.
  function refreshVisible() {
    if (!document.hidden && idle() && link && !busy && (deferred || Date.now() - last >= 3000)) queue(100)
  }
  addEventListener('focus', refreshVisible)
  setInterval(refreshVisible, 30000)
  addEventListener('online', () => queue(10))
  addEventListener('storage', (e) => {
    if (!link || e.key !== key) return
    const next = load()
    if (next?.account !== link.account) {
      clearTimeout(timer)
      link = conflict = null
      error = errors.changed
      notify()
    } else if (next.revision > link.revision) {
      deferred = true
      if (idle()) queue(100)
    }
  })
  function flush() {
    if (link && !busy && !conflict && !deferred && link.payload !== get()) run('refresh')
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush()
    else if (idle()) queue(100)
  })
  addEventListener('pagehide', flush)
  return {
    ui,
    run,
    reset,
    get account() {
      return link?.account
    },
    get clubMember() {
      return link?.clubMember
    },
    get needsClubMember() {
      return !!link && !link.clubMember
    },
    get badge() {
      if (conflict) return 'Choose save'
      if (error && link) return 'Saved here'
      if (!link) return 'Sign in'
      return 'Account'
    },
    get status() {
      return conflict ? 'Choose a save' : link ? 'Account' : 'Sign in'
    },
    get alert() {
      return !!conflict || (!!error && !!link)
    },
    saved() {
      if (link && link.payload !== get()) queue()
    },
    resume() {
      if (link && (deferred || Date.now() - last > 3000)) queue(50)
    },
  }
}
