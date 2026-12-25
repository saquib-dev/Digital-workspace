import { AMBIENT_SOUNDS, computeAmbientChannelGain } from './pure-logic';
import type { AlarmSoundType, AmbientSoundId, AmbientSoundSettings } from './types';

let sharedAudioCtx: AudioContext | null = null;
let activeLoopInterval: number | null = null;
let activeSafetyTimeout: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => undefined);
  }
  return sharedAudioCtx;
}

export function playAlarmSoundCycle(soundType: AlarmSoundType = 'classic', volume = 0.22): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (soundType === 'gentle') {
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);
      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(volume * 0.8, now + idx * 0.22 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.22 + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.75);
    });
    return;
  }

  if (soundType === 'digital') {
    for (let i = 0; i < 4; i++) {
      const start = now + i * 0.18;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(i % 2 === 0 ? 960 : 1200, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(volume * 0.45, start + 0.015);
      gain.gain.linearRampToValueAtTime(0.001, start + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.12);
    }
    return;
  }

  // classic bell
  const freqs = [880, 1174.66];
  freqs.forEach((freq, idx) => {
    const start = now + idx * 0.28;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.6);
  });
}

export function playPomodoroChime(
  soundType: AlarmSoundType = 'gentle',
  isBreakEnd = false
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const volume = 0.2;

  if (soundType === 'digital' || soundType === 'classic') {
    playAlarmSoundCycle(soundType, volume);
    return;
  }

  // Gentle warm harmonic chime: ascending chord on focus complete, calm descending interval on break complete
  const notes = isBreakEnd ? [659.25, 587.33, 523.25] : [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.16;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.exponentialRampToValueAtTime(volume * 0.75, start + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.65);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + 0.7);
  });
}

export function stopAlarmLoop(): void {
  if (typeof window === 'undefined') return;
  if (activeLoopInterval !== null) {
    window.clearInterval(activeLoopInterval);
    activeLoopInterval = null;
  }
  if (activeSafetyTimeout !== null) {
    window.clearTimeout(activeSafetyTimeout);
    activeSafetyTimeout = null;
  }
}

export function startAlarmLoop(
  soundType: AlarmSoundType = 'classic',
  onAutoStop?: () => void
): () => void {
  stopAlarmLoop();
  playAlarmSoundCycle(soundType);
  if (typeof window !== 'undefined') {
    activeLoopInterval = window.setInterval(() => {
      playAlarmSoundCycle(soundType);
    }, 2200);
    activeSafetyTimeout = window.setTimeout(() => {
      stopAlarmLoop();
      onAutoStop?.();
    }, 10 * 60 * 1000);
  }
  return stopAlarmLoop;
}

export interface NotificationEnvironment {
  supported: boolean;
  permission: NotificationPermission | 'unsupported';
  isSecureContext: boolean;
  statusLabel: string;
}

export function getNotificationEnvironment(): NotificationEnvironment {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return {
      supported: false,
      permission: 'unsupported',
      isSecureContext: false,
      statusLabel: 'Browser notifications unavailable in this environment',
    };
  }
  const permission = Notification.permission;
  const statusLabel =
    permission === 'granted'
      ? 'Enabled'
      : permission === 'denied'
      ? 'Blocked in browser settings'
      : 'Not enabled yet';
  return {
    supported: true,
    permission,
    isSecureContext: window.isSecureContext,
    statusLabel,
  };
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'granted') return 'granted';
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export function sendBrowserNotification(
  title: string,
  body: string,
  tag?: string
): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    const n = new Notification(title, {
      body,
      tag: tag || `digitaldesk-${Date.now()}`,
    });
    n.onclick = () => {
      window.focus();
      n.close();
    };
    return true;
  } catch {
    return false;
  }
}

// ==========================================
// AMBIENT FOCUS SOUNDSCAPE SYNTHESIZER
// ==========================================

