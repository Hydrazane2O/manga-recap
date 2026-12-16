import { describe, expect, it } from 'vitest'
import { calculateStats } from './calculateStats'
import { normalizeGenres } from './genres'
import type { ReadEvent } from '../types/wrapped'

const MIN = 60_000
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).getTime()

function ev(p: Partial<ReadEvent> & { timestamp: number }): ReadEvent {
  return {
    mangaId: 'a',
    title: 'Alpha',
    source: 'S',
    genres: ['Action'],
    durationMs: 10 * MIN,
    durationKind: 'real',
    ...p,
  }
}

const wholeYear = { start: at(2026, 1, 1, 0), end: at(2026, 12, 31, 23) }

describe('normalizeGenres', () => {
  it('aliases, splits, drops junk and dedupes', () => {
    expect(normalizeGenres(['Sci-Fi', 'science fiction', 'Manga', 'action, Comedy', 'Shonen'])).toEqual([
      'Sci-Fi',
      'Action',
      'Comedy',
      'Shounen',
    ])
  })
})

describe('calculateStats', () => {
  it('filters by date range and totals hours', () => {
    const events = [
      ev({ timestamp: at(2025, 12, 31) }),
      ev({ timestamp: at(2026, 3, 1) }),
      ev({ timestamp: at(2026, 3, 2), durationMs: 50 * MIN }),
    ]
    const s = calculateStats(events, wholeYear, 'per-chapter')
    expect(s.eventCount).toBe(2)
    expect(s.totalMs).toBe(60 * MIN)
    expect(s.activeDays).toBe(2)
  })

  it('ranks series by time and computes shares', () => {
    const events = [
      ev({ timestamp: at(2026, 2, 1), mangaId: 'a', title: 'Alpha', durationMs: 90 * MIN }),
      ev({ timestamp: at(2026, 2, 2), mangaId: 'b', title: 'Beta', durationMs: 10 * MIN }),
    ]
    const s = calculateStats(events, wholeYear, 'per-chapter')
    expect(s.ranking).toBe('hours')
    expect(s.topSeries.map((x) => x.title)).toEqual(['Alpha', 'Beta'])
    expect(s.topSeriesShare).toBeCloseTo(0.9)
    expect(s.archetype.name).toBe('One-Series Loyalist')
  })

  it('finds the longest streak across a gap', () => {
    const days = [1, 2, 3, 5, 6, 7, 8, 9]
    const events = days.map((d) => ev({ timestamp: at(2026, 4, d) }))
    const s = calculateStats(events, wholeYear, 'per-chapter')
    expect(s.streak?.days).toBe(5)
    expect(new Date(s.streak!.start).getDate()).toBe(5)
    expect(new Date(s.streak!.end).getDate()).toBe(9)
    expect(s.streakApproximate).toBe(false)
  })

  it('uses late-night reading for the archetype', () => {
    const events = [
      ev({ timestamp: at(2026, 5, 1, 1), mangaId: 'a', genres: ['Drama'] }),
      ev({ timestamp: at(2026, 5, 2, 2), mangaId: 'b', genres: ['Drama'] }),
      ev({ timestamp: at(2026, 5, 3, 3), mangaId: 'c', genres: ['Drama'] }),
      ev({ timestamp: at(2026, 5, 4, 15), mangaId: 'd', genres: ['Drama'] }),
    ]
    const s = calculateStats(events, wholeYear, 'per-chapter')
    expect(s.archetype.name).toBe('Midnight Page-Turner')
  })

  it('falls back to recency and series counts when hours are unknown', () => {
    const events = [
      ev({ timestamp: at(2026, 6, 1), mangaId: 'a', title: 'Old', durationMs: 0, durationKind: 'unknown' }),
      ev({ timestamp: at(2026, 6, 9), mangaId: 'b', title: 'New', durationMs: 0, durationKind: 'unknown', genres: ['Romance'] }),
    ]
    const s = calculateStats(events, wholeYear, 'per-manga')
    expect(s.hoursAvailable).toBe(false)
    expect(s.ranking).toBe('recency')
    expect(s.topSeries[0].title).toBe('New')
    expect(s.genreUnit).toBe('series')
    expect(s.streakApproximate).toBe(true)
  })

  it('reports the estimated share of time', () => {
    const events = [
      ev({ timestamp: at(2026, 7, 1), durationMs: 30 * MIN, durationKind: 'real' }),
      ev({ timestamp: at(2026, 7, 2), durationMs: 10 * MIN, durationKind: 'estimated' }),
    ]
    const s = calculateStats(events, wholeYear, 'per-chapter')
    expect(s.estimatedShare).toBeCloseTo(0.25)
  })

  it('handles an empty range', () => {
    const s = calculateStats([], wholeYear, 'per-chapter')
    expect(s.empty).toBe(true)
    expect(s.streak).toBeNull()
    expect(s.topSeries).toEqual([])
  })
})
