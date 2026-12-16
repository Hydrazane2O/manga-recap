import JSZip from 'jszip'
import type { DebugReport, ParseResult, ReadEvent } from '../types/wrapped'

/* eslint-disable @typescript-eslint/no-explicit-any */

const MAX_ERRORS = 20

/** Find a zip entry by base name, tolerating folders and a .json extension. */
function findEntry(zip: JSZip, ...names: string[]): JSZip.JSZipObject | null {
  const wanted = names.map((n) => n.toLowerCase())
  let found: JSZip.JSZipObject | null = null
  zip.forEach((path, entry) => {
    if (entry.dir || found) return
    const base = path.split('/').pop()!.toLowerCase().replace(/\.json$/, '')
    if (wanted.includes(base)) found = entry
  })
  return found
}

function toMs(n: unknown): number {
  const v = Number(n)
  if (!Number.isFinite(v) || v <= 0) return 0
  // Kotatsu stores milliseconds; guard against second-based values.
  return v < 1e11 ? v * 1000 : v
}

function pick(obj: any, ...keys: string[]): any {
  for (const k of keys) if (obj && obj[k] !== undefined && obj[k] !== null) return obj[k]
  return undefined
}

async function readJsonArray(entry: JSZip.JSZipObject): Promise<any[] | null> {
  try {
    const parsed = JSON.parse(await entry.async('string'))
    return Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

export async function parseKotatsu(
  input: Uint8Array | ArrayBuffer,
  fileName = 'backup.zip',
): Promise<ParseResult> {
  const zip = await JSZip.loadAsync(input)
  const errors: string[] = []
  const notes: string[] = []

  // Diagnostics: file names and the key names (never values) of every JSON array section.
  const zipEntries: string[] = []
  zip.forEach((p, e) => {
    if (!e.dir) zipEntries.push(p)
  })
  const sectionKeys: Record<string, string[]> = {}
  for (const path of zipEntries) {
    try {
      const entry = zip.file(path)!
      const arr = await readJsonArray(entry)
      if (arr && arr.length && typeof arr[0] === 'object' && arr[0]) {
        const base = path.split('/').pop()!
        sectionKeys[base] = Object.keys(arr[0])
        if (base.toLowerCase().startsWith('history') && arr[0].manga) {
          sectionKeys[`${base}.manga`] = Object.keys(arr[0].manga)
        }
      }
    } catch {
      /* diagnostics are best-effort */
    }
  }

  const historyEntry = findEntry(zip, 'history')
  if (!historyEntry) {
    throw new Error(
      `No "history" file found in this zip. Files inside: ${zipEntries.slice(0, 10).join(', ')}`,
    )
  }
  const rows = await readJsonArray(historyEntry)
  if (!rows) throw new Error('Could not read the history file as a JSON list.')

  const fieldCounts: Record<string, number> = {
    entriesWithManga: 0,
    mangaWithTags: 0,
    mangaWithCover: 0,
    entriesWithUpdatedAt: 0,
    entriesWithProgress: 0,
  }

  interface MangaInfo {
    title: string
    source: string
    genres: string[]
    coverUrl?: string
  }
  const mangaById = new Map<string, MangaInfo>()
  const historyEvents: ReadEvent[] = []
  let failed = 0
  let missingTimestamp = 0

  rows.forEach((row, i) => {
    try {
      const m = row?.manga
      if (!m) throw new Error('entry has no manga object')
      fieldCounts.entriesWithManga++
      const tags: string[] = Array.isArray(m.tags)
        ? m.tags.map((t: any) => String(t?.title ?? '').trim()).filter(Boolean)
        : []
      if (tags.length) fieldCounts.mangaWithTags++
      const cover = m.large_cover_url || m.cover_url
      if (cover) fieldCounts.mangaWithCover++
      if (row.percent != null || row.chapter_id != null) fieldCounts.entriesWithProgress++

      const id = String(m.id ?? m.url ?? i)
      const info: MangaInfo = {
        title: String(m.title || 'Untitled'),
        source: String(m.source || 'unknown'),
        genres: tags,
        coverUrl: cover || undefined,
      }
      mangaById.set(id, info)

      const ts = toMs(row.updated_at ?? row.created_at)
      if (!ts) {
        missingTimestamp++
        return
      }
      fieldCounts.entriesWithUpdatedAt++
      historyEvents.push({
        mangaId: id,
        ...info,
        timestamp: ts,
        durationMs: 0,
        durationKind: 'unknown',
      })
    } catch (e) {
      failed++
      if (errors.length < MAX_ERRORS) errors.push(`History #${i}: ${(e as Error).message}`)
    }
  })

  // Optional: a reading-statistics section with real session durations.
  let events = historyEvents
  let granularity: ParseResult['granularity'] = 'per-manga'
  const statsEntry = findEntry(zip, 'statistics', 'stats')
  if (statsEntry) {
    const statRows = await readJsonArray(statsEntry)
    if (statRows) {
      fieldCounts.statsRows = statRows.length
      fieldCounts.statsRowsMatched = 0
      let rawTotalMs = 0
      const statEvents: ReadEvent[] = []
      const covered = new Set<string>()
      for (const r of statRows) {
        const id = String(pick(r, 'manga_id', 'mangaId') ?? '')
        const info = mangaById.get(id)
        const ts = toMs(pick(r, 'started_at', 'startedAt'))
        const dur = Number(pick(r, 'duration'))
        if (!info || !ts || !Number.isFinite(dur) || dur <= 0) continue
        fieldCounts.statsRowsMatched++
        rawTotalMs += dur
        covered.add(id)
        statEvents.push({
          mangaId: id,
          ...info,
          timestamp: ts,
          durationMs: dur,
          durationKind: 'real',
        })
      }
      if (statEvents.length) {
        // Keep history-only events for manga with no statistics, with unknown duration.
        const rest = historyEvents.filter((e) => !covered.has(e.mangaId))
        events = [...statEvents, ...rest]
        granularity = 'per-session'
        notes.push(
          `Statistics section used: ${statEvents.length} sessions, raw duration sum = ${(rawTotalMs / 3_600_000).toFixed(1)} h if values are milliseconds. Check this looks plausible.`,
        )
      } else {
        notes.push('A statistics section exists but no rows matched history manga ids.')
      }
    }
  } else {
    notes.push('No statistics section found: hours cannot be computed for this backup.')
  }

  const times = events.map((e) => e.timestamp)
  const debug: DebugReport = {
    format: 'kotatsu',
    fileName,
    totalEntries: rows.length,
    parsedEntries: rows.length - failed,
    failedEntries: failed,
    errors,
    fieldCounts,
    eventsWithRealDuration: events.filter((e) => e.durationKind === 'real').length,
    eventsWithEstimatedDuration: 0,
    eventsWithUnknownDuration: events.filter((e) => e.durationKind === 'unknown').length,
    eventsMissingTimestamp: missingTimestamp,
    earliest: times.length ? Math.min(...times) : undefined,
    latest: times.length ? Math.max(...times) : undefined,
    zipEntries,
    sectionKeys,
    notes,
  }

  return { format: 'kotatsu', granularity, events, debug }
}
