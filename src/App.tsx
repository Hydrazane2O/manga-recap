import { useMemo, useState } from 'react'
import { UploadScreen } from './components/UploadScreen'
import { WrappedDeck } from './components/WrappedDeck'
import { DateRangeBar, defaultRange } from './components/DateRangeBar'
import { calculateStats, type DateRange } from './engine/calculateStats'
import type { ParseResult } from './types/wrapped'

export default function App() {
  const [parsed, setParsed] = useState<ParseResult | null>(null)
  const [range, setRange] = useState<DateRange | null>(null)
  const [started, setStarted] = useState(false)
  const [hideTitles, setHideTitles] = useState(false)

  const span = useMemo(() => {
    const d = parsed?.debug
    return d?.earliest && d?.latest ? { earliest: d.earliest, latest: d.latest } : null
  }, [parsed])

  // Recomputed instantly whenever the range changes; the backup is never re-read.
  const stats = useMemo(
    () => (parsed && range ? calculateStats(parsed.events, range, parsed.granularity) : null),
    [parsed, range],
  )

  function onParsed(r: ParseResult) {
    setParsed(r)
    setStarted(false)
    const d = r.debug
    if (d.earliest && d.latest) setRange(defaultRange({ earliest: d.earliest, latest: d.latest }))
  }

  if (!started || !parsed || !range || !span || !stats) {
    return (
      <UploadScreen
        parsed={parsed}
        range={range}
        onParsed={onParsed}
        onRange={setRange}
        onStart={() => setStarted(true)}
      />
    )
  }

  return (
    <main className="mx-auto max-w-3xl space-y-5 p-4">
      <div className="flex items-center justify-between">
        <button type="button" className="text-sm underline" onClick={() => setStarted(false)}>
          ← Back to upload
        </button>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={hideTitles} onChange={(e) => setHideTitles(e.target.checked)} />
          Hide titles and covers
        </label>
      </div>

      <details className="rounded-2xl border bg-white/5 p-3">
        <summary className="cursor-pointer text-sm font-semibold">Change dates</summary>
        <div className="mt-3">
          <DateRangeBar span={span} range={range} onChange={setRange} />
        </div>
      </details>

      <WrappedDeck stats={stats} hideTitles={hideTitles} />
    </main>
  )
}
