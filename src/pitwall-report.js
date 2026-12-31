import {
  modes,
  networks,
  devices,
  settings,
  frameRates,
  loading,
  waiting,
  clientErrors,
  browsers,
  exceptions,
} from './diagnostics.js'

const labels = {
  quick: 'Quick Race',
  cup: 'Grand Prix',
  story: 'Story',
  trial: 'Time Trial',
  party: 'Solo Party',
  friends: 'Friends',
  public: 'Quick Play',
  ranked: 'Ranked',
  daily: 'Daily Cup',
  ios: 'iOS / iPadOS',
  android: 'Android',
  other: 'Desktop / other',
  auto: 'Auto',
  fast: 'Fast',
  high: 'High',
}
const tracks = [
  'Alpine GP',
  'Neon Harbor',
  'Coconut Coast',
  'Wildwood',
  'Orbital Speedway',
  'Volcano Run',
  'Lantern Pass',
  'Gearworks',
  'Midnight Reef',
  'Redrock Rally',
  'Aurora Fjord',
  'Sky Regatta',
]
const drivers = [
  'Ember',
  'Reef',
  'Zippy',
  'Cinder',
  'Pip',
  'Flurry',
  'Bubbles',
  'Orbit',
  'Rook',
  'Sol',
  'Miso',
  'Riff','Diesel','Rex','Duchess','Atlas','Zero',
]
const parties = [
  'Classic',
  'Hot Potato',
  'Bounty Hunt',
  'Chaos Director',
  'Relay Rush',
  'King of the Corner',
  'Risk It',
  'Photo Finish',
  'Double Trouble',
  'Tail Battle',
  'Hot Pursuit',
  'Highway Havoc',
  'Drag Racing',
]
const day = (ms) => new Date(ms).toISOString().slice(0, 10)
const dateText = (date) =>
  new Date(date + 'T00:00:00Z').toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  })
const sum = (values) => values.reduce((s, v) => s + v, 0)
const fmt = (n) => n.toLocaleString('en-US')
const rate = (n, d) => (d > 0 && n <= d ? Math.round((n / d) * 100) + '%' : '—')
const empty = (note) => '<p class="empty">' + note + '</p>'
const kpi = (name, value, detail) =>
  '<article><strong>' +
  name +
  '</strong><div class="num">' +
  value +
  '</div><small>' +
  detail +
  '</small></article>'
const box = (title, body, detail = '', full = false) =>
  '<article' +
  (full ? ' class="full"' : '') +
  '><h2>' +
  title +
  '</h2>' +
  body +
  (detail ? '<p class="note">' + detail + '</p>' : '') +
  '</article>'
const table = (names, rows, none = 'No samples in this period.') =>
  !rows.length
    ? empty(none)
    : '<div class="scroll' +
      (names.length > 3 ? ' collapse' : '') +
      '"><table><thead><tr>' +
      names.map((n) => '<th scope="col">' + n + '</th>').join('') +
      '</tr></thead><tbody>' +
      rows
        .map(
          (r) =>
            '<tr>' + r.map((v, i) => '<td data-label="' + names[i] + '">' + v + '</td>').join('') + '</tr>',
        )
        .join('') +
      '</tbody></table></div>'
const list = (rows) =>
  rows.map(([k, v]) => '<div class="row"><span>' + k + '</span><b>' + v + '</b></div>').join('')
const bars = (items, none = 'No races recorded yet.') => {
  const active = items.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1])
  return active.length
    ? active
        .map(
          ([name, n]) =>
            '<div class="track"><span>' +
            name +
            '</span><div><i style="width:' +
            (100 * n) / active[0][1] +
            '%"></i></div><b>' +
            fmt(n) +
            '</b></div>',
        )
        .join('')
    : empty(none)
}

