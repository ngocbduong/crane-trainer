// The hand-held radio remote. Its symbols match the boards on the hall walls.

import { SYMBOLS } from "../view/textures.js";

function symbolSvg(name) {
  const { color, points, circle } = SYMBOLS[name];
  const shape = circle
    ? '<circle cx="50" cy="50" r="36"/>'
    : `<polygon points="${points.map(([x, y]) => `${x * 100},${y * 100}`).join(" ")}"/>`;
  return `<svg viewBox="0 0 100 100" fill="${color}" aria-hidden="true">${shape}</svg>`;
}

export function createRemote(root) {
  for (const button of root.querySelectorAll("[data-symbol]")) button.innerHTML = symbolSvg(button.dataset.symbol);
  const holds = [...root.querySelectorAll("[data-hold]")];
  const lamp = (id) => root.querySelector(`#${id}`);

  /** Lights the buttons that are active, whether pressed by key, gamepad, mouse or the demo. */
  return function update(sim, command) {
    for (const button of holds) {
      const { hold, value } = button.dataset;
      button.classList.toggle("active", hold === "slow" ? command.slow : command[hold] === Number(value));
    }
    lamp("lamp-power").classList.toggle("lit", sim.armed);
    lamp("lamp-anti").classList.toggle("lit", sim.antiSway);
    lamp("lamp-warn").classList.toggle("lit", !sim.armed);
  };
}