interface ActiveAmbientChannel {
  gainNode: GainNode;
  cleanup: () => void;
  stopTimer: number | null;
}

const activeAmbientChannels: Partial<Record<AmbientSoundId, ActiveAmbientChannel>> = {};
const AMBIENT_OUTPUT_SCALE = 0.28;

function createNoiseBuffer(
  ctx: AudioContext,
  seconds: number,
  color: 'white' | 'pink' | 'brown'
): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const output = buffer.getChannelData(0);

  if (color === 'white') {
    for (let i = 0; i < length; i++) {
      output[i] = (Math.random() * 2 - 1) * 0.65;
    }
    return buffer;
  }

  if (color === 'pink') {
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let b3 = 0;
    let b4 = 0;
    let b5 = 0;
    let b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.969 * b2 + white * 0.153852;
      b3 = 0.8665 * b3 + white * 0.3104856;
      b4 = 0.55 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.016898;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  // Brown noise
  let lastOut = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    lastOut = (lastOut + 0.02 * white) / 1.02;
    output[i] = lastOut * 3.2;
  }
  return buffer;
}

function createAmbientChannelGraph(
  ctx: AudioContext,
  id: AmbientSoundId
): { gainNode: GainNode; cleanup: () => void } {
  const masterGain = ctx.createGain();
  masterGain.gain.setValueAtTime(0, ctx.currentTime);
  masterGain.connect(ctx.destination);

  const nodesToDisconnect: AudioNode[] = [masterGain];
  const stoppables: Array<{ stop: () => void }> = [];
  const intervals: number[] = [];

  if (id === 'white-noise') {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 4, 'white');
    src.loop = true;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(90, ctx.currentTime);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(8800, ctx.currentTime);
    lp.Q.setValueAtTime(0.5, ctx.currentTime);

    src.connect(hp);
    hp.connect(lp);
    lp.connect(masterGain);
    src.start();

    stoppables.push(src);
    nodesToDisconnect.push(src, hp, lp);
  } else if (id === 'rain') {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 5, 'pink');
    src.loop = true;

    // Warm steady rain bed
    const bodyFilter = ctx.createBiquadFilter();
    bodyFilter.type = 'lowpass';
    bodyFilter.frequency.setValueAtTime(1450, ctx.currentTime);

    const bodyHp = ctx.createBiquadFilter();
    bodyHp.type = 'highpass';
    bodyHp.frequency.setValueAtTime(180, ctx.currentTime);

    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(0.85, ctx.currentTime);

    // Subtle rain patter texture
    const patterFilter = ctx.createBiquadFilter();
    patterFilter.type = 'bandpass';
    patterFilter.frequency.setValueAtTime(2900, ctx.currentTime);
    patterFilter.Q.setValueAtTime(0.65, ctx.currentTime);

    const patterGain = ctx.createGain();
    patterGain.gain.setValueAtTime(0.28, ctx.currentTime);

    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(0.18, ctx.currentTime);
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.setValueAtTime(0.1, ctx.currentTime);

    lfo.connect(lfoDepth);
    lfoDepth.connect(patterGain.gain);
    lfo.start();

    src.connect(bodyHp);
    bodyHp.connect(bodyFilter);
    bodyFilter.connect(bodyGain);
    bodyGain.connect(masterGain);

    src.connect(patterFilter);
    patterFilter.connect(patterGain);
    patterGain.connect(masterGain);

    src.start();
    stoppables.push(src, lfo);
    nodesToDisconnect.push(src, bodyHp, bodyFilter, bodyGain, patterFilter, patterGain, lfo, lfoDepth);
  } else if (id === 'forest') {
    const src = ctx.createBufferSource();
    src.buffer = createNoiseBuffer(ctx, 6, 'pink');
    src.loop = true;

    // Gentle wind through leaves
    const canopyFilter = ctx.createBiquadFilter();
    canopyFilter.type = 'bandpass';
    canopyFilter.frequency.setValueAtTime(520, ctx.currentTime);
    canopyFilter.Q.setValueAtTime(1.1, ctx.currentTime);

    const breezeLfo = ctx.createOscillator();
    breezeLfo.type = 'sine';
    breezeLfo.frequency.setValueAtTime(0.08, ctx.currentTime);
    const breezeDepth = ctx.createGain();
    breezeDepth.gain.setValueAtTime(260, ctx.currentTime);
    breezeLfo.connect(breezeDepth);
    breezeDepth.connect(canopyFilter.frequency);
    breezeLfo.start();

    const canopyGain = ctx.createGain();
    canopyGain.gain.setValueAtTime(0.8, ctx.currentTime);

    const floorFilter = ctx.createBiquadFilter();
    floorFilter.type = 'lowpass';
    floorFilter.frequency.setValueAtTime(280, ctx.currentTime);
    const floorGain = ctx.createGain();
    floorGain.gain.setValueAtTime(0.4, ctx.currentTime);

    src.connect(canopyFilter);
    canopyFilter.connect(canopyGain);
    canopyGain.connect(masterGain);

    src.connect(floorFilter);
    floorFilter.connect(floorGain);
    floorGain.connect(masterGain);
    src.start();

    // Occasional soft distant birdsong harmonics
    if (typeof window !== 'undefined') {
      const chirpNotes = [1760, 2093, 2349.32, 2637.02];
      const timer = window.setInterval(() => {
        try {
          if (ctx.state !== 'running') return;
          const baseFreq = chirpNotes[Math.floor(Math.random() * chirpNotes.length)];
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const chirpGain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(baseFreq, now);
          osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.14, now + 0.08);
          osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.96, now + 0.16);
          chirpGain.gain.setValueAtTime(0.0001, now);
          chirpGain.gain.linearRampToValueAtTime(0.045, now + 0.03);
          chirpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
          osc.connect(chirpGain);
          chirpGain.connect(masterGain);
          osc.start(now);
          osc.stop(now + 0.24);
        } catch {
          // ignore transient scheduling errors
        }
      }, 3400);
      intervals.push(timer);
    }

    stoppables.push(src, breezeLfo);
    nodesToDisconnect.push(src, canopyFilter, breezeLfo, breezeDepth, canopyGain, floorFilter, floorGain);
  } else {
    // cafe: warm low room bed + modulated mid conversational murmur + rare soft ceramic clink
    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = createNoiseBuffer(ctx, 6, 'brown');
    brownSrc.loop = true;

    const roomLp = ctx.createBiquadFilter();
    roomLp.type = 'lowpass';
    roomLp.frequency.setValueAtTime(480, ctx.currentTime);
    const roomGain = ctx.createGain();
    roomGain.gain.setValueAtTime(0.75, ctx.currentTime);

    const pinkSrc = ctx.createBufferSource();
    pinkSrc.buffer = createNoiseBuffer(ctx, 5, 'pink');
    pinkSrc.loop = true;

    const chatterFilter = ctx.createBiquadFilter();
    chatterFilter.type = 'bandpass';
    chatterFilter.frequency.setValueAtTime(720, ctx.currentTime);
    chatterFilter.Q.setValueAtTime(1.2, ctx.currentTime);

    const chatterGain = ctx.createGain();
    chatterGain.gain.setValueAtTime(0.32, ctx.currentTime);

    const modLfo = ctx.createOscillator();
    modLfo.type = 'sine';
    modLfo.frequency.setValueAtTime(0.31, ctx.currentTime);
    const modDepth = ctx.createGain();
    modDepth.gain.setValueAtTime(0.14, ctx.currentTime);
    modLfo.connect(modDepth);
    modDepth.connect(chatterGain.gain);
    modLfo.start();

    brownSrc.connect(roomLp);
    roomLp.connect(roomGain);
    roomGain.connect(masterGain);

    pinkSrc.connect(chatterFilter);
    chatterFilter.connect(chatterGain);
    chatterGain.connect(masterGain);

    brownSrc.start();
    pinkSrc.start();

    if (typeof window !== 'undefined') {
      const timer = window.setInterval(() => {
        try {
          if (ctx.state !== 'running') return;
          if (Math.random() > 0.55) return;
          const now = ctx.currentTime;
          const osc = ctx.createOscillator();
          const clinkGain = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(2400 + Math.random() * 550, now);
          clinkGain.gain.setValueAtTime(0.0001, now);
          clinkGain.gain.linearRampToValueAtTime(0.025, now + 0.006);
          clinkGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
          osc.connect(clinkGain);
          clinkGain.connect(masterGain);
          osc.start(now);
          osc.stop(now + 0.16);
        } catch {
          // ignore transient scheduling errors
        }
      }, 4200);
      intervals.push(timer);
    }

    stoppables.push(brownSrc, pinkSrc, modLfo);
    nodesToDisconnect.push(brownSrc, roomLp, roomGain, pinkSrc, chatterFilter, chatterGain, modLfo, modDepth);
  }

  return {
    gainNode: masterGain,
    cleanup: () => {
      intervals.forEach((idTimer) => {
        if (typeof window !== 'undefined') window.clearInterval(idTimer);
      });
      stoppables.forEach((node) => {
        try {
          node.stop();
        } catch {
          // already stopped
        }
      });
      nodesToDisconnect.forEach((node) => {
        try {
          node.disconnect();
        } catch {
          // already disconnected
        }
      });
    },
  };
}

