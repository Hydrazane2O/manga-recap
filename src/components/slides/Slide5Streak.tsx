import { fmtHours, fmtShortDate, pct } from '../../lib/format'
import { SlideFrame, type SlideProps } from './shared'

const ACCENT = '#ff9f1c'

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div style={{ fontSize: 30, opacity: 0.7 }}>{label}</div>
      <div style={{ fontSize: 50, fontWeight: 800 }}>{value}</div>
    </div>
  )
}

export function Slide5Streak({ stats, frameRef }: SlideProps) {
  const st = stats.streak
  return (
    <SlideFrame frameRef={frameRef} from="#2b1500" to="#7a3b00" accent={ACCENT} kicker="Your reading habits" stats={stats}>
      {st ? (
        <>
          <div style={{ fontSize: 44, opacity: 0.85 }}>
            {stats.streakApproximate ? 'Your longest run (rough)' : 'Your longest streak'}
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 24 }}>
            <div style={{ fontSize: 260, fontWeight: 900, lineHeight: 1, color: ACCENT }}>{st.days}</div>
            <div style={{ fontSize: 70, fontWeight: 700 }}>{st.days === 1 ? 'day' : 'days'} in a row</div>
          </div>
          <div style={{ fontSize: 38, opacity: 0.85, marginTop: 6 }}>
            {fmtShortDate(st.start)} to {fmtShortDate(st.end)}
          </div>
        </>
      ) : (
        <div style={{ fontSize: 48 }}>No reads in this date range.</div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 44, marginTop: 80 }}>
        {stats.busiestWeekday && <Fact label="Favorite day to read" value={stats.busiestWeekday.name} />}
        {stats.peakHour && <Fact label="Favorite time" value={stats.peakHour.label} />}
        {stats.busiestMonth && <Fact label="Busiest month" value={stats.busiestMonth.name} />}
        {stats.daypart && <Fact label="Most reading in the" value={`${stats.daypart.name} (${pct(stats.daypart.share)})`} />}
        {stats.bestDay && (
          <Fact
            label="Biggest reading day"
            value={
              stats.hoursAvailable
                ? `${fmtShortDate(stats.bestDay.date)} · ${fmtHours(stats.bestDay.ms)} h`
                : fmtShortDate(stats.bestDay.date)
            }
          />
        )}
      </div>
      {stats.streakApproximate && (
        <div style={{ fontSize: 26, opacity: 0.65, marginTop: 36 }}>
          Your backup only saves one date per manga, so this is a rough guess.
        </div>
      )}
    </SlideFrame>
  )
}
