import { GameSettings, WeatherMode } from '../types/studio';

let audioCtx: AudioContext | null = null;
let rainGain: GainNode | null = null;
let rainSource: AudioBufferSourceNode | null = null;
let rainFilter: BiquadFilterNode | null = null;

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio() {
  ensureContext();
}

function voiceStyleMul(settings: GameSettings): number {
  const pitch = settings.voicePitch || 1.0;
  switch (settings.voiceStyle) {
    case 'soft':
      return 0.88 * pitch;
    case 'bright':
      return 1.24 * pitch;
    case 'deep':
      return 0.68 * pitch;
    case 'classic':
      return 1.0 * pitch;
    case 'auto':
    default:
      return 1.05 * pitch;
  }
}

export function playFootstep(
  surface: 'grass' | 'stone' | 'wood',
  settings: GameSettings
) {
  if (!settings.sfxFootsteps || settings.masterVolume <= 0.01) return;
  const ctx = ensureContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const vol = Math.min(0.26, settings.masterVolume * 0.22);

  // Short filtered noise burst + subtle low thud depending on surface
  const bufSize = Math.floor(ctx.sampleRate * 0.075);
  const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufSize; i++) {
    const env = Math.exp(-i / (bufSize * 0.35));
    data[i] = (Math.random() * 2 - 1) * env;
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  if (surface === 'grass') {
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(620 + Math.random() * 140, now);
    filter.Q.value = 1.4;
  } else if (surface === 'wood') {
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(340 + Math.random() * 60, now);
    filter.Q.value = 2.6;
  } else {
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(980 + Math.random() * 180, now);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  noise.start(now);

  if (surface === 'stone' || surface === 'wood') {
    const osc = ctx.createOscillator();
    const oGain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(surface === 'wood' ? 145 : 195, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.055);
    oGain.gain.setValueAtTime(vol * 0.65, now);
    oGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(oGain);
    oGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}

export function playJump(settings: GameSettings, isBouncePad = false) {
  if (settings.masterVolume <= 0.01) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = isBouncePad ? 'sine' : 'triangle';
  const baseF = isBouncePad ? 240 : 175;
  const topF = isBouncePad ? 680 : 390;
  osc.frequency.setValueAtTime(baseF, now);
  osc.frequency.exponentialRampToValueAtTime(topF, now + (isBouncePad ? 0.22 : 0.13));

  const vol = Math.min(0.32, settings.masterVolume * (isBouncePad ? 0.34 : 0.2));
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + (isBouncePad ? 0.25 : 0.14));

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + (isBouncePad ? 0.26 : 0.15));
}

export function playUiClick(settings: GameSettings) {
  if (!settings.sfxUi || settings.masterVolume <= 0.01) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(620, now);
  osc.frequency.exponentialRampToValueAtTime(420, now + 0.045);

  const vol = Math.min(0.2, settings.masterVolume * 0.16);
  gain.gain.setValueAtTime(vol, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.05);
}

export function playVoiceChime(settings: GameSettings) {
  if (settings.voiceStyle === 'silent' || settings.masterVolume <= 0.01) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const mul = voiceStyleMul(settings);
  const notes = [330, 415, 495];
  const vol = Math.min(0.22, settings.masterVolume * 0.18);

  notes.forEach((n, i) => {
    const t = now + i * 0.07;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = settings.voiceStyle === 'soft' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(n * mul, t);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  });
}

export function updateWeatherAmbience(weather: WeatherMode, settings: GameSettings) {
  if (!audioCtx) return;
  const shouldPlay =
    settings.ambientAudio &&
    settings.masterVolume > 0.01 &&
    (weather === 'rain' || weather === 'storm');

  if (!shouldPlay) {
    if (rainGain && audioCtx) {
      rainGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.2);
    }
    return;
  }

  const ctx = ensureContext();
  if (!ctx) return;

  if (!rainSource || !rainGain || !rainFilter) {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.03 * white) / 1.03;
      data[i] = lastOut * 2.5 + white * 0.25;
    }

    rainSource = ctx.createBufferSource();
    rainSource.buffer = buf;
    rainSource.loop = true;

    rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'bandpass';
    rainFilter.frequency.value = weather === 'storm' ? 900 : 1350;
    rainFilter.Q.value = 0.7;

    rainGain = ctx.createGain();
    rainGain.gain.value = 0;

    rainSource.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(ctx.destination);
    rainSource.start();
  }

  rainFilter.frequency.setTargetAtTime(weather === 'storm' ? 880 : 1350, ctx.currentTime, 0.25);
  const targetVol = Math.min(0.16, settings.masterVolume * (weather === 'storm' ? 0.16 : 0.11));
  rainGain.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.3);
}

export function disposeAudioEngine() {
  if (rainSource) {
    try {
      rainSource.stop();
    } catch {
      // ignore
    }
    rainSource = null;
  }
  rainGain = null;
  rainFilter = null;
  if (audioCtx) {
    audioCtx.close().catch(() => {});
    audioCtx = null;
  }
}
