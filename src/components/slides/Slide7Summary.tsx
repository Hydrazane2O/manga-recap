import { fmtHours } from '../../lib/format'
import { Cover, SlideFrame, type SlideProps } from './shared'

const ACCENT = '#ffd166'

function Stat({ big, small }: { big: string; small: string }) {
  return (
    <div>
      <div style={{ fontSize: 80, fontWeight: 900, lineHeight: 1, color: ACCENT }}>{big}</div>
      <div style={{ fontSize: 30, opacity: 0.8, marginTop: 6 }}>{small}</div>
    </div>
  )
}

export function Slide7Summary({ stats, ctx, frameRef }: SlideProps) {
  const top3 = stats.topSeries.slice(0, 3)
  const byHours = stats.ranking === 'hours'
  return (
    <SlideFrame frameRef={frameRef} from="#101820" to="#243b55" accent={ACCENT} kicker="My manga recap" stats={stats}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 30, marginBottom: 56 }}>
        {stats.hoursAvailable ? (
          <Stat big={fmtHours(stats.totalMs)} small={stats.estimatedShare > 0.005 ? 'hours (about)' : 'hours'} />
        ) : (
          <Stat big={String(stats.seriesCount)} small="series" />
        )}
        <Stat big={String(stats.activeDays)} small="days read" />
        <Stat big={stats.streak ? String(stats.streak.days) : '0'} small={stats.streakApproximate ? 'days in a row (rough)' : 'days in a row'} />
      </div>

      <div style={{ fontSize: 34, opacity: 0.75, marginBottom: 18, letterSpacing: 3, textTransform: 'uppercase' }}>
        {byHours ? 'Top manga' : 'Latest reads'}
      </div>
      <div style={{ display: 'flex', gap: 28, marginBottom: 56 }}>
        {top3.map((s, i) => (
          <div key={s.mangaId} style={{ width: 290 }}>
            <Cover src={ctx.cover(s, i + 1)} title={ctx.label(s, i + 1)} width={290} height={400} accent={ACCENT} />
            <div
              style={{
                fontSize: 30,
                fontWeight: 700,
                marginTop: 14,
                lineHeight: 1.15,
                overflow: 'hidden',
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
              }}
            >
              {i + 1}. {ctx.label(s, i + 1)}
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, fontSize: 38 }}>
        {stats.genres[0] && stats.genres.length >= 3 && (
          <div>
            <span style={{ opacity: 0.7 }}>Top genre: </span>
            <b>{stats.genres[0].name}</b>
          </div>
        )}
        <div>
          <span style={{ opacity: 0.7 }}>Reader type: </span>
          <b style={{ color: ACCENT }}>{stats.archetype.name}</b>
        </div>
      </div>
    </SlideFrame>
  )
}
