import { useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import type { RankedSeries, RecapStats } from '../engine/calculateStats'
import { useCovers } from '../lib/covers'
import { SLIDE_H, SLIDE_W, downloadDataUrl, downloadZip, slideToPng } from '../lib/exportPng'
import type { SlideCtx, SlideProps } from './slides/shared'
import { Slide1Intro } from './slides/Slide1Intro'
import { Slide2TopManga } from './slides/Slide2TopManga'
import { Slide3Top5 } from './slides/Slide3Top5'
import { Slide4Genres } from './slides/Slide4Genres'
import { Slide5Streak } from './slides/Slide5Streak'
import { Slide6Archetype } from './slides/Slide6Archetype'
import { Slide7Summary } from './slides/Slide7Summary'
import { DataCheck } from './DataCheck'

const SLIDES: { id: string; label: string; Component: ComponentType<SlideProps> }[] = [
  { id: 'intro', label: 'Intro', Component: Slide1Intro },
  { id: 'top-manga', label: '#1 manga', Component: Slide2TopManga },
  { id: 'top-5', label: 'Top 5 manga', Component: Slide3Top5 },
  { id: 'genres', label: 'Top genres', Component: Slide4Genres },
  { id: 'streak', label: 'Streak and rhythm', Component: Slide5Streak },
  { id: 'reader-type', label: 'Reader type', Component: Slide6Archetype },
  { id: 'summary', label: 'Summary', Component: Slide7Summary },
]

interface Props {
  stats: RecapStats
  hideTitles: boolean
}

export function WrappedDeck({ stats, hideTitles }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const frames = useRef<(HTMLDivElement | null)[]>([])
  const [boxWidth, setBoxWidth] = useState(360)
  const [busy, setBusy] = useState<string | null>(null)
  const [exportError, setExportError] = useState<string | null>(null)
  const [manualCovers, setManualCovers] = useState<Record<string, string>>({})
  const [online, setOnline] = useState(true)
  const [searchTitles, setSearchTitles] = useState<Record<string, string>>({})

  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const update = () => setBoxWidth(Math.max(240, Math.min(el.clientWidth - 8, 440)))
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const coverRequests = useMemo(
    () =>
      hideTitles
        ? []
        : stats.topSeries.map((s) => ({ key: s.mangaId, title: searchTitles[s.mangaId] ?? s.title, url: s.coverUrl })),
    [stats.topSeries, hideTitles, searchTitles],
  )
  const { map: covers, loading } = useCovers(coverRequests, online)

  const ctx: SlideCtx = useMemo(
    () => ({
      hideTitles,
      cover: (s: RankedSeries) => {
        if (hideTitles) return null
        return manualCovers[s.mangaId] ?? covers.get(s.mangaId)?.dataUrl ?? null
      },
      label: (s: RankedSeries, rank: number) => (hideTitles ? `Series #${rank}` : s.title),
    }),
    [hideTitles, covers, manualCovers],
  )

  const scale = boxWidth / SLIDE_W
  const boxHeight = Math.round((boxWidth * SLIDE_H) / SLIDE_W)

  async function downloadOne(i: number) {
    const node = frames.current[i]
    if (!node) return
    setBusy(SLIDES[i].id)
    setExportError(null)
    try {
      downloadDataUrl(await slideToPng(node), `manga-recap-${i + 1}-${SLIDES[i].id}.png`)
    } catch (e) {
      setExportError(`Could not export this card: ${(e as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  async function downloadAll() {
    setBusy('all')
    setExportError(null)
    try {
      const files: { name: string; dataUrl: string }[] = []
      for (let i = 0; i < SLIDES.length; i++) {
        const node = frames.current[i]
        if (node) files.push({ name: `manga-recap-${i + 1}-${SLIDES[i].id}.png`, dataUrl: await slideToPng(node) })
      }
      await downloadZip(files, 'manga-recap-cards.zip')
    } catch (e) {
      setExportError(`Could not export the cards: ${(e as Error).message}`)
    } finally {
      setBusy(null)
    }
  }

  function onCoverFile(mangaId: string, file: File) {
    const r = new FileReader()
    r.onload = () =>
      typeof r.result === 'string' && setManualCovers((m) => ({ ...m, [mangaId]: r.result as string }))
    r.readAsDataURL(file)
  }

  function scrollBy(dir: number) {
    scroller.current?.scrollBy({ left: dir * (boxWidth + 24), behavior: 'smooth' })
  }

  if (stats.empty) {
    return <p className="p-6 text-center">No reads were found in this date range. Try a wider range.</p>
  }


  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">
          <button type="button" className="rounded-lg border px-3 py-1" onClick={() => scrollBy(-1)} aria-label="Previous card">
            ←
          </button>
          <button type="button" className="rounded-lg border px-3 py-1" onClick={() => scrollBy(1)} aria-label="Next card">
            →
          </button>
        </div>
        <button
          type="button"
          className="rounded-lg bg-violet-500 px-3 py-2 text-sm font-medium text-white hover:bg-violet-400 disabled:opacity-40"
          disabled={busy !== null || loading}
          onClick={() => void downloadAll()}
        >
          {busy === 'all' ? 'Preparing…' : 'Download all 7 (.zip)'}
        </button>
      </div>

      {!hideTitles && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={online} onChange={(e) => setOnline(e.target.checked)} />
          Look up missing covers online (sends only series titles and cover links to AniList, MyAnimeList, Kitsu and an image proxy; never your backup)
        </label>
      )}
      {loading && <p className="text-sm text-slate-400">Looking for covers…</p>}
      {exportError && <p className="rounded bg-red-500/15 p-3 text-sm text-red-300">{exportError}</p>}

      <div ref={scroller} className="flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4">
        {SLIDES.map(({ id, label, Component }, i) => (
          <div key={id} className="shrink-0 snap-center" style={{ width: boxWidth }}>
            <div style={{ width: boxWidth, height: boxHeight, position: 'relative' }}>
              <div
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: SLIDE_W,
                  height: SLIDE_H,
                  transform: `scale(${scale})`,
                  transformOrigin: 'top left',
                }}
              >
                <Component
                  stats={stats}
                  ctx={ctx}
                  frameRef={(el: HTMLDivElement | null) => {
                    frames.current[i] = el
                  }}
                />
              </div>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2">
              <span className="text-sm text-slate-400">
                {i + 1}. {label}
              </span>
              <button
                type="button"
                className="rounded-lg border px-3 py-1 text-sm hover:bg-white/10 disabled:opacity-40"
                disabled={busy !== null || loading}
                onClick={() => void downloadOne(i)}
              >
                {busy === id ? 'Saving…' : 'Download card'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {!hideTitles && stats.topSeries.length > 0 && (
        <details className="rounded-2xl border bg-white/5 p-3 text-sm" open={!loading && stats.topSeries.some((s) => !ctx.cover(s, 1))}>
          <summary className="cursor-pointer font-semibold">Covers</summary>
          <ul className="mt-3 space-y-2">
            {stats.topSeries.map((s) => {
              const r = covers.get(s.mangaId)
              const manual = !!manualCovers[s.mangaId]
              const sourceNames: Record<string, string> = {
                anilist: 'found on AniList',
                jikan: 'found on MyAnimeList',
                kitsu: 'found on Kitsu',
                'backup-proxy': 'from your backup link (via image proxy)',
                backup: 'from your backup link',
              }
              const status = manual
                ? 'your upload'
                : r?.dataUrl
                  ? sourceNames[r.source] ?? 'found'
                  : 'not found'
              const missing = !manual && !r?.dataUrl
              return (
                <li key={s.mangaId} className="space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {s.title} <span className="text-slate-400">· {status}</span>
                    </span>
                    <label className="cursor-pointer underline">
                      Upload cover
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && onCoverFile(s.mangaId, e.target.files[0])}
                      />
                    </label>
                  </div>
                  {missing && online && !loading && (
                    <form
                      className="flex gap-2"
                      onSubmit={(e) => {
                        e.preventDefault()
                        const v = new FormData(e.currentTarget).get('t')
                        if (typeof v === 'string' && v.trim())
                          setSearchTitles((m) => ({ ...m, [s.mangaId]: v.trim() }))
                      }}
                    >
                      <input
                        name="t"
                        defaultValue={searchTitles[s.mangaId] ?? s.title}
                        className="min-w-0 flex-1 rounded border px-2 py-1"
                        aria-label={`Search title for ${s.title}`}
                      />
                      <button type="submit" className="rounded-lg border px-3 py-1 hover:bg-white/10">
                        Search again
                      </button>
                    </form>
                  )}
                </li>
              )
            })}
          </ul>
        </details>
      )}

      <DataCheck stats={stats} />
    </div>
  )
}
