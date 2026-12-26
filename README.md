# Tailwhip

[Play Tailwhip](https://racing.aidan-daly.com) in a WebGL 2 browser. Race against seven CPU drivers in Quick Race, enter a four-race Grand Prix or take a time trial against your best local ghost. Start a private room to race friends.

![Ember, Reef and Zippy racing on Alpine GP in Tailwhip](public/tailwhip-signature.jpg)

Try [Driving School](https://racing.aidan-daly.com/test-drive?school=1) for a rolling start on Alpine GP. Learn to time a gold drift exit, link two corners and block a Crownshot. Each drill has instant retries, three stars and a 65% speed option. The coach waits for your first input. Stars last for the session. Practice leaves race results, records and XP alone.

[See six phone screenshots](docs/rival-cup.jpg) · [Race balance and mobile rendering checks](docs/race-checks.md)

## Drive

| Action | Keyboard | Touch |
| --- | --- | --- |
| Launch boost | Rev with W or ↑ | Hold REV |
| Accelerate | W or ↑ | Automatic |
| Steer | A and D or ← and → | Buttons, Drag or Thumbstick |
| Brake | S or ↓ | Brake |
| Side hop | Tap Space while steering at speed | Tap Drift while steering |
| Drift | Hold Space through a turn | Hold Drift through a turn |
| Air trick | Press Space after taking off from a ramp | Tap Drift in the air |
| Fire or defend | E or Shift | Tap or hold the item above Drift |
| Swap two ready items | X | Tap the smaller item |
| Throw backward | Q | Swipe down on the item |
| Look behind | Hold R | Hold the mirror under Pause |
| Pause solo or open the online race menu | Esc | Pause icon |

On mobile, choose **Steering** in Settings or while paused. Buttons is the default. Press either arrow or slide between them. With Drag, touch the road and slide left or right. With Thumbstick, start anywhere in the lower-left area. The stick follows long swipes, so you can reverse direction without lifting. Lift to center. Your choice stays on this device.

Adjust Drag and Thumbstick sensitivity in Settings. Drift assist widens the clean exit window. On a standard gamepad steer with the left stick, drive with RT, brake with LT, drift or trick with A, fire with B, aim back with X, swap items with LB and look behind with Y. Vibration depends on browser and device support.

Time your revs during the countdown for a launch boost. Mobile auto-acceleration works even when you skip REV.

Steer into a bend and hold Drift. Keep steering to tighten the line, ease off to maintain the slide or steer against it to swing wider. The kart keeps its original drift direction when you countersteer. Watch the sparks and the three bars. Release on blue, orange or violet for progressively stronger boosts. On a real bend, watch for the gold clean exit window as you unwind the steering. Release during that window for an extra kick. A clean exit starts a 2.65-second window to link a clean drift in the opposite direction. Each switchback adds boost time up to a bonus of 0.35 seconds beyond a single clean exit. A crash breaks the chain. Time a hop to clear a trap or break a seeker's line. Follow closely behind a moving kart to catch its slipstream. Orange strips accelerate the kart. Green arrows mark two faster routes per circuit. Follow AIR signs to an optional jump off the racing line on each circuit. Coconut Coast, Orbital Speedway and Sky Regatta also have a jump on the road.

## Race modes

Each race lasts three laps. Alpine GP has a rock gallery and rolling snowballs. Neon Harbor features a rainy waterfront and lifting bridges. Coconut Coast has a waterfall, jetty and breaking waves. Wildwood winds past tree roots, rolling logs and a cave. Orbital Speedway extends jump airtime. Volcano Run drops sections of roadway into an active lava field.

Quick Race and Grand Prix offer Easy, Sport and Pro. Each cup awards 15, 12, 10, 8, 6, 4, 2 and 1 points per race. The fourth race breaks ties. Resume an unfinished cup from Grand Prix. Time trials have no rivals or item pickups. Recordings sample the kart ten times a second for interpolated playback on this device.

**Cup rivalries** start about 20 seconds into the opening race. Passes, items that actually hit and time spent racing side by side help pick an opponent. Watch their marker on the course and minimap. Beat them to the line to earn 25 extra XP. A late overtake can make them cover the inside in the next round, and they may try to return a hit. The matchup and its score travel with a saved cup. Championship points still depend on finishing position.

Later laps open new lines or change a hazard on every track. The arrow and distance show where to go. Green marks an opportunity and amber marks a hazard. On Alpine GP, watch for a mountain cut after the avalanche. Look for the raised drawbridge on Neon Harbor, the manta's wake on Midnight Reef and collapsing lanes on Sky Regatta and Volcano Run. The manta cue predicts the safe side at your arrival speed.

[Compare the previous and current builds side by side](docs/track-comparison.jpg). The first three rows show the same third-lap approaches on Midnight Reef, Neon Harbor and Volcano Run in Test Drive. The last row shows a timed drift release in the Alpine GP time trial with the same inputs.

### Unlock tracks and cups

Start with Alpine GP and the Summit Cup. Finish a track in Quick Race, Time Trial or Grand Prix to open the next one. Any finishing position counts. Each Grand Prix has four exclusive courses. Quick Race and Time Trial follow the same order across all twelve.

| Cup | Round 1 | Round 2 | Round 3 | Round 4 |
| --- | --- | --- | --- | --- |
| Summit | Alpine GP | Coconut Coast | Wildwood | Neon Harbor |
| Afterdark | Lantern Pass | Gearworks | Midnight Reef | Orbital Speedway |
| Horizon | Redrock Rally | Aurora Fjord | Sky Regatta | Volcano Run |

![Afterdark’s Lantern Pass, Gearworks and Midnight Reef above Horizon’s Redrock Rally, Aurora Fjord and Sky Regatta](public/grand-prix.jpg)

In Afterdark, dodge rolling festival drums, time your line through the piston presses and watch the drifting jellyfish on the dive into Midnight Reef. Horizon brings fast sandstone canyons, ice spikes that rise from the fjord and a high-altitude balloon slalom.

Finish in the top three **overall** in Summit Cup to open Afterdark Cup. A top-three finish in Afterdark opens Horizon Cup. Easy, Sport and Pro all count. Each locked entry shows its requirement. The podium lists new unlocks. After a standalone race you can jump straight into your new track.

Existing saves keep their unlocked tracks, best times, medals and points. Resuming an older cup puts you in the same round on the new schedule. Friends can vote for any circuit in a private room, regardless of solo progress. Private races still award XP and driver progress.

## Garage and rewards

![Sprint kart before and after, captured from the same front and rear camera positions on Alpine GP](docs/karts.jpg)

Choose a body in Garage. Sprint has a low wing, Aero adds vertical blades, Rally has four spotlights and wheel arches, and Formula carries a high rear wing. Braking lights up the rear strips. The exhaust rings match your boost color.

Ember and Reef start unlocked. The driver picker lets you preview drivers you can earn with XP. Speed, acceleration, grip and weight vary by driver. Suits, kart bodies, wheels, exhaust and paint are cosmetic. Finish races to earn XP, earn up to three stars per driver and complete daily, weekly and race challenges. Six more drivers unlock with XP. The last two mystery slots offer clues. Visit Progress → Challenges for hints. After a race each newly unlocked driver gets a reveal. You can equip a driver immediately outside of championships and online rooms. The browser marks new drivers until you select them.

Garage → Looks remembers a separate choice for each driver. Signature and Classic come with the driver. Earn two stars to wear the alternate look or three to wear Gold. In solo races, finish in the top three for two stars and win for three. In time trials and rooms with friends, complete the race challenge for two and add five drift boosts for three. Stars earned before the update count. You can preview every look before earning it. These changes do not affect handling.

Open **Garage → Mastery** to see the selected driver's challenge, mastery points and next reward. Tap a level to preview that driver’s wing, scarf, victory routine, animated trim or crown on the kart. Drag to turn the model. Locked previews stay in the garage. A level-up puts the new reward at the top of the results. Complete the challenge in one race for 65 extra points. After level 6, every 750 points adds a prestige rank. At **2,400 mastery points**, Prestige 2 unlocks the Champion livery. It adds foil highlights to the current paint and boost trails in the driver's color. Mastery gear can be hidden and has no effect on speed, grip or item odds.

[Compare the garage, projectile collision, Zap and Foxfire on mobile](docs/mastery-comparison.jpg). The three race comparisons use the same staged coordinates, camera and effect timing on Alpine GP.

Selecting a driver triggers a wave. The menu theme starts with the first interaction and fades into race music at the grid. The engine climbs in pitch with the rev meter. The race theme speeds up on the last lap. Jump cheers only play when your kart launches off a ramp, with at least seven seconds between calls. Settings has independent Music and Jump cheers options plus a master sound switch.

Question marks start a randomized spin weighted by position. Double pickups can stock two different powers at once. The smaller icon shows what comes next. Hold a mine, oil slick or Tail guard to trail it behind the kart, then release to deploy it. Projectiles can collide in flight. Each driver has a signature power in addition to the standard pool. Ember can burn a pursuer with Foxfire and Zippy can take flight with Wingbeat. The sixteen standard powers are Nitro, Shield, Pulse, Zap, Comet, Seeker, Oil slick, Mine, Grapple, Giant, Magnet, Portal, Tail guard, Frost, Ricochet and Crownshot. Seeker, Zap, Ricochet and Frost can aim in either direction. Mines and oil always drop behind you. Hold Tail guard behind the kart to defend, then release to shoot. How to play lists all effects.

Crownshot targets the leader when fired, even a lap away. Watch the gold bar and tap Drift or Space just before impact, or use a shield or Tail guard. There’s a 14-second cooldown. A big gap also makes speed and distance items more common. Giant flattens karts, Oil sends the rear wheels sliding, and Frost traps the driver in ice.

To earn a **Perfect block**, activate Shield or start holding Mine, Oil slick or Tail guard in the final 0.32 seconds before a hit. The defense absorbs the attack and gives you a boost. With two items ready you can swap first to save your offensive item. A held defense must be released or spent before you can swap again.

In [Test Drive](https://racing.aidan-daly.com/test-drive), pause a solo race and choose **Try a power-up**. Pick any item or send a Crownshot at yourself after the start to practice the timing. The picker is unavailable in time trials and friend rooms. Test Drive leaves saves untouched.

## Saving

Play as a guest to save progress in this browser automatically. Clearing site data removes local progress. The trophy opens Progress, where you can review challenges, cups, records and friend races.

To play on another device, choose **Sign in → Create account**, use an email and password, and enter the six-digit code from your email. Use **Forgot password?** to request a reset code. **Account** shows sync status and lets you sync immediately or sign out. Signing out keeps a copy on this browser.

Drivers, XP, records, garage choices and unfinished solo cups sync across devices. When saves differ at sign-in or two devices make competing changes, compare their XP, race counts and cups before choosing which to keep. Ghost recordings, settings, racing names and friend history stay local.

## Replays and friend challenges

A tight finish triggers a skippable slow-motion replay after collecting unlocks. Reduced motion disables auto-play. Race results can include your own finish, the leaders' photo finish, a driving highlight and a battle. Drift, comeback and hit awards appear when earned. While spectating, switch between chase, trackside and aerial views.

Pick a highlight to play, pause or scrub. Use **C** to cycle Flyby, Chase, Aerial and Trackside, **Space** to pause, the arrow keys to seek, **N** for the next moment and **Esc** to return. Tap the camera or press **P** for Replay Studio. Drag to orbit, zoom and save a PNG. Browsers with compatible WebCodecs encoders can render a silent 24 fps MP4 or WebM. The encoder loads on demand. The game draws each frame locally without the HUD or driver labels. Keep the tab visible during export. Use Save to download the file or Share on supported devices. Save favorite moments before leaving the results screen.

**Time trials** show the running gap to a personal best or a friend's ghost. Negative values mean you're ahead. Each lap has three sectors. The split under the clock compares the section you just drove. The results table highlights your fastest lap through each sector. Local ghosts keep exact split times. Older recordings and shared links use estimates from the racing line.

Finish a **Time trial** and select **Share ghost**. The short link works for 60 days and includes the course, time, racing name and ghost recording. If the service is unavailable, the game builds a longer link carrying a compact racing line. Friends can open either link without an account. Their personal best recording stays separate.

Choose **Race friends → Race clubs** and give the group a name. Share the club link once. Friends can use it to join the open room, host a new race or check the standings on another device. Anyone with the link can see racing names and times. Keep it within your group.

Standings include wins, points and course records from the most recent 200 club races with at least two human finishers. Sign in before racing to keep your entry across devices. Open the same club link on the second device. Guests keep a separate entry in each browser. Existing device-only clubs retain their local history. Create a new club for shared standings.

## Private rooms

Choose **Race friends**, pick a racing name and driver, then share the room link with up to seven friends. Guests get the same name prompt. Leave the field blank to get a name based on your driver. Your browser remembers it for the next race. Account emails stay private.

Vote for a track. The host breaks ties and can fill empty seats with CPUs. After finishing, follow another kart or check **This race** for times and points. Switch to **Championship** to see the four-race standings. The host can start a rematch or reopen voting. **Progress → Friends** keeps recent standings and best times from up to 48 shared races on this browser.

A private link is an invitation to anyone holding it. Seat keys are separate. The room closes when the host leaves. The server stores temporary room data in a separate table with an expiry time. Joins and changes to the starting grid check the current occupants under a per-room database lock. Expired rows are cleaned up when rooms open. WebSockets relay movement between drivers on the same function instance. Periodic HTTP snapshots cover cross-instance traffic and reconnects. Each client simulates its kart and reports times. The host simulates the CPU drivers. This is designed for casual competition between friends.

## Run locally

Use Node 22 or 24. Run `npm ci`, `npm run build` and `npm start`. Open [localhost:4173](http://localhost:4173). Rebuild after changing the source. The local server uses memory for rooms. Guest play works without configuring accounts. Use the isolated account test below to exercise sync locally.

For production, create a dedicated Postgres database named `racing_saves` and a restricted login named `racing_app`. Apply `tools/saves.sql`, `tools/rooms.sql` and `docs/social.sql` as the database owner. Set the server-only environment variable `RACING_DATABASE_URL` to the login’s Neon connection string. Configure Neon Auth in a separate database (`tailwhip_auth`), enable email/password, require email OTP verification, and enable revoking sessions on password reset. Add the game origin to trusted domains. Set `NEON_AUTH_BASE_URL` to the provider’s branch auth endpoint on the server. Configure a transactional email sender for public traffic. Deploy the Vercel functions and build with `npm run build` and output directory `dist`. Keep the connection string out of the client bundle and version control.

## Rendering

The Three.js WebGL renderer uses a filtered HDR environment, a directional light with shadow mapping, normal and roughness maps, contact shading, exponential fog, an alpine background and instanced track details. Planar reflections approximate the local tangent of the wet track. The shader blends those reflections with the surface using roughness and view angle. Distant scenery uses a panorama and crossed cutout trees. Materials use photographed maps or generated microtexture.

A jittered temporal pass reprojects depth and estimated kart translations, clamps history to a local color range, and rejects changes in depth. The velocity estimate drives limited motion blur. The final pass combines a low-resolution bloom buffer with the linear scene, ACES filmic tone mapping, vignette and sRGB output. These are raster techniques. Reflections and motion vectors are approximate, particularly on steep banks, spinning tires and objects that become visible between frames.

**High** uses all race effects. **Auto** adapts resolution to frame time. On touch devices it uses a single spatial edge filter with tone mapping, simplified shadows and no temporal processing, planar reflections or motion blur during races. **Fast** uses the lighter path at a lower resolution. The podium has its own resolution budget and shadows and never uses temporal blending or motion blur.

Run the [20-second device test](https://racing.aidan-daly.com/?benchmark=1) or open it in Settings. It runs eight karts on Alpine GP after the countdown and reports average FPS, median and 95th-percentile frame times, the percentage of frames over 25 ms, and the final drawing buffer size. Results stay on the device. Keep the tab visible. A resize or tab change restarts measurement. The test awards no XP and saves no records.

## Verify

- Run `node qa/balance.mjs` for seeded simulations with finishing gaps, item use and wins by grid slot.
- Run `node qa/rival-cups.mjs` for all 18 cups with Rook and Sol, including 54 saved cup reloads and a frame check for each replay.
- For repeatable comparisons see [race balance and mobile rendering measurements](docs/race-checks.md).
- On a loopback test server, `node qa/social.mjs` checks club rounds and shared ghosts with in-memory storage. `node qa/season.cjs` exercises the UI. Set `PORTABLE=1` for device-only links. Run `node qa/pair.cjs --club` to test two devices joining via the club URL, finishing a race and checking points after leaving. Set `sharedTables` to false in `src/social-config.js` for a deployment without the social tables.
- Run `KART_MATRIX=1 npm test` to add an eight-driver simulation at every difficulty on each course. Run `npm test` for physics, progress, cup, save migration, power-up and course tests.
- Start the local server in test mode and run `node qa/eight.mjs`, `node qa/join.mjs` and `node qa/relay.mjs` for championships, simultaneous seats and the bot relay.
- Install Playwright separately and set `CHROME` to the Chromium executable. Run `node qa/drive.cjs`, `node qa/crew.cjs --touch`, `node qa/cup.cjs`, and `node qa/loading.cjs`.
- After building, run `node qa/cloud.cjs` for local account verification, password reset, session expiry and two-browser sync tests. It starts its own disposable server on port 4199 with a mock identity provider and in-memory saves. No real emails are sent.
- Run `node qa/launch.cjs` and `DESK=1 node qa/launch.cjs` for touch and keyboard launch timing, drift stages, release, menu music and jump cheers. Run `node qa/handling.cjs` for a repeatable Alpine GP comparison. It captures the grid, launch, drift entry, full steering after 1.5 seconds and exit after release.
- Run `node qa/progression.cjs` to check the solo unlock path, mystery slots, podium cutoffs and reward shortcuts. Run `node qa/roster.cjs` to check a returning Zippy player and the shared portrait sheet. Run `node qa/phone.cjs` for touch input, item aim, unlocks, podium and viewport changes. Run `node qa/performance.cjs` to test the normal browser loop and asset loading without QA mode. `node qa/mobile.cjs tuned` captures full-frame render counters, and `node qa/ceremony.cjs tuned` captures podium poses with the same three drivers. Replace `tuned` with `stock` when testing the earlier build.
- Run `node qa/steering.cjs` for mobile steering and simultaneous input. Run `node qa/powerups.cjs` for practice items, Crownshot warnings, squash and recovery.
- Run `node qa/school.cjs` to earn all nine stars with touch and keyboard, then inspect earned and locked liveries. Run `node qa/competition.cjs` to resume current and legacy cups, check the rival score, replay highlights and compare all nine sectors. Repeat with `REDUCED=1` to check reduced motion. Run `node qa/studio.cjs` to check camera controls, framing, export cancellation, photo and video downloads and a return to the original results. Set `CAPTURE_DIR` to an existing directory to keep the exports.
- Run `node qa/practice.cjs` to check that an unlocked test session leaves career saves and ghosts untouched. Capture the same views on two builds with `node qa/karts.cjs before` and `node qa/karts.cjs after`, then run `node qa/karts.cjs --compare before after` to refresh the garage image.
- Run `node qa/looks.cjs` for look previews, gear changes, persistence and audio preferences. Run `node qa/motion.cjs` to capture a staged trick and podium using the game renderer and mixer. The script writes frames and stereo PCM to `/tmp/tailwhip-frames`. Use `node qa/portraits.cjs` to refresh the 40 portraits after changing driver meshes, then rebuild and update the portrait version.
- Run `node qa/tour.cjs` to exercise the mastery viewer, locked previews, saved appearance, mobile layouts and rendering counters. Use `LIVE=1 node qa/tour.cjs` to let the real animation loop finish a replay, skip another and return to a race. Use `COMPARE=1 node qa/tour.cjs` to reproduce staged effects captures.
- Run `node qa/pair.cjs` for two browser clients or add `--bots` for spectator switching. Run `node qa/preview.cjs` for link metadata and artwork.
- Run `node qa/capture.cjs beforeGP 1440 900 menu,race,turn 1`, then `node qa/capture.cjs newGP 1440 900 menu,race,turn 3` and `node qa/compare.mjs`. The comparison shows the basic lighting path and the full renderer on identical game geometry with seeded starting positions. Race overlays are hidden.

## Credits

- [Qwantani Late Afternoon](https://polyhaven.com/a/qwantani_late_afternoon) from Poly Haven, CC0.
- [Asphalt025B](https://ambientcg.com/view?id=Asphalt025B), [Grass004](https://ambientcg.com/view?id=Grass004) and [Rock030](https://ambientcg.com/view?id=Rock030) from ambientCG, CC0.
- Barlow, Barlow Condensed and Anton from Fontsource. The build includes their license files.
- Replay Studio uses [Mediabunny 1.66.8](https://www.npmjs.com/package/mediabunny/v/1.66.8) for local video export. The build includes its [MPL 2.0 license](https://racing.aidan-daly.com/mediabunny-LICENSE.txt).
- Original procedural track, karts, drivers, signs and livery. Generated alpine panorama, spruce cutout and social preview art. Original generated engine, tire, boost, crowd, driver, impact and weather samples. Original menu theme, race instrumental and podium fanfare. The game audio is included in the public assets.
