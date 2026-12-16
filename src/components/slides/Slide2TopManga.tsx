import { fmtDate, fmtHours, pct } from '../../lib/format'
import { Cover, EstNote, SlideFrame, type SlideProps } from './shared'

const ACCENT = '#ff6b9d'

export function Slide2TopManga({ stats, ctx, frameRef }: SlideProps) {
  const top = stats.topSeries[0]
  const byHours = stats.ranking === 'hours'
  return (
    <SlideFrame
      frameRef={frameRef}
      from="#2a0a1f"
      to="#6b1a45"
      accent={ACCENT}
      kicker={byHours ? 'Your #1 manga' : 'Your latest read'}
      stats={stats}
    >
      {top ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
          <Cover src={ctx.cover(top, 1)} title={ctx.label(top, 1)} width={440} height={640} accent={ACCENT} />
          <div style={{ fontSize: 66, fontWeight: 800, marginTop: 44, lineHeight: 1.1, maxWidth: 880 }}>
            {ctx.label(top, 1)}
          </div>
          {byHours ? (
            <>
              <div style={{ fontSize: 48, marginTop: 20 }}>
                <span style={{ color: ACCENT, fontWeight: 800 }}>{fmtHours(top.ms)} hours</span> together
              </div>
              <div style={{ fontSize: 32, opacity: 0.75, marginTop: 12 }}>
                {pct(stats.topSeriesShare)} of all your reading
                {stats.granularity === 'per-chapter' ? ` · ${top.reads} chapters` : ''}
              </div>
              <EstNote stats={stats} />
            </>
          ) : (
            <div style={{ fontSize: 36, opacity: 0.85, marginTop: 20 }}>Last read {fmtDate(top.lastRead)}</div>
          )}
        </div>
      ) : (
        <div style={{ fontSize: 48 }}>No reads in this date range.</div>
      )}
    </SlideFrame>
  )
}
