import { fmtDate, fmtHours } from '../../lib/format'
import { Bar, Cover, EstNote, SlideFrame, type SlideProps } from './shared'

const ACCENT = '#4cc9f0'

export function Slide3Top5({ stats, ctx, frameRef }: SlideProps) {
  const byHours = stats.ranking === 'hours'
  const maxMs = stats.topSeries[0]?.ms || 1
  return (
    <SlideFrame
      frameRef={frameRef}
      from="#06203a"
      to="#0b4a6f"
      accent={ACCENT}
      kicker={byHours ? 'Your top 5 manga' : 'Your 5 latest reads'}
      stats={stats}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 30 }}>
        {stats.topSeries.map((s, i) => (
          <div key={s.mangaId} style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
            <div style={{ fontSize: 80, fontWeight: 900, width: 70, color: i === 0 ? ACCENT : 'rgba(255,255,255,0.6)' }}>
              {i + 1}
            </div>
            <Cover src={ctx.cover(s, i + 1)} title={ctx.label(s, i + 1)} width={120} height={170} accent={ACCENT} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 42,
                  fontWeight: 700,
                  lineHeight: 1.15,
                  marginBottom: 10,
                  overflow: 'hidden',
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                }}
              >
                {ctx.label(s, i + 1)}
              </div>
              {byHours ? (
                <>
                  <Bar share={s.ms / maxMs} color={ACCENT} />
                  <div style={{ fontSize: 30, opacity: 0.8, marginTop: 8 }}>{fmtHours(s.ms)} hours</div>
                </>
              ) : (
                <div style={{ fontSize: 30, opacity: 0.8 }}>Last read {fmtDate(s.lastRead)}</div>
              )}
            </div>
          </div>
        ))}
        {stats.topSeries.length === 0 && <div style={{ fontSize: 48 }}>No reads in this date range.</div>}
      </div>
      {byHours && <EstNote stats={stats} />}
    </SlideFrame>
  )
}
