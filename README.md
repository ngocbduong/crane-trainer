# Crane Trainer

A browser simulator for overhead crane operators. You stand on the floor of a machine shop with a radio remote and move six loads to their marked places with a 10 t crane.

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
| Stop marker | P | none |
| Reset crane | Backspace | Menu |
| Walk, look | WASD, mouse | Sticks |

The on-screen remote also works with mouse or touch. Walking needs a keyboard or gamepad, so on a phone only the demo can be completed.

## What is simulated

- **Swing.** Each axis is a pendulum below a speed-controlled drive, including the effect of a changing rope length.
- **Anti-sway.** State feedback on speed error, sway angle and sway rate. The gains follow from pole placement and adapt to the rope length (`src/sim/axis.js`).
- **Stop marker.** The orange ring shows where the crane comes to rest if every button is released now. It is computed by running the same model forward.
- **Rigging.** Free, slack, taut and lifted. An off-centre lift makes the load swing.
- **Incidents.** Collision, side pull, hard landing, landing while drifting, and standing too close to a suspended load. Each costs 10 points.

Figures are representative, not datasheet values. Loads do not rotate, the two swing axes are independent, and the empty hook does not collide with obstacles. This is a learning aid, not certified operator training.

## Code

| Folder | Contents |
| --- | --- |
| `src/sim` | Physics, rigging, jobs and rules. No browser code, fully testable |
| `src/view` | three.js scene |
| `src/ui` | Side panel and hall plan |
| `test` | Physics and rule tests, including a full incident-free shift |

To change the hall or the jobs, edit `src/sim/layout.js`.

## Credits

Inspired by the [overhead crane operator training](https://crane-sim.daoduclam0620.workers.dev/) simulator. The code here was written independently. Not affiliated with any crane manufacturer.