export function syncAmbientAudio(settings: AmbientSoundSettings, playing: boolean): void {
  if (typeof window === 'undefined') return;
  const anyActive =
    playing &&
    AMBIENT_SOUNDS.some((s) => {
      const ch = settings.channels[s.id];
      return computeAmbientChannelGain(settings.masterVolume, ch?.volume ?? 0, Boolean(ch?.enabled), playing) > 0;
    });

  // Avoid initializing AudioContext before user ever triggers playback
  if (!anyActive && Object.keys(activeAmbientChannels).length === 0) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  for (const preset of AMBIENT_SOUNDS) {
    const ch = settings.channels[preset.id];
    const targetGain =
      computeAmbientChannelGain(
        settings.masterVolume,
        ch?.volume ?? 0,
        Boolean(ch?.enabled),
        playing
      ) * AMBIENT_OUTPUT_SCALE;

    const existing = activeAmbientChannels[preset.id];

    if (targetGain > 0) {
      if (existing) {
        if (existing.stopTimer !== null) {
          window.clearTimeout(existing.stopTimer);
          existing.stopTimer = null;
        }
        existing.gainNode.gain.setTargetAtTime(targetGain, now, 0.08);
      } else {
        try {
          const graph = createAmbientChannelGraph(ctx, preset.id);
          graph.gainNode.gain.setTargetAtTime(targetGain, now, 0.12);
          activeAmbientChannels[preset.id] = {
            gainNode: graph.gainNode,
            cleanup: graph.cleanup,
            stopTimer: null,
          };
        } catch {
          // ignore Web Audio construction failure in restricted environments
        }
      }
    } else if (existing) {
      existing.gainNode.gain.setTargetAtTime(0, now, 0.08);
      if (existing.stopTimer === null) {
        existing.stopTimer = window.setTimeout(() => {
          const handle = activeAmbientChannels[preset.id];
          if (handle) {
            handle.cleanup();
            delete activeAmbientChannels[preset.id];
          }
        }, 380);
      }
    }
  }
}

export function stopAllAmbientAudio(): void {
  if (typeof window === 'undefined') return;
  for (const preset of AMBIENT_SOUNDS) {
    const handle = activeAmbientChannels[preset.id];
    if (!handle) continue;
    if (handle.stopTimer !== null) {
      window.clearTimeout(handle.stopTimer);
    }
    handle.cleanup();
    delete activeAmbientChannels[preset.id];
  }
}

