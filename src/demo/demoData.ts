import type { ParseResult, ReadEvent } from '../types/wrapped'

/** Small deterministic random generator so the demo looks the same every time. */
function rng(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Invented titles only. No real series, so nothing here is anyone's property.
const SERIES = [
  { t: 'Skyward Lanterns', g: ['Fantasy', 'Adventure', 'Shounen'], w: 9 },
  { t: 'The Quiet Tide Café', g: ['Slice of Life', 'Romance'], w: 5 },
  { t: 'Iron Orchard', g: ['Action', 'Sci-Fi'], w: 4 },
  { t: 'Letters From Platform 9', g: ['Drama', 'Romance'], w: 4 },
  { t: 'Rebirth of a Lazy Mage', g: ['Isekai', 'Fantasy', 'Comedy'], w: 3 },
  { t: 'Moonlit Detective Agency', g: ['Mystery', 'Supernatural'], w: 3 },
  { t: 'Block Party Brawlers', g: ['Action', 'Comedy'], w: 2 },
  { t: 'Seaside Summer', g: ['Slice of Life', 'Drama'], w: 2 },
  { t: 'Clockwork Hearts', g: ['Sci-Fi', 'Romance'], w: 2 },
  { t: 'Dungeon Gardener', g: ['Isekai', 'Adventure'], w: 2 },
  { t: 'Ghost Train Express', g: ['Horror', 'Mystery'], w: 1 },
  { t: 'Stage Lights', g: ['Drama', 'Music'], w: 1 },
]

export function buildDemo(): ParseResult {
  const rand = rng(42)
  const events: ReadEvent[] = []
  const start = new Date(2026, 0, 1).getTime()
  const totalW = SERIES.reduce((n, s) => n + s.w, 0)
  const pick = () => {
    let r = rand() * totalW
    for (const s of SERIES) {
      r -= s.w
      if (r <= 0) return s
    }
    return SERIES[0]
  }

  for (let day = 0; day < 330; day++) {
    // Reading comes in bursts: some quiet stretches, some long runs.
    const phase = Math.sin(day / 11) + rand() * 0.9
    if (phase < -0.2) continue
    const sessions = rand() < 0.3 ? 2 : 1
    for (let s = 0; s < sessions; s++) {
      const hour = rand() < 0.25 ? Math.floor(rand() * 4) + 1 : 18 + Math.floor(rand() * 6)
      let t = start + day * 86_400_000 + hour * 3_600_000 + Math.floor(rand() * 40) * 60_000
      const series = pick()
      const chapters = 1 + Math.floor(rand() * 5)
      for (let c = 0; c < chapters; c++) {
        const real = rand() < 0.6
        const dur = Math.round((4 + rand() * 12) * 60_000)
        t += dur
        events.push({
          mangaId: series.t,
          title: series.t,
          source: rand() < 0.7 ? 'DemoSource A' : 'DemoSource B',
          genres: series.g,
          timestamp: t,
          durationMs: dur,
          durationKind: real ? 'real' : 'estimated',
          chapterName: `Chapter ${c + 1}`,
        })
      }
    }
  }

  const times = events.map((e) => e.timestamp)
  return {
    format: 'tachibk',
    granularity: 'per-chapter',
    events,
    debug: {
      format: 'tachibk',
      fileName: 'demo-sample (invented data)',
      totalEntries: SERIES.length,
      parsedEntries: SERIES.length,
      failedEntries: 0,
      errors: [],
      fieldCounts: {},
      eventsWithRealDuration: events.filter((e) => e.durationKind === 'real').length,
      eventsWithEstimatedDuration: events.filter((e) => e.durationKind === 'estimated').length,
      eventsWithUnknownDuration: 0,
      eventsMissingTimestamp: 0,
      earliest: Math.min(...times),
      latest: Math.max(...times),
      notes: ['This is built-in sample data with invented titles, not a real backup.'],
    },
  }
}
