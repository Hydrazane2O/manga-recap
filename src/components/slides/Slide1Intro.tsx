import { fmtHours } from '../../lib/format'
import { EstNote, SlideFrame, type SlideProps } from './shared'

const ACCENT = '#ffb703'

export function Slide1Intro({ stats, frameRef }: SlideProps) {
  return (
    <SlideFrame frameRef={frameRef} from="#1b1035" to="#3a1c71" accent={ACCENT} kicker="Your manga recap" stats={stats}>
      {stats.hoursAvailable ? (
        <>
          <div style={{ fontSize: 48, opacity: 0.85 }}>{stats.estimatedShare > 0.005 ? 'You spent about' : 'You spent'}</div>
          <div style={{ fontSize: 230, fontWeight: 900, lineHeight: 1, color: ACCENT }}>{fmtHours(stats.totalMs)}</div>
          <div style={{ fontSize: 64, fontWeight: 700 }}>hours reading</div>
          <EstNote stats={stats} />
        </>
      ) : (
        <>
          <div style={{ fontSize: 48, opacity: 0.85 }}>You read</div>
          <div style={{ fontSize: 230, fontWeight: 900, lineHeight: 1, color: ACCENT }}>{stats.seriesCount}</div>
          <div style={{ fontSize: 64, fontWeight: 700 }}>different series</div>
          <div style={{ fontSize: 28, opacity: 0.7, marginTop: 18 }}>
            Your backup doesn't save reading time, so hours aren't shown.
          </div>
        </>
      )}
      <div style={{ display: 'flex', gap: 70, marginTop: 80 }}>
        <div>
          <div style={{ fontSize: 96, fontWeight: 800 }}>{stats.activeDays}</div>
          <div style={{ fontSize: 34, opacity: 0.8 }}>
            {stats.streakApproximate ? 'days you read (rough)' : 'days you read'}
          </div>
        </div>
        {stats.hoursAvailable && (
          <div>
            <div style={{ fontSize: 96, fontWeight: 800 }}>{stats.seriesCount}</div>
            <div style={{ fontSize: 34, opacity: 0.8 }}>series</div>
          </div>
        )}
        {stats.granularity === 'per-chapter' && (
          <div>
            <div style={{ fontSize: 96, fontWeight: 800 }}>{stats.eventCount.toLocaleString()}</div>
            <div style={{ fontSize: 34, opacity: 0.8 }}>chapters</div>
          </div>
        )}
      </div>
    </SlideFrame>
  )
}
