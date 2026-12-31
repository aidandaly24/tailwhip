# Developing Tailwhip

[Local setup](#local-setup) · [Project map](#project-map) · [Testing](#testing) · [Rendering](#rendering) · [Production setup](#production-setup)

## Local setup

Use Node.js 22 or 24. From the repository root, run the following commands.

```sh
npm ci
npm run build
npm start
```

Open [localhost:4173](http://localhost:4173), [Test Drive](http://localhost:4173/test-drive) or [Driving School](http://localhost:4173/test-drive?school=1) in a WebGL 2 browser. The server reads `dist/` directly. After a change, run `npm run build` in a second terminal and refresh the page. Set `QA_PORT` to change the server port.

Guest play works without an account. With no database configured the local server keeps rooms, ghost links, weekly rally totals and club standings in memory. Restarting the server clears those entries. Guest progress lives in the browser.

## Project map

| Area | Start here |
| --- | --- |
| Startup, menus and input | [main.js](../src/main.js), [ui.js](../src/ui.js), [steering.js](../src/steering.js), [feedback.js](../src/feedback.js) |
| Weekly rally and kart wraps | [weekly.js](../src/weekly.js), [weekly-client.js](../src/weekly-client.js), [weekly-ui.js](../src/weekly-ui.js), [regalia.js](../src/regalia.js), [API](../api/weekly.js) |
| Story and driver reactions | [story.js](../src/story.js), [trophy.js](../src/trophy.js), [banter.js](../src/banter.js), [grudge.js](../src/grudge.js) |
| Tail Battle | [Arena physics and CPU](../src/battle.js), [shared terrain](../src/battle-map.js), [Sunset Key](../src/sunset-key.js), [renderer](../src/battle-view.js), [HUD](../src/battle-hud.js), [room snapshots](../src/battle-wire.js) |
| Party play | [party.js](../src/party.js), [shared rules](../src/party-rules.js), [packet validation](../server/party.js) |
| Moves and switches | [lines.js](../src/lines.js), [fusion.js](../src/fusion.js), [switches.js](../src/switches.js), [flair.js](../src/flair.js) |
| Physics, drivers and items | [sim.js](../src/sim.js), [dynamics.js](../src/dynamics.js), [rivals.js](../src/rivals.js), [items.js](../src/items.js) |
| Suits and podium poses | [suit.js](../src/suit.js), [patches.js](../src/patches.js), [animation.js](../src/animation.js), [expressions.js](../src/expressions.js) |
| Tracks, models and rendering | [courses.js](../src/courses.js), [track.js](../src/track.js), [characters.js](../src/characters.js), [pipeline.js](../src/pipeline.js) |
| Progress, training and rivalries | [career.js](../src/career.js), [mastery.js](../src/mastery.js), [school.js](../src/school.js), [duel.js](../src/duel.js) |
| Ghosts, highlights and exports | [ghost.js](../src/ghost.js), [moments.js](../src/moments.js), [replay data](../src/moment-data.js), [replay.js](../src/replay.js), [studio.js](../src/studio.js), [clip-encoder.js](../src/clip-encoder.js) |
| Browser networking | [online.js](../src/online.js), [social.js](../src/social.js), [sync.js](../src/sync.js) |
| Public lobbies, ranked and Daily Cup | [Hub](../src/arena-ui.js), [client](../src/arena-client.js), [rules](../src/league.js), [API](../api/arena.js), [matchmaking and verification](../server/arena.js), [storage](../server/arena-store.js) |
| Rooms, clubs and accounts | [room.js](../api/room.js), [paddock.js](../api/paddock.js), [save.js](../api/save.js) |
| Build, server and assets | [build.mjs](../tools/build.mjs), [serve.mjs](../tools/serve.mjs), [public/](../public/), [credits](credits.md) |

The build copies the assets and font licenses, then bundles the game and the Replay Studio encoder separately with esbuild. The browser loads the encoder on demand.

## Testing

### Simulation

These checks run directly in Node.js without a server.

| Command | Coverage |
| --- | --- |
| `npm test` | Physics, progression, save migration, courses, items, animation and replays |
| `node --test qa/silhouette.test.js` | Suit colors, knee bends and boot contact on the podium, plus seated driver draw counts |
| `KART_MATRIX=1 npm test` | All standard tests plus eight drivers on every course at every difficulty |
| `node qa/balance.mjs --level=sport --seeds=3` | Finishing gaps, item use and wins by grid slot. Add `--json` for machine-readable results |
| `node qa/rival-cups.mjs` | 30 full cups with Rook and Sol, 90 saved cup reloads and a frame check for each replay |

See [race checks](race-checks.md) for the test conditions and measured results.

### Local multiplayer

Keep `npm start` running on port 4173. Run each command from another terminal with the default in-memory storage.

| Command | Coverage |
| --- | --- |
| `node qa/eight.mjs` | Room capacity, voting, grid lock, championships and rematches |
| `node qa/join.mjs` | Simultaneous joins |
| `node qa/relay.mjs` | HTTP snapshots, WebSocket relay and host-controlled bots |
| `node qa/social.mjs` | Club rounds, records and shared ghosts |

### Browser checks

The browser scripts use Playwright and Chromium. To install them locally without changing the manifest or lockfile, run the following commands.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
```

You can also set `CHROME` to an existing Chromium executable. With the local server running, run `node qa/preview.cjs` to check the home page, friend invites and replay links. The check disables JavaScript and verifies titles, descriptions, preview text and the actual 1200 × 630 image served to link readers.

For other checks, run each script from the repo root with Node.js, for example `node qa/drive.cjs`.

| Area | Scripts and options |
| --- | --- |
| First race and menus | `qa/drive.cjs`, `qa/crew.cjs --touch`, `qa/cup.cjs`, `qa/loading.cjs` |
| Controls and sound | `qa/launch.cjs` for touch, `DESK=1 node qa/launch.cjs` for keyboard, `qa/steering.cjs` for simultaneous inputs |
| Unlocks and customization | `qa/progression.cjs`, `qa/roster.cjs`, `qa/looks.cjs`, `qa/suits.cjs`, `qa/tour.cjs` for mastery and rewards |
| Weekly rally | `qa/weekly.cjs` checks two reward tiers, previews, equipment, reload and offline fallback. Use a local server with `RACING_DATABASE_URL` unset. |
| Practice | `qa/school.cjs` for all 18 stars and liveries, `qa/powerups.cjs` for items, `qa/practice.cjs` for save isolation |
| Rivals and highlights | `qa/competition.cjs` for saved cups, rivalry and all nine sectors. Repeat with `REDUCED=1` for reduced motion |
| Replay Studio | `qa/studio.cjs` for cameras, cancellation and photo and video downloads. Set `CAPTURE_DIR` to an existing folder to keep exports |
| Tail Battle | `qa/battle.test.js` covers weapons, terrain, CPU rounds and networking. `node qa/battle.cjs` exercises touch controls, spectating, a paired room and a rematch on the local server. |
| Private parties | `qa/party-room.cjs` cycles through all nine modes in one two-browser room and checks guest votes, results and unchanged career totals |
| Shared races | `qa/pair.cjs` with two clients, `--bots` for spectators or `--club` for a club rematch. `qa/season.cjs` covers clubs and ghosts. Set `PORTABLE=1` for device-only links |
| Mobile and performance | `qa/phone.cjs` for touch and viewport changes, `qa/performance.cjs` for asset loading and the normal animation loop |

Driver voices use a 14.4-second mono MP3 for each driver. The nine 1.6-second slots contain two jump calls, two passes, a laugh, two reactions to hits and two wins. `public/voices/pack.mp3` holds one pass per driver in crew order. This lets a full grid use two files. Time Trial and Driving School only load the selected driver. Run `MIX_ONLY=1 node qa/motion.cjs` to render a jump and victory with the browser mixer.

For account checks, run `node qa/cloud.cjs` after building. It starts a disposable server on port 4199 with a mock identity provider and in-memory saves. It covers verification, password resets, expired sessions, two-browser sync, offline retries, account switching and recovery from an older save prompt without sending email.

Run `node qa/story-sync.cjs` separately to alternate between desktop and mobile browser contexts on the same fixture. This checks that Story chapters, stars, XP and the Turbo and Elite records follow the account after signing in once on each device.

### Visual checks

- Run `node qa/handling.cjs` to capture the Alpine grid, launch, drift entry, held steering and release.
- Use `node qa/mobile.cjs tuned` and `node qa/ceremony.cjs tuned` for frame counters and podium poses. Use `stock` on the reference build.
- Run `LIVE=1 node qa/tour.cjs` for real-time replay transitions or `COMPARE=1 node qa/tour.cjs` for staged effects.
- Capture matching karts on two builds with `node qa/karts.cjs before` and `node qa/karts.cjs after`. Keep both sets of frames in `qa/`. Run `node qa/karts.cjs --compare before after` to refresh the [bodywork reference](qa/karts.jpg).
- For lighting, run `node qa/capture.cjs beforeGP 1440 900 menu,race,turn 1`, then `node qa/capture.cjs newGP 1440 900 menu,race,turn 3` and `node qa/compare.mjs`. Open the generated HTML to compare renders at matching positions.
- Run `node qa/motion.cjs` for a staged trick and podium. Frames and stereo PCM go to `/tmp/tailwhip-frames`. After changing the head meshes, run `node qa/portraits.cjs` to refresh all 40 portraits, update the portrait version and rebuild.

### Compatibility and multiplayer

- Difficulty IDs and record columns are stable save keys. Use [difficulty.js](../src/difficulty.js) for the menu order. Pro remains ID 2, and Trial remains column 3. Four-column records expand on the first Turbo or Elite time.
- Only classic private rooms award friend progress. Rivalry history is local and keyed by an opaque alias. A payback bonus requires two recorded times, and the payout runs once even if a delayed finish arrives over both transports.
- The party captain simulates all karts. Guest packets carry their own compressed controls, edge counters and vote. The captain sends a bounded snapshot to guests via WebSocket with HTTP fallback. Party modes have no ranked submissions. A dropped host ends the room.
- Moment links reuse the existing expiring ghost table. The API separates the types and validates the version, driver count, dimensions and numeric ranges. Links contain a chosen display name and 61 poses for at most four karts. Treat shared lines as unverified challenges. They cannot write career, championship, ghost or leaderboard records.
- Use `node qa/social.mjs` against a local server to exercise both link types and club records. The browser tests in `qa/school.cjs` and `qa/studio.cjs` cover mobile countersteering, item fusion and both video aspect ratios.

## Rendering

Seated drivers share jacket, sleeve and glove geometry. Each driver keeps a separate set of colors. The three podium spots and the Suit tab add flexible trousers and racing shoes. The Garage creates its standing driver on the first visit to Suit and reuses it across the roster. For each frame, the boots follow the floor while the body leans, then the legs bend through the ankles, knees and hips. The game skips these extra parts during a race.

The Three.js WebGL renderer uses a filtered HDR environment, a directional light with shadow mapping, normal and roughness maps, contact shading, exponential fog, an alpine background and instanced track details. Planar reflections approximate the local tangent of the wet track. The shader blends those reflections with the surface using roughness and view angle. Distant scenery uses a panorama and crossed cutout trees. Materials use photographed maps or generated microtexture.

A jittered temporal pass reprojects depth and estimated kart translations, clamps history to a local color range, and rejects changes in depth. The velocity estimate drives limited motion blur outside the kart bounds. The final pass combines a low-resolution bloom buffer with the linear scene, ACES filmic tone mapping, vignette and sRGB output. These are raster techniques. Reflections and motion vectors are approximate, particularly on steep banks, spinning tires and objects that become visible between frames.

**High** uses all race effects. **Auto** budgets up to 2.5 million pixels on desktop and 1.25 million on touch devices, capped at twice the CSS dimensions. On desktop, the first step for moderate load simplifies shadows and reflections and skips temporal effects at full resolution. Repeated frame misses can reduce resolution further. A stable 30 Hz cadence keeps a higher floor than a severe stall. The game restores resolution as frame times improve. On touch devices it uses a single spatial edge filter with tone mapping, simplified shadows and no temporal processing, planar reflections or motion blur during races. **Fast** uses the lighter path at a lower resolution. On devices with floating-point color buffers, both lighter paths use the scene depth and color to reflect visible scenery in the road. This skips a second render of the track. Offscreen objects are absent from these reflections. The podium has its own resolution budget and shadows and never uses temporal blending or motion blur.

Run the [20-second device test](https://www.playtailwhip.com/?benchmark=1) or open it in Settings. It runs eight karts on Alpine GP after the countdown and reports average FPS, median and 95th-percentile frame times, the percentage of frames over 25 ms, and the final drawing buffer size. Results stay on the device. Keep the tab visible. A resize or tab change restarts measurement. The test awards no XP and saves no records.

## Production setup

1. Create a dedicated Postgres database named `racing_saves` and a restricted login named `racing_app`. Review the grants in [saves.sql](../tools/saves.sql) before applying them. The script changes access to the database.
2. As the database owner, apply [saves.sql](../tools/saves.sql), [auth-limits.sql](../tools/auth-limits.sql), [rooms.sql](../tools/rooms.sql), [social.sql](../tools/social.sql), [weekly.sql](../tools/weekly.sql) and [arena.sql](../tools/arena.sql) in order on a fresh database. For a deployment without shared clubs and ghost storage, skip the social script and set `sharedTables` to `false` in [social-config.js](../src/social-config.js) before building.
3. Configure Neon Auth in a separate database, `tailwhip_auth`. Enable email and password sign-in, email code verification and session revocation on password reset. Trust the game origin and configure transactional email.
4. Set `RACING_DATABASE_URL` to the restricted login's Neon connection string and `NEON_AUTH_BASE_URL` to the branch auth endpoint. Keep both in the server environment and out of version control.
5. Deploy the Vercel functions with `npm run build` and output directory `dist`. [vercel.json](../vercel.json) defines the Test Drive route, asset caching and room function settings.

For the optional health counters and account-removal queue, follow the [release checklist](launch.md) before enabling them. Multiplayer works with the existing arena tables. You can keep Neon’s shared account emails or use the signed handler after verifying a custom sender.

### Account sync and sign-in limits

On an existing deployment, apply [auth-limits.sql](../tools/auth-limits.sql) as the owner of the racing database before deploying this version. The account endpoint uses the table for shared per-action limits on both email and network address. Only hashed keys, expiry times and counts are stored. Buckets last one minute. Later auth attempts prune expired rows in batches. Race traffic, session refresh and save writes skip the table.

The browser reads the account on startup and on return to the game. It checks visible home, stats and account screens every 30 seconds. Save writes use the last confirmed revision. A stale write triggers a comparison in [save-choice.js](../src/save-choice.js) so the game only advances the account automatically if progress is preserved. The player chooses when the saves diverge or when switching accounts with different progress. Network failures leave progress on the device and retry with backoff.

### Public multiplayer

Apply [arena.sql](../tools/arena.sql) as the owner on an existing racing database. The three new tables hold public rooms, competitive profiles and reports. An account-verified join and profile read go through the existing save endpoint so the session cookie remains scoped to that path. The public API accepts a random seat key for further updates. Only casual rooms appear in the browser.

The server serializes joins. Same-room race polls arriving on one instance within 6 ms can share a transaction, up to eight at a time. The database row stays locked until commit and the instance discards the batch afterward. Different instances use the same Postgres row lock. It advances a separate kart for every competitive driver from quantized controls at 120 Hz, caps simulation time to the race clock, and commits all ratings with the final standings. This verifies physical results. Automated driving and collusion remain possible. Casual positions and CPU karts still come from clients. The current public transport polls regional snapshots. Measure database latency, write volume and lock waits before scaling up.

Review reports in `tailwhip_reports` as the owner. The game login has insert-only access. No automatic bans are issued. Profile history keeps the last 30 competitive results and 20 rivals within a season. Room cleanup runs on joins.

Run `node --test qa/arena.test.js` for server rules and replay checks. With the local server running, run `node qa/arena.cjs` for a desktop and touch race. Run `node qa/ranked.cjs` for two local accounts with a temporary test provider. The test waits for the real race clock.

### How friend rooms work

A room link invites anyone who holds it. Each seat has a separate key. The database serializes joins and grid changes with a per-room lock. Room entries expire, and opening rooms cleans up expired data. WebSockets relay movement on the same function instance. HTTP snapshots cover other instances and reconnects.

Each client simulates its own kart and reports its time. The host simulates the CPU drivers. This model suits casual races between friends.

### How weekly rallies work

For an existing racing database, apply only [weekly.sql](../tools/weekly.sql). The table stores the UTC week, a hash of a random per-week key and the save's highest contribution. The key travels with the GP2 save. The API returns the player's contribution and the shared total. It does not need an account, a racing name or an extra request at startup.

The server accepts bounded, cumulative scores for the active week. It uses a monotonic upsert so retries and older saves cannot double-count or lower a score. Earlier weeks are read-only for late reward checks. Like friend races, the event trusts client-reported results and is for casual play.
