import { ungzip } from 'pako'
import protobuf from 'protobufjs'
import type { DebugReport, ParseResult, ReadEvent } from '../types/wrapped'
import { applyEstimatedDurations } from './durations'

interface RawHistory {
  url?: string
  lastRead?: number
  readDuration?: number
}
interface RawChapter {
  url?: string
  name?: string
}
interface RawManga {
  source?: number
  url?: string
  title?: string
  genre?: string[]
  thumbnailUrl?: string
  chapters?: RawChapter[]
  history?: RawHistory[]
}
interface RawSource {
  name?: string
  sourceId?: number
}

const MAX_ERRORS = 20

function isGzip(bytes: Uint8Array): boolean {
  return bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b
}

export function parseTachibk(
  input: Uint8Array,
  protoText: string,
  fileName = 'backup.tachibk',
): ParseResult {
  const raw = isGzip(input) ? ungzip(input) : input
  const root = protobuf.parse(protoText).root
  const MangaType = root.lookupType('BackupManga')
  const SourceType = root.lookupType('BackupSource')
  const opts = { longs: Number, defaults: false, arrays: true } as const

  const mangas: RawManga[] = []
  const sourceNames = new Map<number, string>()
  const errors: string[] = []
  let total = 0
  let failed = 0

  // Walk top-level fields by hand so one broken manga doesn't kill the file.
  const reader = protobuf.Reader.create(raw)
  while (reader.pos < reader.len) {
    let tag: number
    try {
      tag = reader.uint32()
    } catch (e) {
      errors.push(`Top-level read stopped early: ${(e as Error).message}`)
      break
    }
    const field = tag >>> 3
    const wire = tag & 7
    try {
      if (field === 1 && wire === 2) {
        total++
        const sub = reader.bytes()
        try {
          mangas.push(MangaType.toObject(MangaType.decode(sub), opts) as RawManga)
        } catch (e) {
          failed++
          if (errors.length < MAX_ERRORS)
            errors.push(`Manga #${total}: ${(e as Error).message}`)
        }
      } else if (field === 101 && wire === 2) {
        const sub = reader.bytes()
        try {
          const s = SourceType.toObject(SourceType.decode(sub), opts) as RawSource
          if (s.sourceId !== undefined && s.name) sourceNames.set(s.sourceId, s.name)
        } catch {
          /* source names are optional */
        }
      } else {
        reader.skipType(wire)
      }
    } catch (e) {
      errors.push(`Stopped at top-level field ${field}: ${(e as Error).message}`)
      break
    }
  }

  const fieldCounts: Record<string, number> = {
    mangaWithGenres: 0,
    mangaWithCover: 0,
    mangaWithHistory: 0,
    historyEntries: 0,
    historyWithLastRead: 0,
    historyWithReadDuration: 0,
  }

  const events: ReadEvent[] = []
  let missingTimestamp = 0

  mangas.forEach((m, i) => {
    if (m.genre && m.genre.length) fieldCounts.mangaWithGenres++
    if (m.thumbnailUrl) fieldCounts.mangaWithCover++
    const hist = m.history ?? []
    if (hist.length) fieldCounts.mangaWithHistory++

    const chapterNames = new Map<string, string>()
    for (const c of m.chapters ?? []) if (c.url && c.name) chapterNames.set(c.url, c.name)
    const source =
      (m.source !== undefined && sourceNames.get(m.source)) ||
      (m.source !== undefined ? `source ${m.source}` : 'unknown')

    for (const h of hist) {
      fieldCounts.historyEntries++
      if (!h.lastRead) {
        missingTimestamp++
        continue
      }
      fieldCounts.historyWithLastRead++
      const hasDuration = !!h.readDuration && h.readDuration > 0
      if (hasDuration) fieldCounts.historyWithReadDuration++
      events.push({
        mangaId: `${m.source ?? 0}:${m.url ?? i}`,
        title: m.title || 'Untitled',
        source,
        genres: m.genre ?? [],
        coverUrl: m.thumbnailUrl || undefined,
        timestamp: h.lastRead,
        durationMs: hasDuration ? (h.readDuration as number) : 0,
        durationKind: hasDuration ? 'real' : 'estimated',
        chapterName: h.url ? chapterNames.get(h.url) : undefined,
      })
    }
  })

  const est = applyEstimatedDurations(events)

  const debug: DebugReport = {
    format: 'tachibk',
    fileName,
    totalEntries: total,
    parsedEntries: mangas.length,
    failedEntries: failed,
    errors,
    fieldCounts,
    eventsWithRealDuration: events.filter((e) => e.durationKind === 'real').length,
    eventsWithEstimatedDuration: events.filter((e) => e.durationKind === 'estimated').length,
    eventsWithUnknownDuration: 0,
    notes: [
      `Estimated chapters use ${Math.round(est.typicalMs / 60000)} min as a typical length (from ${est.basis}), with a ${Math.round(est.floorMs / 60000)} min minimum.`,
    ],
    eventsMissingTimestamp: missingTimestamp,
    earliest: events.length ? Math.min(...events.map((e) => e.timestamp)) : undefined,
    latest: events.length ? Math.max(...events.map((e) => e.timestamp)) : undefined,
  }

  return { format: 'tachibk', granularity: 'per-chapter', events, debug }
}
