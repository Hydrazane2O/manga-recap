import { useState } from 'react'
import { parseBackup } from '../parsers'
import { buildDemo } from '../demo/demoData'
import type { ParseResult } from '../types/wrapped'
import type { DateRange } from '../engine/calculateStats'
import { DateRangeBar, defaultRange } from './DateRangeBar'
import { DebugPanel } from './DebugPanel'

interface Props {
  parsed: ParseResult | null
  range: DateRange | null
  onParsed: (r: ParseResult) => void
  onRange: (r: DateRange) => void
  onStart: () => void
}

export function UploadScreen({ parsed, range, onParsed, onRange, onStart }: Props) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)

  async function handleFile(file: File) {
    setBusy(true)
    setError(null)
    try {
      const bytes = new Uint8Array(await file.arrayBuffer())
      const result = await parseBackup({ name: file.name, bytes })
      if (!result.events.length) throw new Error('No reading history was found in this backup.')
      onParsed(result)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const d = parsed?.debug
  const span =
    d?.earliest && d?.latest ? { earliest: d.earliest, latest: d.latest } : null

  return (
    <main className="mx-auto max-w-2xl space-y-6 p-6">
      <header>
        <h1 className="bg-gradient-to-r from-violet-300 via-fuchsia-300 to-amber-200 bg-clip-text text-5xl font-extrabold text-transparent">
          Manga Recap
        </h1>
        <p className="mt-3 text-lg text-slate-300">
          Turn your Kotatsu, Mihon, Komikku, SY or other Tachiyomi-family backup into a set of
          shareable recap cards.
        </p>
        <p className="mt-3 rounded-lg bg-white/5 p-3 text-sm text-slate-300">
          <b>Private by design:</b> your backup is read inside this browser tab and is never uploaded or stored. The
          only things that can leave your device are series titles and cover links, and only if you leave "Look up
          missing covers online" switched on when you view your cards.
        </p>
      </header>

      <label
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDragging(false)
          const f = e.dataTransfer.files?.[0]
          if (f) void handleFile(f)
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-12 text-center transition ${
          dragging ? 'border-violet-400 bg-violet-500/15' : 'border-white/25 bg-white/5 hover:border-violet-400/70 hover:bg-white/10'
        }`}
      >
        <span className="font-display text-xl font-semibold">Drop your backup here, or click to choose a file</span>
        <span className="mt-1 text-sm text-slate-400">.zip (Kotatsu) · .tachibk or .proto.gz (Mihon family)</span>
        <input
          type="file"
          className="hidden"
          accept=".zip,.tachibk,.gz,.proto"
          onChange={(e) => e.target.files?.[0] && void handleFile(e.target.files[0])}
        />
      </label>

      <button
        type="button"
        className="text-sm underline"
        onClick={() => onParsed(buildDemo())}
      >
        No backup handy? Try it with sample data
      </button>

      {busy && <p>Reading backup…</p>}
      {error && <p className="rounded bg-red-500/15 p-3 text-red-300">{error}</p>}

      {parsed && d && span && range && (
        <section className="space-y-5">
          <div className="rounded-2xl border bg-white/5 p-4 text-sm">
            <p className="font-semibold">{d.fileName}</p>
            <p className="mt-1 text-slate-300">
              {parsed.events.length.toLocaleString()} reads loaded
              {d.failedEntries > 0 && `, ${d.failedEntries} entries skipped`}.
              {parsed.granularity === 'per-manga' &&
                ' This backup stores one date per series, so streaks and hours will be limited.'}
            </p>
          </div>

          <div>
            <h2 className="mb-2 font-semibold">Choose your date range</h2>
            <DateRangeBar span={span} range={range} onChange={onRange} />
          </div>

          <button
            type="button"
            className="w-full rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-4 py-3 text-lg font-semibold text-white shadow-lg shadow-violet-900/40 hover:from-violet-400 hover:to-fuchsia-400 disabled:opacity-40"
            disabled={range.start > range.end}
            onClick={onStart}
          >
            Create my recap
          </button>

          <DebugPanel result={parsed} />
        </section>
      )}
    </main>
  )
}

export { defaultRange }
