import "./style.css";
import { createAudio } from "./audio.js";
import { createInput } from "./input.js";
import { Autopilot } from "./sim/autopilot.js";
import { CRANE, DRIVES, STEP } from "./sim/config.js";
import { NO_INPUT, Simulation } from "./sim/simulation.js";
import { createPanel, fillSummary, reportCsv } from "./ui/panel.js";
import { createRemote } from "./ui/remote.js";
import { createScope } from "./ui/scope.js";
import { createPlan } from "./ui/plan.js";
import { createView } from "./view/scene.js";

const $ = (id) => document.getElementById(id);
const DEMO_SPEED = 4;

let sim = new Simulation();
let pilot = null; // set while the demo runs
let running = false;
let showMarker = true;
let restPoint = null;
let toastTimer;

const audio = createAudio();
const view = startView();
const updatePanel = createPanel();
const updateRemote = createRemote($("remote"));
const scope = createScope($("scope"));
const drawPlan = createPlan($("plan"));

/** Says what is wrong when the browser cannot show 3D; nothing else can run without the view. */
function startView() {
  try {
    return createView($("scene"), sim);
  } catch (error) {
    $("remote").hidden = $("job").hidden = $("panel").hidden = true;
    $("retry").addEventListener("click", () => location.reload());
    $("no-3d").show();
    throw error;
  }
}

function toast(message) {
  $("toast").textContent = message;
  $("toast").hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("toast").hidden = true), 2500);
}

const ACTIONS = {
  estop: () => sim.emergencyStop(),
  arm: () => sim.arm(),
  horn: () => audio.horn(),
  antisway: () => (sim.antiSway = !sim.antiSway),
  reset: () => sim.reset(),
  interact() {
    const blocked = sim.interact();
    if (blocked) toast(blocked);
  },
};

function act(name) {
  if (name === "help") return running ? pause() : resume();
  if (name === "panel") return void ($("panel").hidden = !$("panel").hidden);
  if (name === "mute") return toast(audio.toggleMute() ? "Sound off" : "Sound on");
  if (name === "marker") {
    showMarker = !showMarker;
    return toast(showMarker ? "Stop zone on" : "Stop zone off");
  }
  if (!running) return name === "arm" && $("intro").open ? startShift() : undefined;
  if (pilot) return toast("Demo running. Choose Take over to drive");
  return ACTIONS[name]();
}

const input = createInput($("scene"), act);

function pause() {
  running = false;
  document.exitPointerLock?.();
  $("intro").show();
}

function resume() {
  if ($("summary").open) return;
  $("intro").close();
  audio.start();
  running = true;
  document.activeElement?.blur();
}

function showDemoControls(demo) {
  $("demo-bar").hidden = !demo;
  $("remote").classList.toggle("demo", demo);
}

function newShift(demo) {
  sim = new Simulation(sim.drive);
  pilot = demo ? new Autopilot(sim) : null;
  view.reload(sim);
  showDemoControls(demo);
  $("start").textContent = "Continue shift";
  $("summary").close();
  resume();
}

function startShift() {
  if (pilot) newShift(false);
  else {
    $("start").textContent = "Continue shift";
    resume();
  }
}

function finish() {
  running = false;
  document.exitPointerLock?.();
  audio.motor(0);
  showDemoControls(false);
  fillSummary(sim);
  $("summary").show();
}

function download() {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([reportCsv(sim)], { type: "text/csv" }));
  link.download = "crane-shift.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

$("start").addEventListener("click", startShift);
$("demo").addEventListener("click", () => newShift(true));
$("take-over").addEventListener("click", () => {
  pilot = null;
  // The demo operator may stand anywhere; continue from the walkway behind the load
  sim.placeOperator(0, Math.max(1, sim.job.b - 4));
  showDemoControls(false);
  document.activeElement.blur();
});
$("help").addEventListener("click", () => act("help"));
$("restart").addEventListener("click", () => newShift(false));
$("again").addEventListener("click", () => newShift(false));
$("download").addEventListener("click", download);
for (const button of document.querySelectorAll("[data-action]")) {
  button.addEventListener("click", () => {
    act(button.dataset.action);
    button.blur();
  });
}
for (const button of document.querySelectorAll("[data-hold]")) {
  input.bindHold(button, button.dataset.hold, Number(button.dataset.value));
}

/** Advances the shift and returns the command that was used last. */
function advance(command, dt) {
  const incidents = sim.incidents.length;
  const jobs = sim.jobIndex;
  if (!pilot) sim.moveOperator(dt, command.walk, command.strafe, input.look.yaw);
  const steps = Math.round((dt * (pilot ? DEMO_SPEED : 1)) / STEP);
  for (let i = 0; i < steps; i++) {
    if (pilot) command = pilot.next();
    sim.step(command);
  }

  if (sim.incidents.length > incidents) {
    audio.alarm();
    toast(sim.incidents.at(-1).message);
  }
  if (sim.jobIndex > jobs) audio.chime();
  if (sim.finished) finish();
  return command;
}

function setQuality(name) {
  view.setQuality(name);
  localStorage.setItem("crane-quality", name);
}
$("quality").value = localStorage.getItem("crane-quality") ?? "high";
if (!$("quality").value) $("quality").value = "high"; // unknown stored value
setQuality($("quality").value);
$("quality").addEventListener("change", (e) => {
  setQuality(e.target.value);
  e.target.blur();
});

function setDrive(name) {
  sim.drive = DRIVES[name];
  localStorage.setItem("crane-drive", name);
}
const storedDrive = localStorage.getItem("crane-drive");
$("drive").value = Object.hasOwn(DRIVES, storedDrive ?? "") ? storedDrive : "workshop";
setDrive($("drive").value);
$("drive").addEventListener("change", (e) => {
  setDrive(e.target.value);
  e.target.blur();
});

$("volume").addEventListener("input", (e) => audio.setVolume(e.target.value / 100));
$("volume").addEventListener("change", (e) => e.target.blur());

let last = performance.now();
let owed = 0;
let frames = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.1, (now - last) / 1000); // a hidden tab must not cause a huge jump
  last = now;
  let command = input.read(elapsed);

  if (running) {
    owed += elapsed;
    const dt = Math.floor(owed / STEP) * STEP;
    owed -= dt;
    if (dt > 0) command = advance(command, dt);
  }
  audio.motor(running ? Math.max(Math.abs(sim.bridge.v) / sim.drive.bridge, Math.abs(sim.trolley.v) / sim.drive.trolley, Math.abs(sim.rope.v) / CRANE.hoist.fast) : 0);

  if (frames++ % 6 === 0) {
    restPoint = showMarker && !sim.finished ? sim.restPoint() : null;
    updatePanel(sim);
    updateRemote(sim, running ? command : NO_INPUT);
    const swing = sim.pendulumLength * Math.hypot(sim.bridge.th, sim.trolley.th);
    scope.add({ time: sim.time, bridge: sim.bridge.v, trolley: sim.trolley.v, swing });
    scope.draw();
    drawPlan(sim, restPoint, input.look.yaw);
  }
  view.render({ ...input.look, overview: Boolean(pilot) }, restPoint, now / 1000);
}
requestAnimationFrame(frame);
$("intro").show();
