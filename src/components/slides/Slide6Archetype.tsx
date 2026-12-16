import { SlideFrame, type SlideProps } from './shared'

const ACCENT = '#c77dff'

export function Slide6Archetype({ stats, frameRef }: SlideProps) {
  const a = stats.archetype
  return (
    <SlideFrame frameRef={frameRef} from="#1a0933" to="#4a1d8f" accent={ACCENT} kicker="Your reader type" stats={stats}>
      <div style={{ fontSize: 44, opacity: 0.85 }}>You are a</div>
      <div style={{ fontSize: 124, fontWeight: 900, lineHeight: 1.02, color: ACCENT, margin: '14px 0 34px' }}>{a.name}</div>
      <div style={{ fontSize: 46, lineHeight: 1.3 }}>{a.tagline}</div>
      <div style={{ marginTop: 70, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {a.evidence.map((e, i) => (
          <div
            key={i}
            style={{
              fontSize: 34,
              padding: '22px 30px',
              borderRadius: 18,
              background: 'rgba(255,255,255,0.12)',
              lineHeight: 1.3,
            }}
          >
            {e}
          </div>
        ))}
      </div>
    </SlideFrame>
  )
}
