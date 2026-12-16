import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import JSZip from 'jszip'
import { gzip, ungzip } from 'pako'
import protobuf from 'protobufjs'
import { parseBackup } from './index'

const proto = readFileSync('public/Backup.proto', 'utf8')
const root = protobuf.parse(proto).root
const Manga = root.lookupType('BackupManga')
const Source = root.lookupType('BackupSource')

/** Build a synthetic .tachibk: gzip of top-level fields 1 (manga) and 101 (source). */
function buildTachibk(opts: { corrupt?: boolean } = {}): Uint8Array {
  const w = protobuf.Writer.create()
  const t0 = Date.UTC(2026, 2, 1, 20, 0, 0)

  const mangas = [
    {
      source: 1,
      url: '/a',
      title: 'Alpha',
      genre: ['Action', 'Fantasy'],
      thumbnailUrl: 'https://x/a.jpg',
      chapters: [{ url: '/a/1', name: 'Ch 1' }],
      history: [
        { url: '/a/1', lastRead: t0, readDuration: 600_000 }, // real: 10 min
        { url: '/a/2', lastRead: t0 + 15 * 60_000 }, // estimated: 15 min gap
      ],
    },
    {
      source: 1,
      url: '/b',
      title: 'Beta',
      genre: ['Romance'],
      history: [{ url: '/b/1', lastRead: t0 + 5 * 3600_000 }], // long gap -> default
    },
  ]
  for (const m of mangas) {
    w.uint32((1 << 3) | 2).bytes(Manga.encode(Manga.create(m)).finish())
  }
  if (opts.corrupt) {
    // Length-delimited field 1 with garbage inside: must not kill the file.
    w.uint32((1 << 3) | 2).bytes(new Uint8Array([0x0a, 0xff, 0xff, 0xff]))
  }
  w.uint32((101 << 3) | 2).bytes(
    Source.encode(Source.create({ name: 'TestSource', sourceId: 1 })).finish(),
  )
  // Unknown fork-only field (number 999) that must be skipped.
  w.uint32((999 << 3) | 0).uint32(42)
  return gzip(w.finish())
}

describe('tachibk parser', () => {
  it('decodes history, real and estimated durations, and source names', async () => {
    const res = await parseBackup({ name: 't.tachibk', bytes: buildTachibk() }, proto)
    expect(res.format).toBe('tachibk')
    expect(res.events).toHaveLength(3)
    expect(res.debug.eventsWithRealDuration).toBe(1)
    expect(res.debug.eventsWithEstimatedDuration).toBe(2)
    const sorted = [...res.events].sort((a, b) => a.timestamp - b.timestamp)
    expect(sorted[0].durationMs).toBe(600_000)
    expect(sorted[0].source).toBe('TestSource')
    expect(sorted[0].chapterName).toBe('Ch 1')
    expect(sorted[1].durationMs).toBe(15 * 60_000) // gap-based
    expect(sorted[2].durationMs).toBe(6 * 60_000) // long gap -> typical chapter length (default 6 min)
  })

  it('survives a corrupt manga entry and unknown fields', async () => {
    const res = await parseBackup(
      { name: 't.tachibk', bytes: buildTachibk({ corrupt: true }) },
      proto,
    )
    expect(res.debug.failedEntries).toBe(1)
    expect(res.debug.parsedEntries).toBe(2)
    expect(res.events).toHaveLength(3)
  })

  it('accepts a non-gzipped protobuf too', async () => {
    const gz = buildTachibk()
    const res = await parseBackup({ name: 't.proto', bytes: ungzip(gz) }, proto)
    expect(res.events).toHaveLength(3)
  })
})

describe('kotatsu parser', () => {
  it('reads history from a zip and flags per-manga granularity', async () => {
    const zip = new JSZip()
    zip.file(
      'history',
      JSON.stringify([
        {
          id: 1,
          created_at: 1_772_000_000_000,
          updated_at: 1_772_000_600_000,
          percent: 0.4,
          manga: {
            id: 10,
            title: 'Gamma',
            source: 'MANGADEX',
            cover_url: 'https://x/g.jpg',
            tags: [{ title: 'Isekai' }, { title: 'Comedy' }],
          },
        },
        { id: 2, updated_at: 1_772_100_000_000, manga: { id: 11, title: 'Delta', tags: [] } },
        { id: 3 }, // broken: no manga
      ]),
    )
    zip.file('index', JSON.stringify([{ version: 3 }]))
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const res = await parseBackup({ name: 'k.zip', bytes })
    expect(res.format).toBe('kotatsu')
    expect(res.granularity).toBe('per-manga')
    expect(res.events).toHaveLength(2)
    expect(res.debug.failedEntries).toBe(1)
    expect(res.events[0].genres).toEqual(['Isekai', 'Comedy'])
    expect(res.debug.eventsWithRealDuration).toBe(0)
  })

  it('marks durations unknown without a statistics section', async () => {
    const zip = new JSZip()
    zip.file(
      'history',
      JSON.stringify([
        { id: 1, updated_at: 1_772_000_600_000, manga: { id: 10, title: 'Gamma', tags: [] } },
      ]),
    )
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const res = await parseBackup({ name: 'k.zip', bytes })
    expect(res.debug.eventsWithUnknownDuration).toBe(1)
    expect(res.events[0].durationKind).toBe('unknown')
    expect(res.events[0].durationMs).toBe(0)
    expect(res.debug.zipEntries).toEqual(['history'])
    expect(res.debug.sectionKeys?.['history']).toContain('updated_at')
  })

  it('uses a statistics section for real durations when present', async () => {
    const zip = new JSZip()
    zip.file(
      'history',
      JSON.stringify([
        { id: 1, updated_at: 1_772_000_600_000, manga: { id: 10, title: 'Gamma', tags: [] } },
        { id: 2, updated_at: 1_772_100_000_000, manga: { id: 11, title: 'Delta', tags: [] } },
      ]),
    )
    zip.file(
      'statistics',
      JSON.stringify([
        { manga_id: 10, started_at: 1_772_000_000_000, duration: 1_200_000, pages: 30 },
        { manga_id: 10, started_at: 1_772_090_000_000, duration: 600_000, pages: 15 },
        { manga_id: 999, started_at: 1_772_090_000_000, duration: 600_000, pages: 15 },
      ]),
    )
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    const res = await parseBackup({ name: 'k.zip', bytes })
    expect(res.granularity).toBe('per-session')
    expect(res.debug.eventsWithRealDuration).toBe(2)
    expect(res.debug.eventsWithUnknownDuration).toBe(1) // Delta has no stats rows
    expect(res.debug.fieldCounts.statsRowsMatched).toBe(2)
  })

  it('gives a helpful error when history is missing', async () => {
    const zip = new JSZip()
    zip.file('settings', '{}')
    const bytes = await zip.generateAsync({ type: 'uint8array' })
    await expect(parseBackup({ name: 'k.zip', bytes })).rejects.toThrow(/No "history"/)
  })
})
