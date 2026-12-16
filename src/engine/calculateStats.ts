import type { Granularity, ReadEvent } from '../types/wrapped'
import { normalizeGenres } from './genres'

/** Epoch milliseconds, inclusive on both ends. */
export interface DateRange {
  start: number
  end: number
}

export interface RankedSeries {
  mangaId: string
  title: string
  coverUrl?: string
  source: string
  genres: string[]
  ms: number
  reads: number
  firstRead: number
  lastRead: number
}

export interface RankedItem {
  name: string
  /** Milliseconds when ranking by hours, otherwise a count of series. */
  value: number
  share: number
}

export interface Archetype {
  name: string
  tagline: string
  evidence: string[]
}

export interface RecapStats {
  range: DateRange
  granularity: Granularity
  empty: boolean
  eventCount: number
  seriesCount: number
  activeDays: number
  totalMs: number
  /** True when at least some reads in range have a real or estimated duration. */
  hoursAvailable: boolean
  /** Share of total reading time that came from estimates (0 to 1). */
  estimatedShare: number
  unknownEvents: number
  /** What the series ranking is based on. */
  ranking: 'hours' | 'recency'
  /** Every series in range, in ranking order. */
  allSeries: RankedSeries[]
  realMs: number
  estimatedMs: number
  realEvents: number
  estimatedEvents: number
  topSeries: RankedSeries[]
  topSeriesShare: number
  top5Share: number
  genres: RankedItem[]
  genreUnit: 'hours' | 'series'
  sources: RankedItem[]
  streak: { days: number; start: number; end: number } | null
  /** True when per-day data is thin (one timestamp per manga), so streaks undercount. */
  streakApproximate: boolean
  busiestWeekday: { name: string; share: number } | null
  peakHour: { hour: number; label: string } | null
  busiestMonth: { name: string } | null
  bestDay: { date: number; ms: number; reads: number } | null
  daypart: { name: string; share: number } | null
  archetype: Archetype
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

/** Whole local-calendar days since the epoch, so streaks follow the reader's own midnight. */
function localDayNumber(ts: number): number {
  const d = new Date(ts)
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000)
}

function hourLabel(h: number): string {
  const suffix = h < 12 ? 'AM' : 'PM'
  const h12 = h % 12 === 0 ? 12 : h % 12
  return `${h12} ${suffix}`
}

function argmax(values: number[]): number {
  let best = -1
  let bestVal = 0
  values.forEach((v, i) => {
    if (v > bestVal) {
      best = i
      bestVal = v
    }
  })
  return best
}

const ROMANCE = ['Romance', 'Josei', 'Shoujo']
const ISEKAI = ['Isekai']
const SHONEN = ['Shounen', 'Action', 'Adventure', 'Martial Arts', 'Supernatural']

function pickArchetype(i: {
  topShare: number
  top5Share: number
  seriesCount: number
  nightShare: number
  topGenres: string[]
  longestStreak: number
  hoursAvailable: boolean
  streakApproximate: boolean
}): Archetype {
  const pct = (x: number) => `${Math.round(x * 100)}%`
  const top3 = i.topGenres.slice(0, 3)
  const has = (set: string[]) => top3.some((g) => set.includes(g))

  if (i.hoursAvailable && i.topShare >= 0.4 && i.seriesCount >= 2) {
    return {
      name: 'One-Series Loyalist',
      tagline: 'You found your series and you are not letting go.',
      evidence: [`${pct(i.topShare)} of your reading time went to a single series.`],
    }
  }
  if (i.hoursAvailable && i.nightShare >= 0.35) {
    const romantic = has(ROMANCE)
    return {
      name: romantic ? 'Midnight Hopeless Romantic' : 'Midnight Page-Turner',
      tagline: romantic
        ? 'Late nights, soft lighting, and one more love story.'
        : 'The best chapters are read after everyone is asleep.',
      evidence: [
        `${pct(i.nightShare)} of your reading happened between midnight and 5 AM.`,
        ...(romantic ? [`Romance-leaning genres are in your top 3.`] : []),
      ],
    }
  }
  if (has(ISEKAI)) {
    return {
      name: 'Isekai Escapist',
      tagline: 'Why live in this world when another one is one chapter away?',
      evidence: [`Isekai is one of your top 3 genres: ${top3.join(', ')}.`],
    }
  }
  if (has(ROMANCE)) {
    return {
      name: 'Hopeless Romantic',
      tagline: 'You are here for the feelings, and the feelings delivered.',
      evidence: [`Your top genres lean romantic: ${top3.join(', ')}.`],
    }
  }
  if (has(SHONEN) && (i.longestStreak >= 7 || i.hoursAvailable)) {
    return {
      name: 'Shonen Marathoner',
      tagline: 'Power-ups, rivals, and a very long list of chapters to get through.',
      evidence: [`Your top genres: ${top3.join(', ')}.`],
    }
  }
  if (i.seriesCount >= 40 && i.top5Share < 0.35) {
    return {
      name: 'Serial Sampler',
      tagline: 'A little of everything, and a lot of first chapters.',
      evidence: [
        `You read ${i.seriesCount} different series.`,
        `Your top 5 made up only ${pct(i.top5Share)} of the total.`,
      ],
    }
  }
  if (i.longestStreak >= 30 && !i.streakApproximate) {
    return {
      name: 'Daily Devotee',
      tagline: 'Rain or shine, you showed up for your chapters.',
      evidence: [`Your longest streak was ${i.longestStreak} days in a row.`],
    }
  }
  return {
    name: 'Steady Reader',
    tagline: 'No drama, just a healthy and consistent reading habit.',
    evidence: [`You read ${i.seriesCount} series over the period.`],
  }
}