export function reportData(data, period) {
  const now = Date.parse(data.at)
  const date = (i) => day(now - i * 86400000)
  const map = new Map(data.rows.map(([d, k, n]) => [d + ':' + k, Number.isSafeInteger(n) && n >= 0 ? n : 0]))
  const one = (i, k) => map.get(date(i) + ':' + k) || 0
  const days = Array.from({ length: period }, (_, i) => period - 1 - i)
  const cache = new Map()
  function count(k) {
    if (!cache.has(k)) cache.set(k, sum(days.map((i) => one(i, k))))
    return cache.get(k)
  }
  const starts = sum(modes.map((m) => count('start_' + m)))
  const finishes = sum(modes.map((m) => count('finish_' + m)))
  const errors = sum(clientErrors.map(count))
  // Only completed UTC days and the corresponding eligible first visits.
  function retention(age) {
    const complete = Array.from({ length: period }, (_, i) => i + 1)
    const eligible = sum(complete.map((i) => one(i + age, 'new_browser')))
    const returned = sum(complete.map((i) => one(i, 'day_' + age)))
    return [rate(returned, eligible), fmt(returned) + ' of ' + fmt(eligible) + ' eligible browsers']
  }
  return { date, one, days, count, starts, finishes, errors, retention }
}
// Compare the latest two UTC days so a midnight rollover cannot swallow a new
// error or make yesterday's reports look new. Ignore any historical backfill.
export function newFailures(previous, current) {
  if (!previous || !current) return 0
  const start = day(Date.parse(previous.at))
  const end = day(Date.parse(current.at))
  const signals = new Set([...clientErrors, 'save_failed', 'arena_failed'])
  const entries = (rows) => rows.filter(([date, key]) => date >= start && date <= end && signals.has(key))
  const before = new Map(entries(previous.rows).map(([date, key, n]) => [date + key, n]))
  return sum(entries(current.rows).map(([date, key, n]) => Math.max(0, n - (before.get(date + key) || 0))))
}

