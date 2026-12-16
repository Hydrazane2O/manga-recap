import { describe, expect, it } from 'vitest'
import { applyEstimatedDurations } from './durations'
import type { ReadEvent } from '../types/wrapped'

const MIN = 60_000
const T0 = Date.UTC(2026, 4, 1, 12)

function ev(_i: number, tMin: number, kind: ReadEvent['durationKind'], durMin = 0): ReadEvent {
  return {
    mangaId: 'm', title: 'M', source: 's', genres: [],
    timestamp: T0 + tMin * MIN, durationMs: durMin * MIN, durationKind: kind,
  }
}

describe('applyEstimatedDurations', () => {
  it('learns the typical chapter length from recorded reading', () => {
    // 25 recorded chapters of 12 minutes -> typical = 12, floor = 6
    const real = Array.from({ length: 25 }, (_, i) => ev(i, i * 1000, 'real', 12))
    const burst = [ev(100, 99_000, 'estimated'), ev(101, 99_000 + 0.1, 'estimated')] // seconds apart
    const lone = ev(102, 500_000, 'estimated') // long gap after the burst
    const info = applyEstimatedDurations([...real, ...burst, lone])
    expect(info.basis).toBe('your recorded reading')
    expect(info.typicalMs).toBe(12 * MIN)
    expect(burst[1].durationMs).toBe(6 * MIN) // quick burst still gets the minimum
    expect(lone.durationMs).toBe(12 * MIN) // long gap gets the typical length
  })

  it('uses a standard default when there is little recorded data', () => {
    const e = [ev(0, 0, 'estimated'), ev(1, 10, 'estimated')]
    const info = applyEstimatedDurations(e)
    expect(info.basis).toBe('a standard default')
    expect(info.typicalMs).toBe(6 * MIN)
    expect(e[1].durationMs).toBe(10 * MIN) // believable gap is used as-is
  })

  it('never changes recorded times', () => {
    const e = [ev(0, 0, 'real', 3), ev(1, 1, 'estimated')]
    applyEstimatedDurations(e)
    expect(e[0].durationMs).toBe(3 * MIN)
    expect(e[0].durationKind).toBe('real')
  })
})
