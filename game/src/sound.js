// Every sound is made in the browser at play time: short oscillator and noise envelopes, no audio
// files to download. The context waits for the first click or key, as browsers require.
let context = null;
let master = null;
let noiseBuffer = null;

function ensure() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return context;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  context = new Ctor();
  master = context.createGain();
  master.gain.value = 0.35;
  master.connect(context.destination);
  const length = Math.floor(context.sampleRate * 0.5);
  noiseBuffer = context.createBuffer(1, length, context.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
  return context;
}

function tone(frequency, duration, { type = 'sine', gain = 0.25, slide = 0, delay = 0 } = {}) {
  if (!context) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  if (slide !== 0) osc.frequency.exponentialRampToValueAtTime(Math.max(30, frequency + slide), start + duration);
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp).connect(master);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

function noise(duration, { gain = 0.2, lowpass = 1400, delay = 0 } = {}) {
  if (!context || !noiseBuffer) return;
  const start = context.currentTime + delay;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(lowpass, start);
  filter.frequency.exponentialRampToValueAtTime(Math.max(180, lowpass * 0.35), start + duration);
  const amp = context.createGain();
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter).connect(amp).connect(master);
  source.start(start);
  source.stop(start + duration + 0.02);
}

/** Play one named cue. Unknown names are silent, so the rules can ask freely. */
export function play(name) {
  if (!ensure() || !context) return;
  switch (name) {
    case 'mine':
      noise(0.11, { gain: 0.22, lowpass: 1900 });
      tone(180, 0.08, { type: 'square', gain: 0.06, slide: -90 });
      break;
    case 'place':
      noise(0.07, { gain: 0.16, lowpass: 900 });
      tone(120, 0.09, { type: 'triangle', gain: 0.12, slide: -40 });
      break;
    case 'flip':
      tone(220, 0.5, { type: 'sine', gain: 0.2, slide: 620 });
      tone(330, 0.42, { type: 'triangle', gain: 0.1, slide: 420, delay: 0.04 });
      noise(0.32, { gain: 0.08, lowpass: 2600 });
      break;
    case 'shard':
      tone(880, 0.26, { type: 'sine', gain: 0.2 });
      tone(1320, 0.34, { type: 'sine', gain: 0.14, delay: 0.07 });
      tone(1760, 0.42, { type: 'sine', gain: 0.09, delay: 0.14 });
      break;
    case 'hurt':
      tone(160, 0.32, { type: 'sawtooth', gain: 0.16, slide: -90 });
      noise(0.25, { gain: 0.14, lowpass: 700 });
      break;
    case 'won':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.55, { type: 'triangle', gain: 0.16, delay: i * 0.12 }));
      tone(1318, 0.8, { type: 'sine', gain: 0.1, delay: 0.5 });
      break;
    case 'lost':
      [330, 262, 196, 147].forEach((f, i) => tone(f, 0.5, { type: 'sine', gain: 0.16, delay: i * 0.14 }));
      break;
    case 'start':
      tone(392, 0.2, { type: 'triangle', gain: 0.14 });
      tone(587, 0.3, { type: 'triangle', gain: 0.12, delay: 0.1 });
      break;
    case 'select':
      tone(520, 0.06, { type: 'square', gain: 0.05 });
      break;
    default:
      break;
  }
}
