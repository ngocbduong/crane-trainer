// Keyboard, mouse, gamepad and on-screen remote, merged into one command per frame.

const HOLD = {
  ArrowUp: ["bridge", 1], ArrowDown: ["bridge", -1],
  ArrowRight: ["trolley", 1], ArrowLeft: ["trolley", -1],
  KeyR: ["hoist", 1], KeyF: ["hoist", -1],
  Space: ["slow", 1],
  KeyW: ["walk", 1], KeyS: ["walk", -1],
  KeyD: ["strafe", 1], KeyA: ["strafe", -1],
};

const PRESS = {
  KeyQ: "estop", Enter: "arm", KeyH: "horn", KeyT: "antisway", KeyP: "marker",
  KeyE: "interact", KeyC: "help", KeyM: "mute", Tab: "panel", Backspace: "reset",
};

const PAD_PRESS = { 1: "estop", 5: "arm", 4: "horn", 3: "antisway", 2: "interact", 8: "panel", 9: "reset", 10: "help" };

const LOOK_LIMIT = 1.4;
const deadzone = (value) => (Math.abs(value) > 0.15 ? value : 0);

export function createInput(canvas, onAction) {
  const held = new Map(); // source -> [channel, value]
  const look = { yaw: 0, pitch: 0.12 };
  let padButtons = [];

  const turn = (dx, dy) => {
    look.yaw -= dx;
    look.pitch = Math.max(-LOOK_LIMIT, Math.min(LOOK_LIMIT, look.pitch - dy));
  };

  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    // A focused control keeps its own keys; Tab stays usable while a dialog is open
    if (e.target.closest?.("button, input, a, select") && /^(Enter|Space|Tab|Arrow)/.test(e.code)) return;
    if (e.code === "Tab" && document.querySelector("dialog[open]")) return;
    if (HOLD[e.code]) held.set(e.code, HOLD[e.code]);
    else if (PRESS[e.code]) {
      if (!e.repeat) onAction(PRESS[e.code]);
    } else return;
    e.preventDefault();
  });
  addEventListener("keyup", (e) => held.delete(e.code));
  // Losing focus must never leave a motion button pressed
  addEventListener("blur", () => held.clear());
  document.addEventListener("visibilitychange", () => held.clear());

  canvas.addEventListener("click", () => canvas.requestPointerLock?.()?.catch?.(() => {}));
  document.addEventListener("mousemove", (e) => {
    if (document.pointerLockElement === canvas) turn(e.movementX * 0.0022, e.movementY * 0.0022);
  });

  /** Makes an on-screen button act like a held key. */
  function bindHold(button, channel, value) {
    const release = () => {
      held.delete(button);
      button.classList.remove("held");
    };
    button.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      button.setPointerCapture(e.pointerId);
      held.set(button, [channel, value]);
      button.classList.add("held");
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, release);
  }

  function readGamepad(command, dt) {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.mapping === "standard");
    if (!pad) return;
    const down = pad.buttons.map((b) => b.pressed);
    command.bridge += down[12] - down[13];
    command.trolley += down[15] - down[14];
    command.hoist += down[7] - down[6];
    command.slow ||= down[0];
    command.walk -= deadzone(pad.axes[1]);
    command.strafe += deadzone(pad.axes[0]);
    turn(deadzone(pad.axes[2]) * 2 * dt, deadzone(pad.axes[3]) * 1.5 * dt);
    for (const [index, action] of Object.entries(PAD_PRESS)) {
      if (down[index] && !padButtons[index]) onAction(action);
    }
    padButtons = down;
  }

  function read(dt) {
    const command = { bridge: 0, trolley: 0, hoist: 0, slow: false, walk: 0, strafe: 0 };
    for (const [channel, value] of held.values()) {
      if (channel === "slow") command.slow = true;
      else command[channel] += value;
    }
    readGamepad(command, dt);
    for (const key of ["bridge", "trolley", "hoist"]) command[key] = Math.sign(command[key]);
    return command;
  }

  return { read, look, bindHold };
}
