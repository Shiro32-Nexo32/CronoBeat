/**
 * Sintetizador procedural de Smooth Jazz (Rhodes suave + contrabajo cálido)
 * 100% offline, sin anuncios ni copyright, ideal como música tranquila en los menús.
 */

const CHORDS: { bass: number; notes: number[] }[] = [
  // Dm9 (D2, F3, A3, C4, E4)
  { bass: 73.42, notes: [174.61, 220.0, 261.63, 329.63] },
  // G13 (G2, F3, A3, B3, E4)
  { bass: 98.0, notes: [174.61, 220.0, 246.94, 329.63] },
  // Cmaj9 (C2, E3, G3, B3, D4)
  { bass: 65.41, notes: [164.81, 196.0, 246.94, 293.66] },
  // A7b13 (A2, G3, B3, C#4, F4)
  { bass: 110.0, notes: [196.0, 246.94, 277.18, 349.23] },
];

let ctx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let loopTimer: number | null = null;
let chordIndex = 0;
let isRunning = false;
let isMuted = false;

function ensureContext(): AudioContext | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!ctx) {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = isMuted ? 0 : 0.11;
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    return ctx;
  } catch {
    return null;
  }
}

function playSoftRhodesNote(
  audioCtx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  volume: number
) {
  if (!masterGain) return;
  const osc = audioCtx.createOscillator();
  const harmonic = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const env = audioCtx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, startTime);

  harmonic.type = 'triangle';
  harmonic.frequency.setValueAtTime(freq * 2, startTime);

  const harmGain = audioCtx.createGain();
  harmGain.gain.setValueAtTime(0.18, startTime);
  harmGain.gain.exponentialRampToValueAtTime(0.01, startTime + 0.6);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1150, startTime);
  filter.frequency.exponentialRampToValueAtTime(480, startTime + duration);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(volume, startTime + 0.08);
  env.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);

  osc.connect(filter);
  harmonic.connect(harmGain);
  harmGain.connect(filter);
  filter.connect(env);
  env.connect(masterGain);

  osc.start(startTime);
  harmonic.start(startTime);
  osc.stop(startTime + duration + 0.05);
  harmonic.stop(startTime + duration + 0.05);
}

function playWarmBass(
  audioCtx: AudioContext,
  freq: number,
  startTime: number,
  duration: number
) {
  if (!masterGain) return;
  const osc = audioCtx.createOscillator();
  const filter = audioCtx.createBiquadFilter();
  const env = audioCtx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, startTime);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(260, startTime);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(0.32, startTime + 0.04);
  env.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(filter);
  filter.connect(env);
  env.connect(masterGain);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
}

function scheduleBar() {
  if (!isRunning) return;
  const audioCtx = ensureContext();
  if (!audioCtx || audioCtx.state !== 'running') return;

  const chord = CHORDS[chordIndex % CHORDS.length];
  chordIndex += 1;

  const now = audioCtx.currentTime + 0.05;
  const barDuration = 3.2; // ~75 BPM relajado

  // Contrabajo en tiempo 1 y 3 (suave walking feel)
  playWarmBass(audioCtx, chord.bass, now, 1.5);
  playWarmBass(audioCtx, chord.bass * 1.498, now + 1.65, 1.4);

  // Acorde Rhodes arpegiado muy sutilmente
  chord.notes.forEach((n, idx) => {
    playSoftRhodesNote(audioCtx, n, now + idx * 0.045, barDuration - 0.15, 0.13);
  });

  // Pequeña respuesta melódica en tiempo 3
  const melodyNote = chord.notes[chord.notes.length - 1] * 2;
  playSoftRhodesNote(audioCtx, melodyNote, now + 1.9, 1.2, 0.05);
}

export function startJazzAmbient(): void {
  if (isRunning) {
    ensureContext();
    return;
  }
  isRunning = true;
  ensureContext();
  scheduleBar();
  loopTimer = window.setInterval(scheduleBar, 3200);
}

export function stopJazzAmbient(): void {
  isRunning = false;
  if (loopTimer !== null) {
    window.clearInterval(loopTimer);
    loopTimer = null;
  }
}

export function setJazzMuted(muted: boolean): void {
  isMuted = muted;
  if (masterGain && ctx) {
    masterGain.gain.setTargetAtTime(muted ? 0 : 0.11, ctx.currentTime, 0.12);
  }
}

export function getJazzMuted(): boolean {
  return isMuted;
}
