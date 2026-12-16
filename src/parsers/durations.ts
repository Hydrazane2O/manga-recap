import type { ReadEvent } from '../types/wrapped'

const MIN = 60_000
/** A gap longer than this means the reader took a break; it is not reading time. */
export const SESSION_GAP_CAP_MS = 25 * MIN
/** Typical chapter length when the backup has too little recorded time to learn from. */
export const DEFAULT_TYPICAL_MS = 6 * MIN
/** How many recorded chapters we need before trusting them to set the typical length. */
export const MIN_REAL_SAMPLES = 20

const TYPICAL_MIN_MS = 2 * MIN
const TYPICAL_MAX_MS = 20 * MIN

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export interface EstimateInfo {
  /** The chapter length used when there is nothing better to go on. */
  typicalMs: number
  /** Where that typical length came from. */
  basis: 'your recorded reading' | 'a standard default'
  /** The shortest time any single chapter is given. */
  floorMs: number
}

/**
 * Fill in time for chapters the app did not record.
 *
 * 1. Work out a "typical chapter" length. If the backup has enough recorded
 *    chapters, use their median, so a slow reader gets longer estimates and a
 *    fast reader gets shorter ones. Otherwise use a standard default.
 * 2. For each unrecorded chapter, look at the gap since the previous read.
 *    If it is a believable reading gap (at most 25 minutes), use it, but never
 *    less than half a typical chapter, because chapters marked read in a quick
 *    burst still took some time. Longer gaps or a first read use the typical length.
 *
 * Recorded times are never changed. Mutates and returns the info.
 */
export function applyEstimatedDurations(events: ReadEvent[]): EstimateInfo {
  const real = events.filter((e) => e.durationKind === 'real' && e.durationMs > 0).map((e) => e.durationMs)
  const learned = real.length >= MIN_REAL_SAMPLES
  const typicalMs = learned
    ? Math.min(TYPICAL_MAX_MS, Math.max(TYPICAL_MIN_MS, median(real)))
    : DEFAULT_TYPICAL_MS
  const floorMs = Math.max(2 * MIN, typicalMs / 2)

  const sorted = [...events].sort((a, b) => a.timestamp - b.timestamp)
  let prev: ReadEvent | undefined
  for (const ev of sorted) {
    if (ev.durationKind !== 'real') {
      const gap = prev ? ev.timestamp - prev.timestamp : Infinity
      ev.durationMs = gap <= SESSION_GAP_CAP_MS ? Math.max(gap, floorMs) : typicalMs
      ev.durationKind = 'estimated'
    }
    prev = ev
  }
  return { typicalMs, floorMs, basis: learned ? 'your recorded reading' : 'a standard default' }
}