export function calculateStats(
  all: ReadEvent[],
  range: DateRange,
  granularity: Granularity,
): RecapStats {
  const events = all.filter((e) => e.timestamp >= range.start && e.timestamp <= range.end)
  const hoursAvailable = events.some((e) => e.durationKind !== 'unknown' && e.durationMs > 0)
  const weight = (e: ReadEvent) => (hoursAvailable ? e.durationMs : 1)

  let totalMs = 0
  let estimatedMs = 0
  let realMs = 0
  let realEvents = 0
  let estimatedEvents = 0
  let unknownEvents = 0
  const seriesMap = new Map<string, RankedSeries>()
  const days = new Set<number>()
  const weekday = new Array<number>(7).fill(0)
  const hour = new Array<number>(24).fill(0)
  const month = new Array<number>(12).fill(0)
  const perDay = new Map<number, { ms: number; reads: number }>()
  const sourceWeight = new Map<string, number>()
  let totalWeight = 0

  for (const e of events) {
    const w = weight(e)
    totalWeight += w
    if (e.durationKind === 'unknown') unknownEvents++
    else {
      totalMs += e.durationMs
      if (e.durationKind === 'estimated') {
        estimatedMs += e.durationMs
        estimatedEvents++
      } else {
        realMs += e.durationMs
        realEvents++
      }
    }

    const d = new Date(e.timestamp)
    const dayNum = localDayNumber(e.timestamp)
    days.add(dayNum)
    weekday[d.getDay()] += w
    hour[d.getHours()] += w
    month[d.getMonth()] += w
    const pd = perDay.get(dayNum) ?? { ms: 0, reads: 0 }
    pd.ms += e.durationMs
    pd.reads += 1
    perDay.set(dayNum, pd)
    sourceWeight.set(e.source, (sourceWeight.get(e.source) ?? 0) + w)

    const s = seriesMap.get(e.mangaId)
    if (s) {
      s.ms += e.durationMs
      s.reads += 1
      s.firstRead = Math.min(s.firstRead, e.timestamp)
      s.lastRead = Math.max(s.lastRead, e.timestamp)
    } else {
      seriesMap.set(e.mangaId, {
        mangaId: e.mangaId,
        title: e.title,
        coverUrl: e.coverUrl,
        source: e.source,
        genres: normalizeGenres(e.genres),
        ms: e.durationMs,
        reads: 1,
        firstRead: e.timestamp,
        lastRead: e.timestamp,
      })
    }
  }

  const series = [...seriesMap.values()]
  const ranked = hoursAvailable
    ? [...series].sort((a, b) => b.ms - a.ms || b.reads - a.reads)
    : [...series].sort((a, b) => b.lastRead - a.lastRead)
  const topSeries = ranked.slice(0, 5)
  const seriesWeight = (s: RankedSeries) => (hoursAvailable ? s.ms : s.reads)
  const sumWeights = series.reduce((n, s) => n + seriesWeight(s), 0)
  const topSeriesShare = hoursAvailable && sumWeights ? seriesWeight(ranked[0]) / sumWeights : 0
  const top5Share = sumWeights
    ? topSeries.reduce((n, s) => n + seriesWeight(s), 0) / sumWeights
    : 0

  // Genres: full time of each series counts toward each of its genres.
  const genreMap = new Map<string, number>()
  for (const s of series) {
    const v = hoursAvailable ? s.ms : 1
    for (const g of s.genres) genreMap.set(g, (genreMap.get(g) ?? 0) + v)
  }
  const genreTotal = [...genreMap.values()].reduce((a, b) => a + b, 0)
  const toItems = (m: Map<string, number>, total: number): RankedItem[] =>
    [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, value]) => ({ name, value, share: total ? value / total : 0 }))
  const genres = toItems(genreMap, genreTotal)
  const sources = toItems(sourceWeight, totalWeight)

  // Longest run of consecutive local days with a read.
  const sortedDays = [...days].sort((a, b) => a - b)
  let streak: RecapStats['streak'] = null
  let runStart = 0
  for (let k = 0; k < sortedDays.length; k++) {
    if (k > 0 && sortedDays[k] !== sortedDays[k - 1] + 1) runStart = k
    const len = k - runStart + 1
    if (!streak || len > streak.days) {
      streak = {
        days: len,
        start: sortedDays[runStart] * 86_400_000,
        end: sortedDays[k] * 86_400_000,
      }
    }
  }
  // Day numbers are UTC-midnight stand-ins; shift to local midnight for display.
  if (streak) {
    const shift = (utcMs: number) => {
      const u = new Date(utcMs)
      return new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()).getTime()
    }
    streak = { days: streak.days, start: shift(streak.start), end: shift(streak.end) }
  }

  const wdTotal = weekday.reduce((a, b) => a + b, 0)
  const wd = argmax(weekday)
  const hr = argmax(hour)
  const mo = argmax(month)
  const nightShare = totalWeight ? (hour[0] + hour[1] + hour[2] + hour[3] + hour[4]) / totalWeight : 0
  const parts = [
    { name: 'late night (12–5 AM)', v: hour.slice(0, 5).reduce((a, b) => a + b, 0) },
    { name: 'morning', v: hour.slice(5, 12).reduce((a, b) => a + b, 0) },
    { name: 'afternoon', v: hour.slice(12, 18).reduce((a, b) => a + b, 0) },
    { name: 'evening', v: hour.slice(18, 24).reduce((a, b) => a + b, 0) },
  ]
  const bestPart = parts.reduce((a, b) => (b.v > a.v ? b : a), parts[0])

  let bestDay: RecapStats['bestDay'] = null
  for (const [dayNum, v] of perDay) {
    const better = hoursAvailable ? v.ms > (bestDay?.ms ?? -1) : v.reads > (bestDay?.reads ?? -1)
    if (better) {
      const u = new Date(dayNum * 86_400_000)
      bestDay = {
        date: new Date(u.getUTCFullYear(), u.getUTCMonth(), u.getUTCDate()).getTime(),
        ms: v.ms,
        reads: v.reads,
      }
    }
  }

  const streakApproximate = granularity === 'per-manga'
  const archetype = pickArchetype({
    topShare: topSeriesShare,
    top5Share,
    seriesCount: series.length,
    nightShare,
    topGenres: genres.map((g) => g.name),
    longestStreak: streak?.days ?? 0,
    hoursAvailable,
    streakApproximate,
  })

  return {
    range,
    granularity,
    empty: events.length === 0,
    eventCount: events.length,
    seriesCount: series.length,
    activeDays: days.size,
    totalMs,
    hoursAvailable,
    estimatedShare: totalMs ? estimatedMs / totalMs : 0,
    unknownEvents,
    ranking: hoursAvailable ? 'hours' : 'recency',
    allSeries: ranked,
    realMs,
    estimatedMs,
    realEvents,
    estimatedEvents,
    topSeries,
    topSeriesShare,
    top5Share,
    genres,
    genreUnit: hoursAvailable ? 'hours' : 'series',
    sources,
    streak,
    streakApproximate,
    busiestWeekday: wd >= 0 && wdTotal ? { name: WEEKDAYS[wd], share: weekday[wd] / wdTotal } : null,
    peakHour: hr >= 0 ? { hour: hr, label: hourLabel(hr) } : null,
    busiestMonth: mo >= 0 ? { name: MONTHS[mo] } : null,
    bestDay,
    daypart: totalWeight && bestPart.v > 0 ? { name: bestPart.name, share: bestPart.v / totalWeight } : null,
    archetype,
  }
}
