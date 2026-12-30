# Operating Tailwhip

Use [the development guide](development.md#production-setup) to set up the game. Keep account email, the optional database features and the game deployment independently reversible.

## Race schedule

December placements carry through Season 1, which ends February 1, 2027 at 00:00 UTC. The Ranked meetup runs January 1 from 20:00 to 21:00 UTC. It uses the regular Ranked queue. A solo player can keep practicing or switch to Quick Play after 30 seconds. Ranked never fills empty seats with CPUs. Only show an estimated wait after at least five recent matched grids.

Opening week runs from January 1 at 00:00 up to January 8 at 00:00 UTC. The server uses the green light to determine eligibility. One verified Daily Cup or Ranked finish unlocks the Founder’s wrap and badge. Finishing a Cup and winning a Ranked race each earn one point per UTC day, up to 14. The first driver to reach a tied score ranks higher. The cosmetic persists through a season reset.

## Before deployment

- Run `npm ci`, `npm test` and `npm run build`. Check a first race as a guest, new sign-in, an existing account on a second browser, loss of connectivity and a cloud-save conflict. Run the [browser checks](development.md#browser-checks) against the new build.
- Start a friend room and a public game on separate browsers. Exercise voting, warmup, chat, results and a rematch. Match two signed-in accounts in Ranked and check each profile after the finish.
- Keep a known-good deployment available. Verify the home page, privacy page, public queue, leaderboard and account screens on the canonical domain. Never send artificial traffic to production to test load.

### Isolated load check

Use an empty local PostgreSQL cluster with a development user named `load` able to create schemas in database `postgres`. Bind it to loopback on port 5438. The fixture refuses Vercel and `RACING_DATABASE_URL`. Each run uses a random schema and drops that schema afterward. The optional Postgres test client is separate from the hosted game’s dependencies.

```sh
npm install --no-save --package-lock=false pg
BASELINE=1 node qa/launch-load.mjs
node qa/launch-load.mjs
```

The harness simulates concurrent drivers, a 12-second gap, retries, catch-up inputs and settlement. It checks that every driver receives exactly one result. The baseline runs each poll independently with a full grid.

| Simulated drivers | Rooms | Calls | Race p95 with batching |
| ---: | ---: | ---: | ---: |
| 8 | 1 | 305 | 26.72 ms |
| 32 | 4 | 1,217 | 86.12 ms |
| 64 | 8 | 2,433 | 125.57 ms |
| 100 | 13 | 3,801 | 190.20 ms |

In the December 29 local run, all 204 drivers finished. At 100 drivers, measured race p95 fell from 308.87 ms, SQL statements from 8,289 to 2,179, and p95 race response size from 3,915 to 2,730 bytes. Results exclude internet latency, cold starts and cross-instance scheduling. Batching saves database work, while each browser poll remains a function invocation. At one poll per 220 ms, 100 continuously active racers could generate about 1.64 million polls per hour before network delays. Track [Vercel function usage](https://vercel.com/docs/functions/usage-and-pricing) and Neon compute, latency and lock waits.

## Optional database features

1. Apply [launch.sql](../tools/launch.sql) after [arena.sql](../tools/arena.sql) as the owner of the game database. This creates two empty tables and a partial standings index. The app role only needs SELECT, INSERT and UPDATE on the new tables.
2. Confirm that the app can insert and cancel a request in an isolated environment. Verify it still has no DELETE permission on player saves. Set `launchTables` in [launch-config.js](../src/launch-config.js) to true, rebuild and deploy. A false setting hides the related controls, disables health traffic and leaves the existing leaderboards functional without the index.
3. Check daily totals and the pending request count as the owner. Browser signals are optional, untrusted and never used for player rewards. Starts and finishes count attempts. Errors count once per category per page load. Provider retries can increment service counters more than once.

```sql
SELECT day, event, hits FROM tailwhip_totals
WHERE day >= (now() AT TIME ZONE 'UTC')::date - 7
ORDER BY day DESC, event;
SELECT count(*) AS pending, min(requested_at) AS oldest
FROM tailwhip_erasure_requests WHERE NOT cancelled;
```

### Active players

After the launch migration, apply [presence.sql](../tools/presence.sql) once as the owner. Only the presence table needs DELETE for lease cleanup. Keep the game role’s permissions on saves and authentication tables unchanged.

Visible game tabs check in every 20 seconds. Tabs with shared storage reuse the same short-lived random key. The server stores its digest and last check-in separately from accounts. A lease stops counting after 50 seconds and later requests remove expired rows in bounded batches. The number includes solo players, guests and yourself. Devices with separate storage count separately. It excludes CPU drivers, QA and test drives. The queue totals come from current human seats in the public match service.

If check-ins fail, the menu falls back to “Online” and racing continues. To roll back, redeploy the last working build. The presence table can remain in place.

### Owner dashboard

Set `TAILWHIP_METRICS_OWNER` to the verified owner email in the production server environment. Redeploy and sign in to the game on the same origin as `/pitwall`. The API requires a current session, matching account and verified email. Remove the variable and redeploy to disable access. No dashboard key belongs in the URL or client bundle.

- Race starts, finishes, track and driver choices, queue times, frame rates and reconnects use optional aggregate counters. The Settings switch, Global Privacy Control and Do Not Track stop browser diagnostics. Day-one and day-seven returns use dates stored locally and completed UTC days. A new device counts separately.
- Completed public matches and server failures use independent service counters. Compare attempts to attempts and server results to server results. Inspect the queue and race APIs if failures rise. An unavailable counter must never delay gameplay.
- Filter Vercel logs for `Tailwhip diagnostic`. Error samples carry a release prefix and up to six game file locations. To look up a minified frame, check out that exact release, run `npm ci`, then `TAILWHIP_LOCAL_MAPS=1 npm run build` and `node tools/trace.mjs game LINE COLUMN`. For boot errors, read the unbundled `public/boot.js`. Keep `.work/maps` private.
- Enable **Live checks** in Pit wall to check for new browser reports and save or multiplayer API failures every minute. The tab title shows the new count. Refresh clears that count. Closing the tab or losing access stops checks. A background tab may be throttled by the browser.
- For off-site browser error notifications, set an optional production `SENTRY_DSN` from a Sentry SaaS project and redeploy. The server limits forwarding to the first 25 reports per error category per UTC day. Configure the alert recipient in Sentry and verify a test issue and notification before depending on delivery. Leave the variable unset to keep reports in Tailwhip and its hosting logs. Monitor hosting, database and provider usage independently.

### Handling removal requests

Review the private queue regularly. A request stays pending until an operator processes it. Players can cancel before processing. Match the save identifier to exactly one verified Neon Auth identity using the same account derivation as [the account API](../api/save.js). Never use a public nickname as proof of identity. Derive the separate competition identifier using the same API. Keep identifiers and contact details out of issues and logs.

Before processing, recheck that the same request is pending, including its timestamp. Use the owner’s private administrative access to revoke sessions, remove the auth identity, and remove the matching cloud save, competitive profile and associated identifiable records. Check for outstanding active races to avoid recreating progress. Verify each removal before clearing the request. Retain any necessary abuse records separately. Escalate mismatches or partial failures for manual review. The browser cannot perform these operations. Local copies remain on the player’s device.

## Account email

The default is the shared Neon sender. [Neon’s webhook guide](https://neon.com/docs/auth/guides/webhooks) explains why enabling `send.otp` replaces the built-in sender. A failed custom delivery can still look successful at the login endpoint. There is no automatic handoff to Neon when Resend runs out.

1. Verify the sending domain in Resend. Create a sending-only key restricted to that domain. Save it as a sensitive server-side production variable named `RESEND_API_KEY` and redeploy. Never put it in client settings, commits, logs or support requests.
2. Warm the auth branch’s public signing keys. Test on a separate auth branch and controlled mailbox first. Confirm that unsigned, expired and altered requests fail, and that one verified event, including a retry, delivers a single message. Test signup and password reset end to end.
3. Subscribe only `send.otp` to `https://www.playtailwhip.com/api/account-mail` after successful delivery checks. Monitor the provider dashboard and [quota errors](https://resend.com/docs/api-reference/errors). If custom delivery fails, disable the event subscription first to restore the built-in sender, then remove the key and redeploy. Check a fresh code before announcing recovery.
4. To roll back server changes, restore the previous known-good deployment after disabling any hook that depends on the new code. Retain the additive schema and all pending requests.
