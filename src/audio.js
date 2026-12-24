// Small synthesised soundscape: motor hum, horn and an alarm for incidents.

export function createAudio() {
  let ctx = null;
  let master;
  let motor;
  let muted = false;
  let volume = 0.6;

  function apply() {
    if (master) master.gain.value = muted ? 0 : volume;
  }

  function start() {
    if (ctx) return;
    ctx = new AudioContext();
    master = ctx.createGain();
    apply();
    master.connect(ctx.destination);
    const osc = new OscillatorNode(ctx, { type: "sawtooth", frequency: 55 });
    const filter = new BiquadFilterNode(ctx, { type: "lowpass", frequency: 320 });
    const gain = new GainNode(ctx, { gain: 0 });
    osc.connect(filter).connect(gain).connect(master);
    osc.start();
    motor = { osc, gain };
  }

  function tone(type, frequency, seconds, volume) {
    if (!ctx) return;
    const osc = new OscillatorNode(ctx, { type, frequency });
    const gain = new GainNode(ctx, { gain: volume });
    gain.gain.setTargetAtTime(0, ctx.currentTime + seconds * 0.8, 0.05);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + seconds + 0.3);
  }

  return {
    start,
    horn() {
      tone("square", 370, 0.7, 0.15);
      tone("square", 466, 0.7, 0.12);
    },
    alarm: () => tone("triangle", 880, 0.35, 0.3),
    chime: () => tone("sine", 660, 0.5, 0.3),
    motor(level) {
      if (!ctx) return;
      motor.gain.gain.setTargetAtTime(Math.min(0.16, level * 0.16), ctx.currentTime, 0.08);
      motor.osc.frequency.setTargetAtTime(48 + 50 * level, ctx.currentTime, 0.1);
    },
    toggleMute() {
      muted = !muted;
      apply();
      return muted;
    },
    setVolume(next) {
      volume = next;
      apply();
    },
  };
}
