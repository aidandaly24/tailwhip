<p align="center">
  <a href="https://www.playtailwhip.com"><img src="public/tailwhip-signature.jpg" width="100%" alt="Tailwhip — Ember drifts past Reef and Zippy on Alpine GP"></a>
</p>

<p align="center">
  <strong><a href="https://www.playtailwhip.com">Play Tailwhip</a></strong> &nbsp; · &nbsp;
  <a href="https://www.playtailwhip.com/test-drive?school=1">Driving School</a> &nbsp; · &nbsp;
  <a href="https://www.playtailwhip.com/test-drive">Test Drive</a>
</p>

**Tailwhip is a 3D kart racer for the browser.** Snap your tail to deflect a shot, follow a rival’s glowing drift line or set it on fire. Race across 12 circuits, from the snowbanks of Alpine GP to the collapsing roads of Volcano Run. Pick one of 17 drivers and race with a keyboard, touchscreen or gamepad. You can play as a guest. Each driver has a signature power, a way to celebrate a pass and a victory routine.

<p align="center">
  <img src="docs/screenshots/start.webp" width="48%" alt="Ember on the starting grid with the expanded driver roster">
  <img src="docs/screenshots/story.webp" width="48%" alt="World Tour islands with the Airstrip Cup off the main route">
</p>

## Pick your race

- **Story** — Follow a missing trophy across five islands and 25 voiced events. Start with karts, race through the docks to clear your name and dodge swinging axes at the castle. Each chapter unlocks a driver. If you already earned Miso, pick up at the docks.
- **[Tail Battle](https://www.playtailwhip.com/?party=battle)** — Protect three tails in Sunset Key. Cut across the bowl, take a jump over a mine or catch a rival with a returning boomerang. The last kart with a tail wins.
- **Party** — Choose one of [nine kart games](docs/how-to-play.md#party-races) or head to the After Hours garage. Tag a rival in Bounty Hunt, share the wheel in Relay Rush or vote on the next disaster in Chaos Director. Finish three different modes to unlock Riff.
- **[After Hours](docs/how-to-play.md#after-hours)** — Lose the patrol in Neon Quay, thread through traffic on Coast Express or time your launch on the runway. Drive solo or host a private room. The three cars stay in Story and Party.
- **Quick Race** — Take on seven CPU drivers. Choose Sport, Turbo or Pro. Open **All difficulties** for Rookie and Elite. Your selected pace and best times are saved separately.
- **Grand Prix** — Chase the podium across four races. Pass a rival late and they may guard the inside line next time.
- **Time Trial** — Find the sector costing you time, then send a friend your ghost to beat.
- **Quick Play** — Join a public grid as a guest, vote on a track and warm up while the grid fills. Watch an ongoing race to join the next round.
- **Ranked** — Match with two to eight human drivers. Complete five placement races, climb seven tiers and fight for the Top 100. If you’re still alone after 30 seconds, switch to Quick Play without losing a placement.
- **Daily Cup** — Chase the fastest verified three-lap time on today's circuit and earn a limited-time kart wrap.
- **Race friends** — Invite up to seven friends with one link. Vote on the track and keep score across rematches.

<p align="center">
  <img src="docs/screenshots/grand-prix.jpg" width="23%" alt="Chasing the pack on Alpine GP">
  <img src="docs/screenshots/driving-school.jpg" width="23%" alt="Gold drift exit cue in Driving School">
  <img src="docs/screenshots/replay-studio.jpg" width="23%" alt="Framing a photo in Replay Studio">
  <img src="docs/screenshots/garage.jpg" width="23%" alt="Ember trying on the Team suit in the Garage">
</p>

**Land a Tailwhip.** Hold a drift around a bend. When the gauge turns gold, flick hard in the opposite direction as you release Drift. Time it right to kick the kart sideways, nudge another driver and swat away a shot. Miss the window and you lose speed. Practice in [Driving School](https://www.playtailwhip.com/test-drive?school=1).

**Try a gold exit.** Steer into a bend and hold **Space**, **Drift** on touch or **A** on a gamepad. Ease the steering back toward center. Release when the gauge turns gold, then link the next bend in the opposite direction.

[Controls and racing tips](docs/how-to-play.md) · [Cups and unlocks](docs/how-to-play.md#tracks-and-cups) · [Replay Studio](docs/how-to-play.md#replay-studio)

**Land your first trick.** Try Air Trick in [Driving School](https://www.playtailwhip.com/test-drive?school=1). Release Drift before the ramp, then tap it again as you leave the ramp. A tap up to 90 ms early still counts. Retry instantly or slow the lesson down.

**Fuse two items.** Put Nitro and Oil in your pockets. Press **F**, tap **Fuse** or use **RB** to burn a trail across the road. Find all [nine recipes](docs/how-to-play.md#fusion) in Test Drive.

**Send a rematch.** Open a highlight, hit Share and send the link. Your friend gets a six-second replay and a chance to beat your line on the same stretch of track. In Replay Studio, choose **9:16** for vertical video.

**Bank a Style combo.** Link drift exits, tricks, slipstreams and parries less than 3.5 seconds apart to build a multiplier up to ×5. Drive clean until the timer runs out or cross the finish line to bank the points. A crash costs you the active combo. Style is separate from XP and Ranked points.

**Pick a suit.** In [Garage → Suit](docs/how-to-play.md#garage), drag your driver or use the arrows to turn them around. Earn XP to unlock Alpine, Night Ops and Champion.

**Win a new look.** Check [Weekly rally](docs/how-to-play.md#weekly-rally) under Progress → Challenges. Complete your goal for a permanent kart wrap. Help the community reach its target to unlock the foil edition, too.

## Opening week

From **January 1–7, 2027 UTC**, finish a Ranked race or a solo Daily Cup to keep the Founder’s wrap and badge for online races. Each day, get one point for completing the Cup and another for a Ranked win. See the Top 100 in Multiplayer. The first Ranked meetup is January 1, 20:00–21:00 UTC. Season 1 includes December placements and ends February 1 at 00:00 UTC.

## Run locally

Tailwhip runs on Three.js and WebGL 2. Use Node.js 22 or 24 to build it.

```sh
npm ci
npm run build
npm start
```

Open [localhost:4173](http://localhost:4173). Guest races and local rooms work without credentials. Rebuild after editing the game. Run `npm test` to check the simulation and progression.

[Privacy and game data](https://www.playtailwhip.com/privacy) · [Development guide](docs/development.md) · [Race checks](docs/race-checks.md) · [Credits](docs/credits.md) · [Report a bug](https://github.com/aidandaly24/tailwhip/issues/new?template=bug_report.yml)
