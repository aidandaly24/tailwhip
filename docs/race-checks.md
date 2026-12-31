# Tailwhip race checks

## World Tour and After Hours

Run `npm test` for the simulation, progression and room protocol. The tests in `qa/after-hours.test.js` cover old saves, all 97 new dialogue assets, three vehicles, ten street objectives, five Airstrip Cup rivals, highway crashes, pursuits and the kart rules.

For browser checks, build with `npm run build` and start an in-memory server with `npm start`. Use Playwright with Chromium. Set `CHROME` if the executable is outside Playwright’s installation, and set `QA_PORT` if the server is on a different port.

| Command | Coverage |
| --- | --- |
| `node qa/world-tour.cjs` | Use the menus and an automated driver for all 25 events and five bonus duels. Reload the save and start a normal Solo grid. |
| `node qa/world-tour.cjs --phone` | Repeat with touch input and a 390 × 844 viewport. |
| `node qa/street-room.cjs` | Run two browser sessions through three private car events, room resets, car selection and a guest leaving the room. |
| `node qa/party-room.cjs` | Check the nine kart games in private rooms. |
| `node qa/story-sync.cjs` | Move Story progress between two browser profiles with a local account fixture. |

The accelerated tests check outcomes. Check timing and input feel on physical devices separately.

## Five-level difficulty check

Six deterministic seeds per circuit and level on Node 22 produced 360 races with 2,880 finishers. All eight seats used the 120 Hz AI simulation. The average winning time fell at each step on each of the twelve tracks. These measures describe AI pace. They do not predict human win rates.

| Level | Races | Mean winning time | Median winning margin |
| --- | ---: | ---: | ---: |
| Rookie | 72 | 164.35 s | 0.25 s |
| Sport | 72 | 124.67 s | 0.35 s |
| Turbo | 72 | 114.27 s | 0.65 s |
| Pro | 72 | 105.78 s | 0.45 s |
| Elite | 72 | 100.59 s | 0.81 s |

Run `node qa/balance.mjs --level=turbo --seeds=6 --json` and repeat for each level. Average the first finisher’s time for each track and for the full set.

## Earlier rival cup release

The comparison uses [the previous release](https://github.com/aidandaly24/tailwhip/commit/f7cebeb63fa2f608e9c0e4b9ef3ec76d8b0136bd) and the rival cup update. Both builds used Node 24 and the same seeds, grid and courses.

![Phone screenshots of a rematch, gold exit, block, replay, sector times and the champion livery](rival-cup.jpg)

## Who wins on Sport?

For each build, `node qa/balance.mjs --level=sport --seeds=30 --json` ran 30 races on each of the 12 tracks. The eight regular drivers rotated through the starting positions. The simulation drove every kart at 120 Hz, including the player seat. Both builds finished all 2,880 starts.

| Driver | Previous wins | Current wins | Previous mean place | Current mean place |
| --- | ---: | ---: | ---: | ---: |
| Ember | 127 | 64 | 2.96 | 4.11 |
| Reef | 6 | 33 | 5.83 | 4.61 |
| Zippy | 49 | 41 | 3.81 | 4.61 |
| Cinder | 44 | 36 | 4.38 | 4.61 |
| Pip | 11 | 46 | 5.37 | 4.56 |
| Flurry | 92 | 55 | 3.21 | 4.39 |
| Bubbles | 16 | 42 | 5.40 | 4.58 |
| Orbit | 15 | 43 | 5.04 | 4.53 |

In the new field, the gap from first to second was under one second in 309 of 360 races. The median was 0.41 s, down from 0.46 s. The average winning time fell from 132.22 s to 127.00 s. Zippy took the most shortcuts at 5.35 per race. Flurry landed the most hits at 13.66. These results describe the simulated field. Player tactics, cup rivalries and human opponents will change the outcome.

The new build also ran five seeds per course on Easy and Pro. All 960 additional karts finished, bringing the total to 3,840 finishes in 480 races. The median gap between first and second was 0.20 s on Easy and 0.83 s on Pro.

## Mobile rendering

These counters cover the entire frame, including shadows, from a Chromium run with touch enabled, a 393 × 690 CSS viewport, device scale factor 3 and Auto quality. Both versions rendered the race into a 675 × 1,185 buffer. The menu stayed at 786 × 1,380.

| Scene | Previous draws | Current draws | Previous triangles | Current triangles |
| --- | ---: | ---: | ---: | ---: |
| Menu | 83 | 83 | 87,268 | 87,268 |
| Starting grid | 200 | 162 | 147,251 | 112,567 |
| Moving start | 200 | 162 | 148,755 | 112,949 |

The moving start submitted 19% fewer draws and 24.1% fewer triangles. The matching grid captures scored 0.99965 on FFmpeg's structural similarity index. The comparison measures rendering work and image similarity. Measuring frame rate and thermal behavior requires a real device.

### Reproduce the comparison

1. In a separate checkout for each revision, run `npm ci`, `npm run build` and `npm start`. Use one server at a time on port 4173.
2. Install Playwright separately and set `CHROME` to the Chromium executable. Run `node qa/mobile.cjs previous` on the previous release and `node qa/mobile.cjs current` on this one. Compare the counter files under `qa/`.
3. Run `ffmpeg -i previous-grid.png -i current-grid.png -lavfi ssim -f null -` with the two captures. Use the same browser and renderer for both.
4. Open the [device benchmark](https://www.playtailwhip.com/?benchmark=1) on the phone being evaluated. Keep the tab visible and the orientation fixed. Repeat after several races. Record the quality setting, resolution, median and 95th percentile frame times and fraction of frames over 25 ms. A 60 Hz display allows about 16.7 ms per frame.

## Replay and save checks

Rook and Sol only enter a Grand Prix when the player chooses them. Run `node qa/rival-cups.mjs` to test each in the player seat across all three cups and difficulties. This check uses CPU controls and settles each race when the player finishes. It restores the cup after the first three rounds, compares the rival and points, and samples each highlight at 24 fps. These 120 races are separate from the balance comparison above.

- `node qa/competition.cjs` compares saved cup totals across a reload, repeats with a legacy save, seeks across independent highlights, then compares a second time trial against all nine saved sectors.
- `node qa/school.cjs` covers touch, keyboard, a release and re-press in the same render frame, the three-star goals and the difference between a preview and equipped gear. It also stalls four consecutive frames for 250 ms each during the blue warning. The shield must still earn three stars. The coach advances up to 50 ms per rendered frame at race speed, or 32.5 ms in slow motion. Competitive races use their own clock.
- `node qa/studio.cjs` checks the loaded resources, framing after backwards seeks, a canceled export, the downloaded photo and the video duration where a compatible codec is available. The 4.25 s skill clip should have 102 frames at 24 fps. The 3.5 s finish clip should have 84.
- `KART_MATRIX=1 npm test` runs the physics, progress, renderer and save tests, including the full course and difficulty matrix.

## Visual references

These captures document earlier changes to the renderer and handling. They use matched camera angles and inputs so differences are easier to spot.

- [Kart bodywork](qa/karts.jpg) shows the Sprint from the front and rear on Alpine GP.
- [Track cues and drift timing](qa/track-comparison.jpg) covers third-lap approaches on Midnight Reef, Neon Harbor and Volcano Run, followed by a timed release on Alpine GP.
- [Mastery and item effects](qa/mastery-comparison.jpg) shows the garage, projectile collisions, Zap and Foxfire.

See [visual checks](development.md#visual-checks) to capture new reference frames.
