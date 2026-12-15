import { KdsChimeTone, RestaurantSettings, Station } from '../types';
import type { KdsTicket } from './kds';

export const KDS_CHIME_TONES: readonly KdsChimeTone[] = ['double', 'bell', 'ding'];

export interface NormalizedKdsChimeSettings {
  enabled: boolean;
  tone: KdsChimeTone;
  volume: number; // 0 to 100
}

export type ChimePlayStatus = 'played' | 'muted' | 'blocked' | 'unsupported';

export interface ChimePlayResult {
  ok: boolean;
  status: ChimePlayStatus;
}

export function normalizeKdsChimeSettings(
  settings?: Partial<
    Pick<RestaurantSettings, 'kdsChimeEnabled' | 'kdsChimeTone' | 'kdsChimeVolume'>
  >
): NormalizedKdsChimeSettings {
  const enabled = settings?.kdsChimeEnabled !== false;
  const rawTone = settings?.kdsChimeTone;
  const tone: KdsChimeTone =
    rawTone === 'bell' || rawTone === 'double' || rawTone === 'ding'
      ? rawTone
      : 'double';

  const rawVol = settings?.kdsChimeVolume;
  const volume =
    typeof rawVol === 'number' && Number.isFinite(rawVol)
      ? Math.max(0, Math.min(100, Math.round(rawVol)))
      : 80;

  return { enabled, tone, volume };
}

/**
 * Pure detector for newly arrived KDS tickets.
 * Mutate nothing; returns:
 * - `newForFilter`: newly unseen active tickets matching `stationFilter`
 * - `allUnseenActiveIds`: all unseen active ticket IDs (to mark known regardless of station filter)
 * - `allKnownIds`: combined unseen active + recall ticket IDs so recalled tickets never chime falsely
 */
export function detectNewKdsTickets(
  knownIds: ReadonlySet<string>,
  activeTickets: readonly Pick<KdsTicket, 'id' | 'station' | 'orderNumber' | 'sentAt'>[],
  stationFilter: 'all' | Station,
  recallTickets: readonly Pick<KdsTicket, 'id'>[] = []
): {
  newForFilter: Array<Pick<KdsTicket, 'id' | 'station' | 'orderNumber' | 'sentAt'>>;
  idsToAcknowledge: string[];
} {
  const newForFilter: Array<Pick<KdsTicket, 'id' | 'station' | 'orderNumber' | 'sentAt'>> = [];
  const idsToAcknowledge: string[] = [];

  for (const ticket of activeTickets) {
    if (!knownIds.has(ticket.id)) {
      idsToAcknowledge.push(ticket.id);
      if (stationFilter === 'all' || ticket.station === stationFilter) {
        newForFilter.push(ticket);
      }
    }
  }

  for (const r of recallTickets) {
    if (!knownIds.has(r.id)) {
      idsToAcknowledge.push(r.id);
    }
  }

  return { newForFilter, idsToAcknowledge };
}

let sharedAudioContext: AudioContext | null = null;
let lastAutoChimeAtMs = 0;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    AudioContext?: typeof AudioContext;
    webkitAudioContext?: typeof AudioContext;
  };
  const AudioCtx = win.AudioContext || win.webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    try {
      sharedAudioContext = new AudioCtx();
    } catch {
      return null;
    }
  }
  return sharedAudioContext;
}

export async function unlockKdsAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return false;
    }
  }
  return ctx.state === 'running';
}

export function isKdsAudioSuspended(): boolean {
  const ctx = getAudioContext();
  return Boolean(ctx && ctx.state === 'suspended');
}

function scheduleTone(
  ctx: AudioContext,
  masterGain: GainNode,
  freqHz: number,
  startTime: number,
  durationSec: number,
  peakAmplitude: number,
  waveform: OscillatorType = 'triangle',
  overtoneRatio = 2
) {
  const osc = ctx.createOscillator();
  const harmonic = ctx.createOscillator();
  const env = ctx.createGain();
  const harmGain = ctx.createGain();

  osc.type = waveform;
  osc.frequency.setValueAtTime(freqHz, startTime);

  harmonic.type = 'sine';
  harmonic.frequency.setValueAtTime(freqHz * overtoneRatio, startTime);
  harmGain.gain.setValueAtTime(0.28, startTime);

  env.gain.setValueAtTime(0.0001, startTime);
  env.gain.linearRampToValueAtTime(Math.max(0.0005, peakAmplitude), startTime + 0.01);
  env.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec);

  osc.connect(env);
  harmonic.connect(harmGain);
  harmGain.connect(env);
  env.connect(masterGain);

  osc.start(startTime);
  harmonic.start(startTime);
  osc.stop(startTime + durationSec + 0.02);
  harmonic.stop(startTime + durationSec + 0.02);
}

export async function playKdsChime(
  tone: KdsChimeTone,
  volumePercent: number,
  options?: { force?: boolean }
): Promise<ChimePlayResult> {
  const clampedVol = Math.max(0, Math.min(100, Math.round(volumePercent)));
  if (!options?.force && clampedVol <= 0) {
    return { ok: false, status: 'muted' };
  }

  // Deduplicate rapid double-triggers (e.g. React StrictMode double effect)
  const nowMs = Date.now();
  if (!options?.force && nowMs - lastAutoChimeAtMs < 350) {
    return { ok: true, status: 'played' };
  }

  const ctx = getAudioContext();
  if (!ctx) {
    return { ok: false, status: 'unsupported' };
  }

  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return { ok: false, status: 'blocked' };
    }
  }

  if (ctx.state !== 'running') {
    return { ok: false, status: 'blocked' };
  }

  if (!options?.force) {
    lastAutoChimeAtMs = nowMs;
  }

  const effectiveVol = options?.force && clampedVol === 0 ? 0.5 : clampedVol / 100;
  const master = ctx.createGain();
  master.gain.setValueAtTime(effectiveVol * 0.45, ctx.currentTime);
  master.connect(ctx.destination);

  const t0 = ctx.currentTime + 0.01;
  if (tone === 'bell') {
    // Classic bright kitchen pass bell
    scheduleTone(ctx, master, 1567.98, t0, 0.65, 0.9, 'sine', 2.0);
    scheduleTone(ctx, master, 2349.32, t0, 0.38, 0.3, 'sine', 1.5);
  } else if (tone === 'ding') {
    // Crisp high single kitchen ding
    scheduleTone(ctx, master, 1046.5, t0, 0.45, 0.9, 'triangle', 1.5);
  } else {
    // Default 'double': pleasant two-note restaurant chime (E5 -> A5)
    scheduleTone(ctx, master, 659.25, t0, 0.22, 0.85, 'triangle', 2.0);
    scheduleTone(ctx, master, 880.0, t0 + 0.14, 0.52, 0.95, 'triangle', 2.0);
  }

  return { ok: true, status: 'played' };
}
