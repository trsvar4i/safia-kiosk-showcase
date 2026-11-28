"use client";
/** Тактильные звуки кассы, синтезированные WebAudio (без файлов). */
import { useSceneStore } from "@/store/useSceneStore";

let ctx: AudioContext | null = null;
const ac = () => {
  if (typeof window === "undefined") return null;
  if (!ctx) ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
};

function tone(freq: number, dur: number, type: OscillatorType = "sine", gain = 0.08, delay = 0, slideTo?: number) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(a.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(dur: number, gain = 0.03, delay = 0, hp = 1200) {
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + delay;
  const buf = a.createBuffer(1, Math.ceil(a.sampleRate * dur), a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 90));
  const src = a.createBufferSource();
  src.buffer = buf;
  const f = a.createBiquadFilter();
  f.type = "highpass";
  f.frequency.value = hp;
  const g = a.createGain();
  g.gain.value = gain;
  src.connect(f).connect(g).connect(a.destination);
  src.start(t0);
}

const sounds = {
  click: () => tone(1800, 0.05, "triangle", 0.05, 0, 900),
  add: () => {
    tone(660, 0.09, "sine", 0.07);
    tone(990, 0.14, "sine", 0.06, 0.07);
  },
  remove: () => tone(520, 0.1, "sine", 0.05, 0, 330),
  scan: () => tone(2350, 0.16, "square", 0.035),
  nfc: () => {
    tone(1568, 0.09, "sine", 0.07);
    tone(2093, 0.18, "sine", 0.07, 0.1);
  },
  success: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, "sine", 0.06, i * 0.09)),
  print: () => {
    for (let i = 0; i < 10; i++) noise(0.12, 0.025, i * 0.2, 1800);
  },
  power: () => tone(110, 0.9, "sine", 0.08, 0, 440),
};

export type SoundName = keyof typeof sounds;
export const play = (name: SoundName) => {
  if (!useSceneStore.getState().soundOn) return;
  try {
    sounds[name]();
  } catch {
    /* audio unavailable */
  }
};
