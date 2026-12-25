import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

type Engine = { ctx: AudioContext; stop: () => void };

// Soft, warm ambient pad generated in the browser. No external file, no tracking, loops forever.
function startAmbience(): Engine | null {
  const Ctx = window.AudioContext || (window as any).webkitAudioContext;
  if (!Ctx) return null;
  const ctx: AudioContext = new Ctx();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.gain.linearRampToValueAtTime(0.035, ctx.currentTime + 4.0);

  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 480;
  filter.Q.value = 0.4;

  const delay = ctx.createDelay(1.2);
  delay.delayTime.value = 0.55;
  const feedback = ctx.createGain();
  feedback.gain.value = 0.22;
  const wet = ctx.createGain();
  wet.gain.value = 0.18;

  filter.connect(master);
  filter.connect(delay);
  delay.connect(feedback);
  feedback.connect(delay);
  delay.connect(wet);
  wet.connect(master);
  master.connect(ctx.destination);

  // Warm Cmaj9 / Am11 style pad, slowly breathing.
  const voices: { osc: OscillatorNode; gain: GainNode }[] = [];
  const notes = [
    { freq: 65.41, level: 0.060 },
    { freq: 98.0, level: 0.07 },
    { freq: 130.81, level: 0.08 },
    { freq: 164.81, level: 0.022 },
    { freq: 196.0, level: 0.06 },
    { freq: 246.94, level: 0.022 },
    { freq: 329.63, level: 0.022 },
  ];
  const detunes = [-4, 3, -2, 5, -6, 2, 4];
  notes.forEach((note, i) => {
    const gain = ctx.createGain();
    gain.gain.value = note.level;
    const osc = ctx.createOscillator();
    osc.type = i % 2 === 0 ? "sine" : "triangle";
    osc.frequency.value = note.freq;
    osc.detune.value = detunes[i];
    osc.connect(gain);
    gain.connect(filter);
    osc.start();
    voices.push({ osc, gain });
  });

  // Slow filter sweep.
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.025;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 120;
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();

  // Soft air layer with slow swell.
  const bufferSize = ctx.sampleRate * 4;
  const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const channel = noiseBuffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < bufferSize; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    channel[i] = last * 2.2;
  }
  const noise = ctx.createBufferSource();
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const noiseGain = ctx.createGain();
  noiseGain.gain.value = 0.035;
  const noiseFilter = ctx.createBiquadFilter();
  noiseFilter.type = "lowpass";
  noiseFilter.frequency.value = 320;
  noise.connect(noiseFilter);
  noiseFilter.connect(noiseGain);
  noiseGain.connect(master);
  noise.start();

  const swell = ctx.createOscillator();
  swell.frequency.value = 0.018;
  const swellGain = ctx.createGain();
  swellGain.gain.value = 0.008;
  swell.connect(swellGain);
  swellGain.connect(master.gain);
  swell.start();

  return {
    ctx,
    stop: () => {
      try {
        master.gain.cancelScheduledValues(ctx.currentTime);
        master.gain.setTargetAtTime(0, ctx.currentTime, 0.25);
        voices.forEach((v) => v.osc.stop(ctx.currentTime + 0.9));
        lfo.stop(ctx.currentTime + 0.9);
        swell.stop(ctx.currentTime + 0.9);
        noise.stop(ctx.currentTime + 0.9);
        setTimeout(() => void ctx.close(), 1100);
      } catch {
        // The audio context may already be closed.
      }
    },
  };
}

export function SoundToggle() {
  const [on, setOn] = useState(false);
  const engineRef = useRef<Engine | null>(null);

  useEffect(() => {
    return () => {
      engineRef.current?.stop();
      engineRef.current = null;
    };
  }, []);

  function toggle() {
    if (on) {
      engineRef.current?.stop();
      engineRef.current = null;
      setOn(false);
      return;
    }
    const engine = startAmbience();
    if (!engine) return;
    engineRef.current = engine;
    void engine.ctx.resume();
    setOn(true);
  }

  return (
    <button
      type="button"
      className={`sound-toggle glass ${on ? "on" : ""}`}
      onClick={toggle}
      aria-pressed={on}
      aria-label={on ? "Turn ambient sound off" : "Turn ambient sound on"}
      title={on ? "Ambient sound on" : "Ambient sound off"}
    >
      {on ? <Volume2 size={16} /> : <VolumeX size={16} />}
      <span>{on ? "Sound on" : "Sound off"}</span>
    </button>
  );
}
