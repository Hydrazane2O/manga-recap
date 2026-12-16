import { useState } from 'react'
import type { RecapStats } from '../engine/calculateStats'
import { fmtDate, fmtHours } from '../lib/format'

const csvCell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`

export function DataCheck({ stats }: { stats: RecapStats }) {
  const [showAll, setShowAll] = useState(false)
  if (stats.empty) return null
  const rows = showAll ? stats.allSeries : stats.allSeries.slice(0, 15)

  function downloadCsv() {
    const header = ['Title', 'Source', 'Reads', 'Hours', 'First read', 'Last read']
    const lines = stats.allSeries.map((s) =>
      [s.title, s.source, s.reads, (s.ms / 3_600_000).toFixed(2), new Date(s.firstRead).toISOString(), new Date(s.lastRead).toISOString()]
        .map(csvCell)
        .join(','),
    )
    const blob = new Blob([[header.map(csvCell).join(','), ...lines].join('\n')], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'manga-recap-data.csv'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }

  return (
    <details className="rounded-2xl border bg-white/5 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">Check my numbers</summary>
      <div className="mt-3 space-y-4">
        <ul className="space-y-1">
          <li>
            Date range: {fmtDate(stats.range.start)} to {fmtDate(stats.range.end)}
          </li>
          <li>
            Reads counted: <b>{stats.eventCount.toLocaleString()}</b> across <b>{stats.seriesCount}</b> series on{' '}
            <b>{stats.activeDays}</b> different days
          </li>
          {stats.hoursAvailable && (
            <>
              <li>
                Total time: <b>{fmtHours(stats.totalMs)} hours</b> = {fmtHours(stats.realMs)} hours your app recorded (
                {stats.realEvents.toLocaleString()} reads) + {fmtHours(stats.estimatedMs)} hours I estimated (
                {stats.estimatedEvents.toLocaleString()} reads)
              </li>
            </>
          )}
          {stats.unknownEvents > 0 && <li>{stats.unknownEvents} reads have no duration data at all.</li>}
        </ul>

        <div className="rounded bg-white/5 p-3">
          <p className="font-semibold">How to sanity-check</p>
          <ul className="mt-1 list-disc space-y-1 pl-5">
            <li>
              The table below is every series behind the cards. Look for your top series and see whether the order and
              last-read dates match your memory.
            </li>
            <li>
              Compare with your app: open its History tab for the last-read dates, and its Statistics screen (if your
              version has one) for total reading time and chapters read.
            </li>
            <li>
              Recorded time is exact. Estimated time is a guess based on how long your recorded chapters usually take and the
              gaps between chapters, so it is rougher.
            </li>
            <li>
              Each chapter only keeps its most recent read date, so re-reads and old history are undercounted. Totals will
              usually be lower than your real reading, not higher.
            </li>
          </ul>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b text-slate-400">
                <th className="py-1 pr-3">#</th>
                <th className="pr-3">Title</th>
                <th className="pr-3">Reads</th>
                <th className="pr-3">Hours</th>
                <th>Last read</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s, i) => (
                <tr key={s.mangaId} className="border-b last:border-0">
                  <td className="py-1 pr-3 text-slate-400">{i + 1}</td>
                  <td className="pr-3">{s.title}</td>
                  <td className="pr-3">{s.reads}</td>
                  <td className="pr-3">{s.ms ? fmtHours(s.ms) : '—'}</td>
                  <td>{fmtDate(s.lastRead)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex gap-3">
          {stats.allSeries.length > 15 && (
            <button type="button" className="underline" onClick={() => setShowAll((v) => !v)}>
              {showAll ? 'Show fewer' : `Show all ${stats.allSeries.length}`}
            </button>
          )}
          <button type="button" className="underline" onClick={downloadCsv}>
            Download as CSV
          </button>
        </div>
      </div>
    </details>
  )
}