function percentile(hist, labels, p) {
  const n = sum(hist)
  if (!n) return '—'
  let target = Math.ceil(n * p)
  return labels[hist.findIndex((v) => (target -= v) <= 0)]
}
export function renderReport(data, period, tab) {
  const { date, days, count, one, starts, finishes, errors, retention } = reportData(data, period)
  const bucket = (k, edges) => Array.from({ length: edges.length + 1 }, (_, i) => count(k + '_' + i))
  const ranking = (prefix, names) => bars(names.map((name, i) => [name, count(prefix + i)]))
  const flags = []
  const service = count('arena_failed') + count('save_failed')
  if (service)
    flags.push(
      fmt(service) + ' server failure' + (service === 1 ? '' : 's') + ' recorded. Check the API logs.',
    )
  if (errors)
    flags.push(
      fmt(errors) +
        ' browser error report' +
        (errors === 1 ? '' : 's') +
        '.' +
        (tab === 'health' ? '' : ' See Reliability for details.'),
    )
  const issues = flags.length ? '<div class="flag">' + flags.join(' ') + '</div>' : ''
  const section = (kpis, contents) => ({
    issues,
    html:
      '<div class="grid kpis">' + kpis.join('') + '</div><div class="grid">' + contents.join('') + '</div>',
  })
  if (tab === 'online') {
    const buckets = ['<5s', '5–10s', '10–15s', '15–30s', '30–60s', '60s+']
    const waits = networks.map((m) => {
      const hist = bucket('wait_' + m, waiting)
      return [
        labels[m],
        count('queue_' + m),
        sum(hist),
        percentile(hist, buckets, 0.5),
        percentile(hist, buckets, 0.95),
        count('cancel_' + m),
        count('join_fail_' + m),
      ]
    })
    const publicKinds = ['ranked', 'public', 'daily']
    return section(
      [
        kpi('Ranked matches', fmt(count('matched_ranked')), 'With at least one finish'),
        kpi('Ranked finishes', fmt(count('classified_ranked')), 'Server-verified drivers'),
        kpi('Quick Play matches', fmt(count('matched_public')), 'With a human finish'),
        kpi('Daily finishes', fmt(count('classified_daily')), 'Server-verified drivers'),
      ],
      [
        box(
          'Time to grid',
          table(['Queue', 'Entered', 'Grid reached', 'Median', 'P95', 'Left', 'Failed'], waits),
          'Browser time from entering a lobby to seeing the starting grid. Friends includes host setup. Rematches in the same room skip the queue.',
          true,
        ),
        box(
          'Connections',
          table(
            ['Mode', 'Retrying', 'Recovered', 'Lost'],
            networks.map((k) => [labels[k], ...['retry', 'back', 'lost'].map((p) => count(p + '_' + k))]),
          ),
          'Each interruption counts once until recovery. Lost means the race connection could not recover.',
        ),
        box(
          'Server results',
          table(
            ['Mode', 'Matches', 'Finishers', 'No finish'],
            publicKinds.map((k) => [
              labels[k],
              ...['matched', 'classified', 'abandoned'].map((p) => count(p + '_' + k)),
            ]),
          ),
          'One settled room counts as one match if anyone finishes. Daily Cup runs are individual. Quick Play finish times come from clients.',
        ),
      ],
    )
  }
  if (tab === 'speed') {
    const fps = ['<20', '20–29', '30–44', '45–54', '55–84', '85+']
    const times = ['<2s', '2–4s', '4–8s', '8–15s', '15s+']
    const details = devices
      .flatMap((d) =>
        settings.map((q) => {
          const dist = bucket('fps_' + d + '_' + q, frameRates),
            n = sum(dist)
          const slow = count('slow_' + d + '_' + q)
          return { d, q, n, dist, slow }
        }),
      )
      .filter((x) => x.n)
    const total = sum(details.map((x) => x.n))
    const stable = sum(details.map((x) => sum(x.dist.slice(4))))
    const low = sum(details.map((x) => sum(x.dist.slice(0, 2))))
    const loads = devices.map((d) => bucket('load_' + d, loading))
    return section(
      [
        kpi('Timed starts', fmt(sum(loads.map(sum))), 'From navigation to ready'),
        kpi('Race samples', fmt(total), 'Visible gameplay'),
        kpi('55+ FPS', rate(stable, total), 'Share of race samples'),
        kpi('Below 30 FPS', rate(low, total), 'Share of race samples'),
      ],
      [
        box(
          'Race frame rate',
          table(
            ['Device', 'Preset', 'Samples', 'Typical FPS', 'Below 30', '55+ FPS', 'Stutter'],
            details.map((x) => [
              labels[x.d],
              labels[x.q],
              x.n,
              percentile(x.dist, fps, 0.5),
              rate(sum(x.dist.slice(0, 2)), x.n),
              rate(sum(x.dist.slice(4)), x.n),
              rate(x.slow, x.n),
            ]),
          ),
          'Median FPS range for each graphics setting. One sample per driver per race, up to 20 seconds. Stutter means at least 10% of frames took over 33 ms.',
          true,
        ),
        box(
          'Time to ready',
          table(
            ['Device', 'Samples', 'Median', 'P95'],
            devices.map((d, i) => [
              labels[d],
              sum(loads[i]),
              percentile(loads[i], times, 0.5),
              percentile(loads[i], times, 0.95),
            ]),
          ),
          'Includes downloading, graphics setup and the first menu frame.',
        ),
        box(
          'FPS distribution',
          bars(
            fps.map((label, i) => [label + ' FPS', sum(details.map((x) => x.dist[i]))]),
            'No timed races yet.',
          ),
          'Countdown, pause and hidden-tab time are excluded. Runs shorter than five seconds have no FPS sample.',
        ),
      ],
    )
  }
  if (tab === 'health') {
    const counts = (entries) => list(entries.map(([name, key]) => [name, fmt(count(key))]))
    const builds = Array.from(
      new Set(data.rows.map((row) => row[1]).filter((k) => /^fault_build_(?:[0-9a-f]{10}|unknown)$/.test(k))),
    )
    const sources = browsers
      .flatMap((b) => devices.map((d) => [b + ' · ' + labels[d], count('fault_' + b + '_' + d)]))
      .filter((x) => x[1] > 0)
    return section(
      [
        kpi('Browser signals', fmt(errors), 'Across error categories'),
        kpi('Save API failures', fmt(count('save_failed')), 'Caught service errors'),
        kpi('Multiplayer failures', fmt(count('arena_failed')), 'Caught service errors'),
        kpi(
          'Sentry',
          data.sentry ? 'Configured' : 'Off',
          data.sentry ? 'Delivery needs verification' : 'Game counters active',
        ),
      ],
      [
        box(
          'Client errors',
          counts([
            ['Startup', 'boot_error'],
            ['Game bundle', 'bundle_error'],
            ['JavaScript', 'game_error'],
            ['Unhandled promises', 'promise_error'],
            ['Graphics context lost', 'graphics_lost'],
            ['Graphics restored', 'graphics_back'],
          ]),
          'A signal can be recoverable. Each error category counts at most once per page load.',
        ),
        box(
          'Account sync',
          counts([
            ['Writes accepted', 'write_ok'],
            ['Revision conflicts', 'write_conflict'],
            ['Manual save choices', 'sync_choice'],
            ['Retries started', 'sync_retry'],
            ['Retries recovered', 'sync_back'],
            ['Session rejected', 'sync_session'],
          ]),
          'A conflict triggers a comparison of saves. It does not imply lost progress.',
        ),
        box(
          'Error sources',
          table(['Browser · device', 'Reports'], sources),
          'Only reports from builds with diagnostics detail include browser and device.',
        ),
        box(
          'Builds and exceptions',
          table(
            ['Build', 'Reports'],
            builds.map((k) => [k.slice(12), count(k)]).filter((r) => r[1]),
          ) + list(exceptions.map((n) => [n, count('fault_' + n)]).filter((x) => x[1])),
          'For a stack trace, look up Tailwhip diagnostic in the matching Vercel deployment logs.',
        ),
      ],
    )
  }
  const history = days.map((i) => [
    dateText(date(i)),
    sum(modes.map((m) => one(i, 'start_' + m))),
    sum(modes.map((m) => one(i, 'finish_' + m))),
    one(i, 'daily_browser'),
    one(i, 'ready'),
  ])
  const peak = Math.max(1, ...history.flatMap((r) => r.slice(1, 3)))
  const chart =
    starts || finishes
      ? '<div class="legend"><span><i></i>Starts</span><span><i></i>Finishes</span></div><div class="history" aria-hidden="true">' +
        history
          .map(
            ([date, s, f]) =>
              '<div class="day" title="' +
              date +
              ' · ' +
              s +
              ' starts · ' +
              f +
              ' finishes"><i style="height:' +
              (100 * s) / peak +
              '%"></i><i style="height:' +
              (100 * f) / peak +
              '%"></i></div>',
          )
          .join('') +
        '</div><div class="summary"><span>' +
        history[0][0] +
        '</span><span>Peak ' +
        fmt(peak) +
        '</span><span>' +
        history.at(-1)[0] +
        '</span></div>'
      : empty('Waiting for the first race with detailed diagnostics.')
  const day1 = retention(1),
    day7 = retention(7)
  return section(
    [
      kpi('Game loads', fmt(count('ready')), 'Reached the menu'),
      kpi('Race starts', fmt(starts), 'Driver attempts'),
      kpi('Finishes', fmt(finishes), 'Across all modes'),
      kpi('Finish rate', rate(finishes, starts), 'Finishes ÷ starts'),
    ],
    [
      box(
        'Race activity',
        chart +
          '<details><summary>Daily counts</summary>' +
          table(['UTC', 'Starts', 'Finishes', 'Browsers', 'Loads'], history.slice().reverse()) +
          '</details>',
        'Daily totals can cross midnight. Detailed stats begin with the monitoring update. Older game loads are included.',
        true,
      ),
      box(
        'Play by mode',
        table(
          ['Mode', 'Starts', 'Finishes', 'Rate'],
          modes
            .map((m) => [
              labels[m],
              count('start_' + m),
              count('finish_' + m),
              rate(count('finish_' + m), count('start_' + m)),
            ])
            .filter((x) => x[1] || x[2]),
        ),
        'Friends includes private party rooms. Driver attempts exclude practice and spectators.',
      ),
      box(
        'Returning browsers',
        list([
          ['Active today', fmt(one(0, 'daily_browser'))],
          ['First visits', fmt(count('new_browser'))],
          ['Loads with 2+ races', fmt(count('repeat_race'))],
          ['Day 1 return', day1[0]],
          ['Day 7 return', day7[0]],
        ]) +
          '<p class="note">Day 1 · ' +
          day1[1] +
          '<br>Day 7 · ' +
          day7[1] +
          '</p>',
        'Returns exactly 1 or 7 days after the first measured visit. Only completed UTC days count. Changing browser or clearing data counts as a new visit.',
      ),
      box('Most raced tracks', ranking('track_', tracks)),
      box('Drivers on the grid', ranking('driver_', drivers)),
      box('Party picks', ranking('party_', parties), 'Solo and private room starts by rule set.', true),
    ],
  )
}
