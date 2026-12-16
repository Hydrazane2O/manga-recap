export function fmtHours(ms: number): string {
  const h = ms / 3_600_000
  if (h >= 100) return Math.round(h).toLocaleString()
  return h.toFixed(1)
}

export function fmtDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function fmtShortDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export const pct = (x: number) => `${Math.round(x * 100)}%`

/** Local yyyy-mm-dd for <input type="date">. */
export function toInputDate(ms: number): string {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** Parse yyyy-mm-dd as a local date: start of day, or the last millisecond of it. */
export function fromInputDate(s: string, endOfDay: boolean): number {
  const [y, m, d] = s.split('-').map(Number)
  return endOfDay
    ? new Date(y, m - 1, d, 23, 59, 59, 999).getTime()
    : new Date(y, m - 1, d, 0, 0, 0, 0).getTime()
}
