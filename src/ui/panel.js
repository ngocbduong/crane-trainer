// Text and gauges around the 3D view. Reads the simulation, never changes it.

import { CRANE, LIMITS, RIGGING } from "../sim/config.js";

const $ = (id) => document.getElementById(id);

export const clock = (seconds) =>
  `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

const degrees = (radians) => ((radians * 180) / Math.PI).toFixed(1);
const tonnes = (kg) => (kg / 1000).toFixed(1);

function setText(id, value) {
  const node = $(id);
  if (node.textContent !== value) node.textContent = value;
}

/** What the operator should do next. */
export function instruction(sim) {
  const { job } = sim;
  if (!job) return "Shift complete";
  if (!sim.armed) return "E-stop is active. Press Start to re-arm";
  if (!sim.attached) {
    const hook = sim.hook;
    const overhead = Math.hypot(hook.t - job.t, hook.b - job.b) <= RIGGING.hookReach;
    if (!overhead) return "Drive the hook over the load";
    if (hook.y - job.y - job.h > RIGGING.slingLength) return "Lower the hook to the sling";
    return sim.interactionBlock() ?? "Press E to hook on";
  }
  const near = Math.hypot(job.t - job.to[0], job.b - job.to[1]) <= LIMITS.placement;
  if (sim.lifted) return near ? "Lower the load, slowly near the floor" : `Carry the load to ${job.toLabel}`;
  if (!near) return "Raise the hook to lift the load";
  return sim.interactionBlock() ?? "Press E to unhook";
}

function renderList(node, items, build) {
  node.replaceChildren(...items.map(build));
}

function row(className, ...cells) {
  const li = document.createElement("li");
  li.className = className;
  for (const cell of cells) {
    const span = document.createElement("span");
    span.textContent = cell;
    li.append(span);
  }
  return li;
}

export function createPanel() {
  let listKey = "";

  function updateLists(sim) {
    const key = `${sim.jobIndex}/${sim.incidents.length}/${sim.incidents.at(-1)?.time}`;
    if (key === listKey) return;
    listKey = key;
    renderList($("jobs"), sim.loads, (load, i) => {
      const state = i < sim.jobIndex ? "done" : i === sim.jobIndex ? "current" : "waiting";
      return row(state, load.name, state === "done" ? clock(sim.results[i].seconds) : `${tonnes(load.mass)} t`);
    });
    renderList($("incidents"), sim.incidents.slice(-4).reverse(), (i) => row("incident", clock(i.time), i.message));
    $("no-incidents").hidden = sim.incidents.length > 0;
  }

  return function update(sim) {
    const { job, attached } = sim;
    setText("job-title", job ? `Job ${sim.jobIndex + 1} of ${sim.loads.length}: ${job.name}, ${tonnes(job.mass)} t` : "All loads delivered");
    setText("job-route", job ? `${job.fromLabel} → ${job.toLabel}` : "");
    setText("job-step", instruction(sim));
    setText("job-meta", `${clock(sim.time - sim.jobStart)}, ${sim.incidents.length} incident${sim.incidents.length === 1 ? "" : "s"}`);
    $("job").classList.toggle("alert", !sim.armed);
    setText("clock", clock(sim.time));
    setText("score", String(sim.score));

    setText("armed", sim.armed ? "Armed" : "E-stop");
    $("armed").className = sim.armed ? "good" : "bad";
    setText("antisway", sim.antiSway ? "On" : "Off");
    $("antisway").className = sim.antiSway ? "good" : "warn";
    const moving = [sim.bridge, sim.trolley].map((axis) => Math.abs(axis.v) > 0.003 || Math.abs(axis.ref) > 0);
    setText("brakes", moving[0] ? (moving[1] ? "Off" : "Trolley") : moving[1] ? "Bridge" : "Both");

    setText("pos-bridge", sim.bridge.x.toFixed(2));
    setText("pos-trolley", sim.trolley.x.toFixed(2));
    setText("pos-hook", sim.hook.y.toFixed(2));
    setText("speed-bridge", sim.bridge.v.toFixed(2));
    setText("speed-trolley", sim.trolley.v.toFixed(2));
    setText("speed-hook", (-sim.rope.v).toFixed(2));
    const swing = sim.pendulumLength * Math.hypot(Math.sin(sim.bridge.th), Math.sin(sim.trolley.th));
    setText("swing", `${(swing * 100).toFixed(0)} cm`);
    $("swing").className = swing > 0.5 ? "bad" : swing > 0.2 ? "warn" : "";
    setText("sway-bridge", degrees(sim.bridge.th));
    setText("sway-trolley", degrees(sim.trolley.th));

    const cell = attached?.tension ?? 0;
    setText("load-cell", tonnes(cell));
    $("load-bar").style.width = `${Math.min(100, (cell / CRANE.ratedLoad) * 100)}%`;
    for (const step of $("rig").children) step.classList.toggle("active", step.dataset.state === sim.rigState);
    updateLists(sim);
  };
}

/** Shift report as CSV. Every value comes from the simulation, so no quoting is needed. */
export function reportCsv(sim) {
  const rows = [["job", "seconds", "offset_m", "incidents"]];
  for (const r of sim.results) rows.push([r.name, r.seconds.toFixed(1), r.offset.toFixed(2), r.incidents]);
  rows.push(["TOTAL", sim.time.toFixed(1), "", sim.incidents.length]);
  return rows.map((r) => r.join(",")).join("\r\n");
}

export function fillSummary(sim) {
  setText("sum-score", String(sim.score));
  setText("sum-text", `${clock(sim.time)} total, ${sim.incidents.length} incident${sim.incidents.length === 1 ? "" : "s"}`);
  renderList($("sum-jobs"), sim.results, (r) => row("done", r.name, `${clock(r.seconds)}, ${(r.offset * 100).toFixed(0)} cm off centre`));
}
