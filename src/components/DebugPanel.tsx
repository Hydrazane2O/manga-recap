import type { ParseResult } from '../types/wrapped'

function fmt(ts?: number) {
  return ts ? new Date(ts).toLocaleString() : '—'
}

export function DebugPanel({ result }: { result: ParseResult }) {
  const d = result.debug
  return (
    <details className="rounded-2xl border bg-white/5 p-4 text-sm">
      <summary className="cursor-pointer font-semibold">Backup details and debug report</summary>
      <div className="mt-3 space-y-4">
        <ul>
          <li>Format: {d.format} ({result.granularity} timestamps)</li>
          <li>
            Loaded {d.parsedEntries} of {d.totalEntries} entries
            {d.failedEntries > 0 && ` (${d.failedEntries} failed)`}
          </li>
          <li>Read events: {result.events.length}</li>
          <li>Real durations: {d.eventsWithRealDuration}</li>
          <li>Estimated durations: {d.eventsWithEstimatedDuration}</li>
          <li>Unknown durations: {d.eventsWithUnknownDuration}</li>
          <li>Entries missing a timestamp: {d.eventsMissingTimestamp}</li>
          <li>Date span: {fmt(d.earliest)} to {fmt(d.latest)}</li>
        </ul>

        {Object.keys(d.fieldCounts).length > 0 && (
          <table>
            <tbody>
              {Object.entries(d.fieldCounts).map(([k, v]) => (
                <tr key={k}>
                  <td className="pr-6 text-slate-400">{k}</td>
                  <td>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {d.notes && d.notes.length > 0 && (
          <ul className="list-disc pl-5">
            {d.notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
        )}

        {d.zipEntries && (
          <div>
            <p className="font-semibold">Files inside the zip</p>
            <p>{d.zipEntries.join(', ')}</p>
            {d.sectionKeys && (
              <ul className="mt-2">
                {Object.entries(d.sectionKeys).map(([k, v]) => (
                  <li key={k}>
                    <span className="text-slate-400">{k}:</span> {v.join(', ')}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {d.errors.length > 0 && (
          <ul className="list-disc pl-5 text-red-300">
            {d.errors.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        )}

        <button
          type="button"
          className="rounded-lg bg-violet-500 px-3 py-2 font-medium text-white hover:bg-violet-400"
          onClick={() => navigator.clipboard?.writeText(JSON.stringify(d, null, 2))}
        >
          Copy anonymized debug report
        </button>
      </div>
    </details>
  )
}
