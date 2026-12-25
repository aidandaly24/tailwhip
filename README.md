# Tailwhip

[Play Tailwhip](https://racing.aidan-daly.com) in a WebGL 2 browser. Race against seven CPU drivers in Quick Race, enter a four-race Grand Prix or take a time trial against your best local ghost. Start a private room to race friends.

![Ember, Reef and Zippy racing on Alpine GP in Tailwhip](public/tailwhip-signature.jpg)

## Drive

| Action | Keyboard | Touch |
| --- | --- | --- |
| Launch boost | Hold W or ↑ from 2 through GO | Hold REV from 2 through GO |
| Accelerate | W or ↑ | Automatic |
| Steer | A and D or ← and → | Press the arrows or slide between them |
| Brake | S or ↓ | Brake |
| Side hop | Tap Space while steering at speed | Tap Drift while steering |
| Drift | Hold Space through a turn | Hold Drift through a turn |
| Air trick | Press Space after taking off from a ramp | Tap Drift in the air |
| Fire or defend | E or Shift | Tap or hold the item above Drift |
| Throw backward | Q | Swipe down on the item |
| Pause solo or open the online race menu | Esc | Pause icon |

Press the accelerator when **2** appears and hold through **GO** for a perfect start. If you rev on 3, release and try again. A press on 1 can still earn a shorter boost. Mobile auto-acceleration works even when you skip REV.

Steer into a bend and hold Drift. Keep steering to tighten the line, ease off to maintain the slide or steer against it to swing wider. The kart keeps its original drift direction when you countersteer. Watch the sparks and the three bars. Release on blue, orange or violet for progressively stronger boosts. Time a hop to clear a trap or break a seeker's line. Follow closely behind a moving kart to catch its slipstream. Orange strips accelerate the kart. Green arrows mark two faster routes per circuit. Follow AIR signs to an optional jump off the racing line on each circuit. Coconut Coast and Orbital Speedway also have a jump on the road.

## Race modes

Each race lasts three laps. Alpine GP has a rock gallery and rolling snowballs. Neon Harbor features a rainy waterfront and lifting bridges. Coconut Coast has a waterfall, jetty and breaking waves. Wildwood winds past tree roots, rolling logs and a cave. Orbital Speedway extends jump airtime. Volcano Run drops sections of roadway into an active lava field.

Quick Race and Grand Prix offer Easy, Sport and Pro. Each cup awards 15, 12, 10, 8, 6, 4, 2 and 1 points per race. The fourth race breaks ties. Resume an unfinished cup from Grand Prix. Time trials have no rivals or item pickups. Recordings sample the kart ten times a second for interpolated playback on this device.

## Garage and rewards

Ember and Reef start unlocked. The driver picker lets you preview locked characters. Speed, acceleration, grip and weight vary by driver. Suits, kart bodies, wheels, exhaust and paint are cosmetic. Finish races to earn XP, earn up to three stars per driver and complete daily, weekly and race challenges. Six more drivers unlock with XP. Land three tricks in one race to unlock Rook and win a cup to unlock Sol. After a race each newly unlocked driver gets a reveal. You can equip a driver immediately outside of championships and online rooms. The browser marks new drivers until you select them.

Garage → Looks remembers a separate choice for each driver. Signature and Classic come with the driver. Earn two stars to wear the alternate look or three to wear Gold. In solo races, finish in the top three for two stars and win for three. In time trials and rooms with friends, complete the race challenge for two and add five drift boosts for three. Stars earned before the update count. You can preview every look before earning it. These changes do not affect handling.

Selecting a driver triggers a wave. The menu theme starts with the first interaction and fades into race music at the grid. The engine climbs in pitch with the rev meter. The race theme speeds up on the last lap. Jump cheers only play when your kart launches off a ramp, with at least seven seconds between calls. Settings has independent Music and Jump cheers options plus a master sound switch.

Question marks start a randomized spin weighted by position. A full slot holds your item until use. The fifteen powers are Nitro, Shield, Pulse, Zap, Comet, Seeker, Oil slick, Mine, Grapple, Giant, Magnet, Portal, Tail guard, Frost and Ricochet. Seeker, Zap, Ricochet and Frost can aim in either direction. Mines and oil always drop behind you. Hold Tail guard behind the kart to defend, then release to shoot. How to play lists all effects.

## Saving

The trophy opens Progress. Browser saves work without a login. Backup & transfer exports a snapshot and imports both GP2 and legacy APEX1 saves. Keep the existing storage keys when updating.

For optional cross-device saves, open **Cloud save** on the home screen, choose **Create cloud save** and copy the private key somewhere safe. On another device open **Cloud save**, paste the key and choose **Connect device**. Anyone with that key can use the profile. There is no email recovery. The game stores a hash of the random key as the save ID and uses an HttpOnly cookie to reconnect. A stale write asks which version to keep. Sync covers progress, records, garage selection and active solo cups. Ghost recordings, display settings and friend race history are local. Disconnect keeps a local copy.

## Private rooms

Select Race friends, copy the room link and send it to up to seven friends. Each player chooses a driver and votes. The host breaks a tie and can fill empty seats with CPUs. Finishers can follow another kart. Vote for the next course or rematch immediately. The championship tracks points through four races. The Friends tab keeps the most recent standings and best times from the last 48 shared races on this browser.

A private link is an invitation to anyone holding it. Seat keys are separate. The room closes when the host leaves. The server stores temporary room data in a separate table with an expiry time. Joins and changes to the starting grid check the current occupants under a per-room database lock. Expired rows are cleaned up when rooms open. WebSockets relay movement between drivers on the same function instance. Periodic HTTP snapshots cover cross-instance traffic and reconnects. Each client simulates its kart and reports times. The host simulates the CPU drivers. This is designed for casual competition between friends.

## Run locally

Use Node 22 or 24. Run `npm ci`, `npm run build` and `npm start`. Open [localhost:4173](http://localhost:4173). Rebuild after changing the source. The local server uses memory for rooms. Run `LOCAL_RACING_TEST=1 npm start` for disposable cloud save tests without a database.

For production, create a dedicated Postgres database named `racing_saves` and a restricted login named `racing_app`. Apply `tools/saves.sql` and `tools/rooms.sql` as the database owner. Set the server-only environment variable `RACING_DATABASE_URL` to the login’s Neon connection string. Deploy the Vercel functions and build with `npm run build` and output directory `dist`. Keep the connection string out of the client bundle and version control.

## Rendering

The Three.js WebGL renderer uses a filtered HDR environment, a directional light with shadow mapping, normal and roughness maps, contact shading, exponential fog, an alpine background and instanced track details. Planar reflections approximate the local tangent of the wet track. The shader blends those reflections with the surface using roughness and view angle. Distant scenery uses a panorama and crossed cutout trees. Materials use photographed maps or generated microtexture.

A jittered temporal pass reprojects depth and estimated kart translations, clamps history to a local color range, and rejects changes in depth. The velocity estimate drives limited motion blur. The final pass combines a low-resolution bloom buffer with the linear scene, ACES filmic tone mapping, vignette and sRGB output. These are raster techniques. Reflections and motion vectors are approximate, particularly on steep banks, spinning tires and objects that become visible between frames.

**High** uses all race effects. **Auto** adapts resolution to frame time. On touch devices it uses a single spatial edge filter with tone mapping, simplified shadows and no temporal processing, planar reflections or motion blur during races. **Fast** uses the lighter path at a lower resolution. The podium has its own resolution budget and shadows and never uses temporal blending or motion blur.

Run the [20-second device test](https://racing.aidan-daly.com/?benchmark=1) or open it in Settings. It runs eight karts on Alpine GP after the countdown and reports average FPS, median and 95th-percentile frame times, the percentage of frames over 25 ms, and the final drawing buffer size. Results stay on the device. Keep the tab visible. A resize or tab change restarts measurement. The test awards no XP and saves no records.

## Verify

- Run `KART_MATRIX=1 npm test` to add an eight-driver simulation at every difficulty on each course. Run `npm test` for physics, progress, cup, save migration, power-up and course tests.
- Start the local server in test mode and run `node qa/eight.mjs`, `node qa/join.mjs` and `node qa/relay.mjs` for championships, simultaneous seats and the bot relay.
- Install Playwright separately and set `CHROME` to the Chromium executable. Run `node qa/drive.cjs`, `node qa/crew.cjs --touch`, `node qa/cup.cjs`, `node qa/loading.cjs` and `node qa/cloud.cjs`. Use the local test database for disposable profiles.
- Run `node qa/launch.cjs` and `DESK=1 node qa/launch.cjs` for touch and keyboard launch timing, drift stages, release, menu music and jump cheers. Run `node qa/handling.cjs` for a repeatable Alpine GP comparison. It captures the grid, launch, drift entry, full steering after 1.5 seconds and exit after release.
- Run `node qa/roster.cjs` to check a returning Zippy player and the shared portrait sheet. Run `node qa/phone.cjs` for touch input, item aim, unlocks, podium and viewport changes. Run `node qa/performance.cjs` to test the normal browser loop and asset loading without QA mode. `node qa/mobile.cjs tuned` captures full-frame render counters, and `node qa/ceremony.cjs tuned` captures podium poses with the same three drivers. Replace `tuned` with `stock` when testing the earlier build.
- Run `node qa/looks.cjs` for look previews, gear changes, persistence and audio preferences. Run `node qa/motion.cjs` to capture a staged trick and podium using the game renderer and mixer. The script writes frames and stereo PCM to `/tmp/tailwhip-frames`. Use `node qa/portraits.cjs` to refresh the 40 portraits after changing driver meshes, then rebuild and update the portrait version.
- Run `node qa/pair.cjs` for two browser clients or add `--bots` for spectator switching. Run `node qa/preview.cjs` for link metadata and artwork.
- Run `node qa/capture.cjs beforeGP 1440 900 menu,race,turn 1`, then `node qa/capture.cjs newGP 1440 900 menu,race,turn 3` and `node qa/compare.mjs`. The comparison shows the basic lighting path and the full renderer on identical game geometry with seeded starting positions. Race overlays are hidden.

## Credits

- [Qwantani Late Afternoon](https://polyhaven.com/a/qwantani_late_afternoon) from Poly Haven, CC0.
- [Asphalt025B](https://ambientcg.com/view?id=Asphalt025B), [Grass004](https://ambientcg.com/view?id=Grass004) and [Rock030](https://ambientcg.com/view?id=Rock030) from ambientCG, CC0.
- Barlow, Barlow Condensed and Anton from Fontsource. The build includes their license files.
- Original procedural track, karts, drivers, signs and livery. Generated alpine panorama, spruce cutout and social preview art. Original generated engine, tire, boost, crowd, driver, impact and weather samples. Original menu theme, race instrumental and podium fanfare. The game audio is included in the public assets.
