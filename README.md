# Crane Trainer

A browser simulator for overhead crane operators. You stand on the floor of a machine shop with a radio remote and move seven loads along the production line, from receiving to shipping, with a 10 t double-girder crane.

![Demo run](docs/screenshot.png)

**Live:** https://crane-trainer.crane-trainer.workers.dev

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static site in dist/
npm run deploy   # build and publish to Cloudflare Workers, needs npx wrangler login
```

Node 22 or newer. Choose **Watch a demo** to see a scripted operator complete the shift.

## Controls

| Action | Keyboard | Gamepad |
| --- | --- | --- |
| Bridge / trolley | Arrow keys | D-pad |
| Raise / lower | R / F | RT / LT |
| Slow (hold) | Space | A |
| E-stop / start | Q / Enter | B / RB |
| Hook on or off | E | X |
| Anti-sway | T | Y |
| Horn / sound | H / M | LB / none |
| Stop zone | P | none |
| Reset crane | Backspace | Menu |
| Side panel / controls card | Tab / C | View / L3 |
| Walk, look | WASD, mouse | Sticks |

The symbols on the remote match the boards on the hall walls. Loads that are too high for the floor are hooked on from the yellow platforms.

The on-screen remote also works with mouse or touch. Walking needs a keyboard or gamepad, so on a phone only the demo can be completed.

## Workflow

### One job

```mermaid
flowchart LR
  A[Walk to the load] --> B[Drive the hook over it]
  B --> C[Hook on]
  C --> D[Lift until the load is free]
  D --> E[Carry it, using the stop zone to know when to let go]
  E --> F[Land slowly on the green outline]
  F --> G[Unhook]
  G --> H{More jobs?}
  H -- yes --> A
  H -- no --> I[Score and summary]
```

### One simulation step (120 per second)

```mermaid
flowchart TD
  R[Remote, gamepad or keyboard] --> S[Speed request per axis]
  S --> P[Speed ramp]
  P --> Q{Crane setting}
  Q -- Training --> FB[Feedforward + state feedback]
  Q -- Measured --> SH[Input shaping, then sway following]
  Q -- anti-sway off --> D
  FB --> D[Drive]
  SH --> D
  D --> M[Pendulum: sway of the load]
  M --> RG[Rigging, contact and incident checks]
  M --> Z[Stop prediction]
  RG --> V[3D view, side panel, sound]
  Z --> V
```

### From crane data to stop prediction

```mermaid
flowchart LR
  L[Public log of a real crane] --> F[Fit speeds, ramp, shaper and sway following]
  F --> C[Measured crane in config.js]
  C --> T[learn-blend.mjs: 1800 simulated stops]
  T --> K[Formula constants and zone width]
  K --> N[Test on 1200 other simulated stops]
  L --> Y[Replay 314 real stops to check the travel]
  C --> Y
