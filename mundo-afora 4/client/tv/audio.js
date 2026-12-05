// All music and sound effects are synthesized live with Web Audio: no audio files to load or license.
// For release, swap in composed tracks if you like; the cue names stay the same.
let ctx = null, master = null, musicBus = null, sfxBus = null;
let muted = false;
let current = null; // current music pattern name
let timer = null, nextTime = 0, step = 0;

const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Hz

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.9;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16; comp.ratio.value = 4;
  master.connect(comp); comp.connect(ctx.destination);
  musicBus = ctx.createGain(); musicBus.gain.value = 0.32; musicBus.connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
}
export const audioReady = () => !!ctx && ctx.state === 'running';
export function setMuted(m) { muted = m; if (master) master.gain.setTargetAtTime(m ? 0 : 0.9, ctx.currentTime, 0.05); }
export const isMuted = () => muted;

function tone(freq, t, dur, opts) {
  opts = opts || {};
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = opts.type || 'triangle';
  o.frequency.setValueAtTime(freq, t);
  if (opts.slide) o.frequency.exponentialRampToValueAtTime(opts.slide, t + dur);
  const v = opts.vol || 0.3, a = opts.attack || 0.005;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  let out = g;
  if (opts.lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = opts.lp; g.connect(f); out = f; }
  o.connect(g); out.connect(opts.bus || sfxBus);
  o.start(t); o.stop(t + dur + 0.05);
}
let noiseBuf = null;
function noise(t, dur, opts) {
  opts = opts || {};
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  s.buffer = noiseBuf;
  f.type = opts.filter || 'highpass'; f.frequency.value = opts.freq || 6000;
  if (opts.sweep) f.frequency.exponentialRampToValueAtTime(opts.sweep, t + dur);
  g.gain.setValueAtTime(opts.vol || 0.15, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(opts.bus || sfxBus);
  s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
}

// ---------------- sound effects ----------------
const SFX = {
  join(t) { tone(NOTE(76), t, 0.12, { type: 'sine', vol: 0.3 }); tone(NOTE(83), t + 0.08, 0.25, { type: 'sine', vol: 0.25 }); },
  click(t) { tone(NOTE(88), t, 0.05, { type: 'square', vol: 0.08, lp: 3000 }); },
  tick(t) { tone(NOTE(84), t, 0.04, { type: 'square', vol: 0.07, lp: 2500 }); },
  land(t) { [72, 76, 79, 84].forEach(function (n, i) { tone(NOTE(n), t + i * 0.06, 0.6, { type: 'triangle', vol: 0.2 }); }); },
  whoosh(t) { noise(t, 0.8, { filter: 'bandpass', freq: 400, sweep: 5000, vol: 0.35 }); },
  correct(t) { [72, 76, 79, 84].forEach(function (n, i) { tone(NOTE(n), t + i * 0.09, 0.35, { type: 'square', vol: 0.12, lp: 3500 }); }); },
  wrong(t) { tone(NOTE(60), t, 0.25, { type: 'sawtooth', vol: 0.12, lp: 900 }); tone(NOTE(55), t + 0.22, 0.4, { type: 'sawtooth', vol: 0.12, lp: 900 }); },
  pin(t) { tone(NOTE(79), t, 0.18, { type: 'sine', vol: 0.3, slide: NOTE(67) }); noise(t, 0.05, { freq: 3000, vol: 0.1 }); },
  stamp(t) { tone(90, t, 0.25, { type: 'sine', vol: 0.6, slide: 45 }); noise(t, 0.12, { filter: 'lowpass', freq: 1200, vol: 0.35 }); tone(NOTE(96), t + 0.08, 0.5, { type: 'sine', vol: 0.12 }); },
  beep(t) { tone(NOTE(81), t, 0.12, { type: 'square', vol: 0.12, lp: 3000 }); },
  lastBeep(t) { tone(NOTE(93), t, 0.35, { type: 'square', vol: 0.14, lp: 3000 }); },
  answered(t) { tone(NOTE(86), t, 0.08, { type: 'sine', vol: 0.15 }); },
  fanfare(t) {
    const seq = [[67, 0], [72, 0.15], [76, 0.3], [79, 0.45], [76, 0.75], [79, 0.9], [84, 1.05]];
    seq.forEach(function (x) { tone(NOTE(x[0]), t + x[1], 0.5, { type: 'square', vol: 0.12, lp: 4000 }); tone(NOTE(x[0] - 12), t + x[1], 0.5, { type: 'triangle', vol: 0.12 }); });
  },
  drumroll(t) { for (let i = 0; i < 28; i++) noise(t + i * 0.05, 0.06, { filter: 'bandpass', freq: 1800, vol: 0.06 + i * 0.004 }); },
  plane(t) { tone(110, t, 2.2, { type: 'sawtooth', vol: 0.05, lp: 500, slide: 160, attack: 0.6 }); noise(t, 2.2, { filter: 'bandpass', freq: 800, sweep: 300, vol: 0.12 }); },
};
export function sfx(name, delay) {
  if (!ctx || !SFX[name]) return;
  SFX[name](ctx.currentTime + 0.01 + (delay || 0));
}

// ---------------- music (tiny step sequencer) ----------------
// Each pattern: bpm, steps per bar 16, chords (one per bar), and parts.
const C = { Cmaj7: [60, 64, 67, 71], Am7: [57, 60, 64, 67], Dm7: [62, 65, 69, 72], G7: [55, 59, 62, 65], Fmaj7: [53, 57, 60, 64], Em7: [52, 55, 59, 62], Am: [57, 60, 64], F: [53, 57, 60], G: [55, 59, 62], E: [52, 56, 59], C: [48, 52, 55] };
const PATTERNS = {
  // Bossa-flavored lobby groove.
  lobby: { bpm: 104, bars: ['Cmaj7', 'Am7', 'Dm7', 'G7'], bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0], rim: [1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0], shaker: true, chord: [1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0], melody: true },
  // Thinking music: steady pulse, a bit of tension.
  think: { bpm: 120, bars: ['Am', 'F', 'G', 'E'], bass: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0], rim: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], shaker: true, chord: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], pad: true },
  // Results: bouncy samba-ish.
  party: { bpm: 112, bars: ['C', 'Am', 'F', 'G'], bass: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 0, 0], rim: [0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1], kick: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], shaker: true, chord: [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], melody: true },
  final: { bpm: 90, bars: ['Am', 'Am', 'F', 'E'], bass: [1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], rim: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], roll: true, chord: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], pad: true },
};
const PENTA = [72, 74, 76, 79, 81, 84];
function playStep(p, s, t) {
  const sec = 60 / p.bpm / 4;
  const bar = Math.floor(s / 16) % p.bars.length, i = s % 16;
  const ch = C[p.bars[bar]];
  if (p.bass[i]) tone(NOTE(ch[0] - 12 + (i % 8 === 6 ? 7 : 0)), t, sec * 2.2, { type: 'triangle', vol: 0.35, lp: 700, bus: musicBus });
  if (p.chord[i]) ch.forEach(function (n) { tone(NOTE(n), t, sec * (p.pad ? 14 : 2.5), { type: p.pad ? 'sawtooth' : 'triangle', vol: p.pad ? 0.03 : 0.07, lp: p.pad ? 1200 : 2600, attack: p.pad ? 0.3 : 0.01, bus: musicBus }); });
  if (p.rim[i]) noise(t, 0.04, { filter: 'bandpass', freq: 2500, vol: 0.12, bus: musicBus });
  if (p.kick && p.kick[i]) tone(120, t, 0.18, { type: 'sine', vol: 0.5, slide: 45, bus: musicBus });
  if (p.shaker) noise(t, 0.03, { freq: 7000, vol: i % 2 ? 0.025 : 0.045, bus: musicBus });
  if (p.roll && i % 2 === 0) noise(t, 0.05, { filter: 'bandpass', freq: 1500, vol: 0.02 + (i / 16) * 0.05, bus: musicBus });
  if (p.melody && (i === 0 || i === 6 || i === 10 || (i === 13 && Math.random() < 0.5))) {
    const n = PENTA[Math.floor(Math.random() * PENTA.length)];
    tone(NOTE(n), t, sec * 3, { type: 'sine', vol: 0.09, bus: musicBus });
  }
}
export function music(name) {
  if (!ctx || current === name) return;
  current = name;
  clearInterval(timer);
  if (!name || !PATTERNS[name]) return;
  const p = PATTERNS[name];
  step = 0; nextTime = ctx.currentTime + 0.1;
  timer = setInterval(function () {
    const sec = 60 / p.bpm / 4;
    while (nextTime < ctx.currentTime + 0.15) { playStep(p, step, nextTime); nextTime += sec; step++; }
  }, 30);
}
