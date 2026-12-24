# Crane Trainer

A browser simulator for overhead crane operators. You stand on the floor of a machine shop with a radio remote and move seven loads along the production line, from receiving to shipping, with a 10 t double-girder crane.

![Demo run](docs/screenshot.png)

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test
npm run build    # static site in dist/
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

## What is simulated

- **Swing.** Each axis is a pendulum below a speed-controlled drive, including the effect of a changing rope length.
- **Anti-sway.** Feedforward of the speed ramp plus state feedback on speed error, sway angle and sway rate. The gains follow from pole placement and adapt to the rope length (`src/sim/axis.js`).
- **Stop zone.** The orange area on the floor is where the load ends up if every button is released now: its remaining swing, its own size and a small margin. The dot is where the crane itself stops. The thin frame is everything the load passes on the way there: with anti-sway it can go more than half a metre past the zone before the crane eases back. All of it comes from running the same model forward, so on a real crane the zone would have to be measured and would be larger.
- **Two cranes.** Under Settings, *Training* is the default crane described above. *Measured* answers the remote like a real industrial crane: lower acceleration (0.12 instead of 0.25 m/s²), other top speeds, and input shaping, which gives half of each command half a sway period later. It keeps the hall, the loads and the 10 t rating.
- **Rigging.** Free, slack, taut and lifted. An off-centre lift makes the load swing.
- **Incidents.** Collision, side pull, hard landing, landing while drifting, standing under a suspended load, and being struck by one. Each costs 10 points.

Figures are representative, not datasheet values. Loads do not rotate, the two swing axes are independent, and the empty hook does not collide with obstacles. This is a learning aid, not certified operator training.

## The measured crane

Its speeds, acceleration and shaping were fitted to 314 stops in a public log of a real crane with a rope of about 3 m. Replaying the logged button presses gives this error in the travel after release:

| Crane setting | Anti-sway on, median / 95 % | Off, median / 95 % |
| --- | --- | --- |
| Training | 3.4 / 31.6 cm | 2.5 / 26.7 cm |
| Measured | 1.4 / 8.0 cm | 1.0 / 7.7 cm |

- The numbers come from the data the crane was fitted to; most stops are short.
- The largest miss is 1.3 m, on a stop where the real crane did not follow the buttons.
- The real load swings more after a stop with anti-sway on (about 5 cm) than the simulated one (about 3 cm).
- The hall uses longer ropes than the real crane had, so behaviour there is an extrapolation.
- The shaper works with a rope length 30 % too short, which fits the log best. The stop zone does not know this, so its margin grows with the rope.

Data: Ala-Laurinaho and Keski-Heikkilä, [Driving Smart Crane with Various Loads](https://zenodo.org/records/6907569), CC-BY 4.0.

## Code

| Folder | Contents |
| --- | --- |
| `src/sim` | Physics, rigging, jobs and rules. No browser code, fully testable |
| `src/view` | three.js scene |
| `src/ui` | Side panel and hall plan |
| `test` | Physics and rule tests, including a full incident-free shift |

To change the hall or the jobs, edit `src/sim/layout.js`.

## Credits

Inspired by the [overhead crane operator training](https://crane-sim.daoduclam0620.workers.dev/) simulator. Its public scripts were studied to understand the scale, features and workflow. The code, hall layout, models and texts here are new. Not affiliated with any crane manufacturer.
