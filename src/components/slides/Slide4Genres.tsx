import { fmtHours, pct } from '../../lib/format'
import { Bar, EstNote, SlideFrame, type SlideProps } from './shared'

const ACCENT = '#80ed99'

/** Top genres, or top sources when the backup has too few usable genre tags. */
export function Slide4Genres({ stats, frameRef }: SlideProps) {
  const useSources = stats.genres.length < 3
  const items = useSources ? stats.sources : stats.genres
  const byHours = stats.hoursAvailable && (useSources ? true : stats.genreUnit === 'hours')
  const max = items[0]?.value || 1
  return (
    <SlideFrame
      frameRef={frameRef}
      from="#08241a"
      to="#14573b"
      accent={ACCENT}
      kicker={useSources ? 'Where you read most' : 'Your top 5 genres'}
      stats={stats}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 44 }}>
        {items.map((g, i) => (
          <div key={g.name}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
              <div style={{ fontSize: i === 0 ? 74 : 56, fontWeight: 800, color: i === 0 ? ACCENT : '#fff' }}>
                {i + 1}. {g.name}
              </div>
              <div style={{ fontSize: 38, opacity: 0.85 }}>
                {byHours ? `${fmtHours(g.value)} hrs` : useSources ? pct(g.share) : `${g.value} series`}
              </div>
            </div>
            <Bar share={g.value / max} color={ACCENT} />
          </div>
        ))}
        {items.length === 0 && <div style={{ fontSize: 48 }}>Not enough data in this date range.</div>}
      </div>
      {byHours && <EstNote stats={stats} />}
      {useSources && (
        <div style={{ fontSize: 26, opacity: 0.65, marginTop: 24 }}>Not enough genre info in your backup, so this shows where you read instead.</div>
      )}
    </SlideFrame>
  )
}