```

## What is simulated

- **Swing.** Each axis is a pendulum below a speed-controlled drive, including the effect of a changing rope length.
- **Two cranes.** Under Settings, *Training* is the default. *Measured* answers the remote like a real industrial crane: lower acceleration (0.12 instead of 0.25 m/s²), other top speeds and another anti-sway method. It keeps the hall, the loads and the 10 t rating.
- **Stop zone.** The orange area on the floor is where the load ends up if every button is released now: its remaining swing, its own size and a small margin. The dot is where the crane itself stops. The thin frame is everything the load passes on the way there: with anti-sway it can go more than half a metre past the zone before the crane eases back.
- **Rigging.** Free, slack, taut and lifted. An off-centre lift makes the load swing.
- **Incidents.** Collision, side pull, hard landing, landing while drifting, standing under a suspended load, and being struck by one. Each costs 10 points.

Figures are representative, not datasheet values. Loads do not rotate, the two swing axes are independent, and the empty hook does not collide with obstacles. This is a learning aid, not certified operator training.

## Algorithms

Symbols: `v` drive speed, `r` ramped speed request, `a` drive acceleration, `θ` sway angle, `ω` sway rate, `L` pendulum length, `g` gravity, `T½ = π √(L/g)` half a sway period, `A` speed ramp.

| Algorithm | Used for | File |
| --- | --- | --- |
| Pendulum on a moving pivot | Sway of the load, both cranes | `src/sim/axis.js` |
| Feedforward + state feedback, pole placement | Anti-sway, Training | `src/sim/axis.js` |
| Zero-vibration (ZV) input shaping | Anti-sway, Measured | `src/sim/axis.js` |
| Sway following | After a stop, Measured | `src/sim/axis.js` |
| Forward simulation | Stop zone, Training; E-stop on both | `src/sim/axis.js` |
| Blend of two travel formulas | Stop zone, Measured | `src/sim/blend.js` |
| Coordinate search and quantiles | Learning the blend | `tools/learn-blend.mjs` |

**Pendulum.** Integrated with a fixed step of 1/120 s:

`θ'' = −(g sin θ + a cos θ + 2 L' ω) / L − 0.03 ω`

**State feedback (Training).** The feedforward `r'` makes the load trail by a steady angle `−r'/g`; only deviations from it are corrected:

`a = r' + k₁ (r − v) + k₂ (θ + r'/g) + k₃ ω`

With `wₙ = √(g/L)`, damping `ζ = 0.7` and `p = 0.7 wₙ`, pole placement gives `k₁ = p`, `k₂ = 2 ζ wₙ p L`, `k₃ = 2 ζ wₙ L`. The gains follow the rope length.

**Input shaping (Measured).** Half of each command now, half of it half a sway period later, so that the two swings cancel:

`command(t) = ½ r(t) + ½ r(t − T½)`, with `T½` for 0.7 L, which fits the log best.

**Sway following (Measured).** Once the shaped command is zero, the crane moves slowly with the load, which calms the swing:

`speed = k θ √(g L)`, with `k` = 0.30 until 7.0 s after the release (bridge) or 0.265 until 5.85 s (trolley).

**Forward simulation.** A copy of the crane runs ahead with all buttons released until it is at rest. Its path gives the stop point, the zone and the frame.

**Blend.** For a real crane, whose inner model is unknown. It only uses the speed, the rope length and the recent commands. All distances are travel after release:

1. Speed formula: `v² / 2A`, plus `v T½ / 2` with anti-sway on.
2. Command formula: `r² / 2A` + distance commanded but not yet carried out + `c` × (measured − expected speed).
3. With anti-sway on, the result is the mean of both. If they differ by more than `0.159 T½`, the crane is not following the commands and only the speed formula counts.
4. With anti-sway off, only the speed formula is used.

**Learning.** A coordinate search finds the delay, the shaper length and `c` that give the smallest error over 900 simulated stops. The switch limit is the 98 % quantile of the difference. The zone width is a line `fixed + slope × L` that holds the load in at least 95 % of stops.

## The measured crane

Its speeds, acceleration, shaping and the slow motion after a stop were fitted to 314 stops in a public log of a real crane with a rope of about 3 m. Replaying the logged button presses gives this error in the travel after release:

| Crane setting | Anti-sway on, median / 95 % | Off, median / 95 % |
| --- | --- | --- |
| Training | 3.4 / 31.6 cm | 2.5 / 26.7 cm |
| Measured | 1.5 / 7.3 cm | 1.0 / 7.7 cm |

- The numbers come from the data the crane was fitted to; most stops are short.
- The largest miss is 1.3 m, on a stop where the real crane did not follow the buttons.
- With anti-sway on, the real crane keeps moving slowly after a stop, at a speed proportional to the sway angle, until about 7.0 s (bridge) or 5.85 s (trolley) after the release. The simulated one does the same and comes to rest after 6.8 s in the median, like the real one. That match is no proof, because the two times were read from the log.
- The real crane reversed a little in 79 % of these stops, the simulated one in 41 %.
- The hall uses longer ropes than the real crane had, so behaviour there is an extrapolation. The slow motion calms the swing after short moves on short ropes, and does little on long ropes at speed.
- The shaper works with a rope length 30 % too short, which fits the log best.

### Its stop zone

`node tools/learn-blend.mjs` learns the numbers from simulated stops and tests them on 600 others per setting. Error of the crane's stop, median / 95 %:

| Rope | Anti-sway on | Zone | Off | Zone |
| --- | --- | --- | --- | --- |
| 2.5–5 m | 3.4 / 13.9 cm | ±18 cm | 1.6 / 3.1 cm | ±25 cm |
| 5–10 m | 4.9 / 18.3 cm | ±27 cm | 1.6 / 3.2 cm | ±46 cm |
| 10–16.5 m | 8.1 / 25.0 cm | ±41 cm | 1.6 / 3.2 cm | ±79 cm |

The simulated crane follows its commands almost exactly, so here the command formula alone would be nearly exact and the mean makes it worse. On the real log the mean was the best of eight formulas. While the crane speeds up hard, the two formulas can disagree enough to switch, and the zone then jumps.

Data: Ala-Laurinaho and Keski-Heikkilä, [Driving Smart Crane with Various Loads](https://zenodo.org/records/6907569), CC-BY 4.0.

## Code

| Folder | Contents |
| --- | --- |
| `src/sim` | Physics, rigging, jobs and rules. No browser code, fully testable |
| `src/view` | three.js scene |
| `src/ui` | Side panel and hall plan |
| `tools` | Script that learns the stop prediction of the measured crane |
| `test` | Physics and rule tests, including a full incident-free shift |

To change the hall or the jobs, edit `src/sim/layout.js`.

Not affiliated with any crane manufacturer.
