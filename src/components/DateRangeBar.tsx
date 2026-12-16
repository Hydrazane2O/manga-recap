import { useMemo } from 'react'
import type { DateRange } from '../engine/calculateStats'
import { fromInputDate, toInputDate } from '../lib/format'

interface Props {
  /** Earliest and latest read in the backup, used for limits and presets. */
  span: { earliest: number; latest: number }
  range: DateRange
  onChange: (r: DateRange) => void
}

const DAY = 86_400_000

/** A sensible first range: the latest calendar year if the backup spans more than a year. */
export function defaultRange(span: { earliest: number; latest: number }): DateRange {
  if (span.latest - span.earliest > 366 * DAY) {
    const y = new Date(span.latest).getFullYear()
    return {
      start: Math.max(span.earliest, new Date(y, 0, 1).getTime()),
      end: Math.min(new Date(y, 11, 31, 23, 59, 59, 999).getTime(), fromInputDate(toInputDate(span.latest), true)),
    }
  }
  return { start: fromInputDate(toInputDate(span.earliest), false), end: fromInputDate(toInputDate(span.latest), true) }
}

export function DateRangeBar({ span, range, onChange }: Props) {
  const min = toInputDate(span.earliest)
  const max = toInputDate(span.latest)

  const presets = useMemo(() => {
    const out: { label: string; range: DateRange }[] = []
    const y0 = new Date(span.earliest).getFullYear()
    const y1 = new Date(span.latest).getFullYear()
    for (let y = y0; y <= y1; y++) {
      out.push({
        label: String(y),
        range: {
          start: Math.max(fromInputDate(min, false), new Date(y, 0, 1).getTime()),
          end: Math.min(fromInputDate(max, true), new Date(y, 11, 31, 23, 59, 59, 999).getTime()),
        },
      })
    }
    const lastDay = fromInputDate(max, true)
    out.push({ label: 'Last 3 months', range: { start: Math.max(fromInputDate(min, false), lastDay - 90 * DAY), end: lastDay } })
    out.push({ label: 'Last month', range: { start: Math.max(fromInputDate(min, false), lastDay - 30 * DAY), end: lastDay } })
    out.push({ label: 'Whole backup', range: { start: fromInputDate(min, false), end: lastDay } })
    return out
  }, [span, min, max])

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm">
          <span className="mb-1 block text-slate-400">From</span>
          <input
            type="date"
            className="rounded-lg border px-2 py-1"
            value={toInputDate(range.start)}
            min={min}
            max={max}
            onChange={(e) => e.target.value && onChange({ ...range, start: fromInputDate(e.target.value, false) })}
          />
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-slate-400">To</span>
          <input
            type="date"
            className="rounded-lg border px-2 py-1"
            value={toInputDate(range.end)}
            min={min}
            max={max}
            onChange={(e) => e.target.value && onChange({ ...range, end: fromInputDate(e.target.value, true) })}
          />
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            className="rounded-full border px-3 py-1 text-sm hover:border-violet-400 hover:bg-violet-500/15"
            onClick={() => onChange(p.range)}
          >
            {p.label}
          </button>
        ))}
      </div>
      {range.start > range.end && (
        <p className="text-sm text-red-300">The start date is after the end date.</p>
      )}
    </div>
  )
}
