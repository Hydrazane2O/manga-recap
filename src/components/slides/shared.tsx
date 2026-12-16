import type { ReactNode, Ref } from 'react'
import type { RecapStats, RankedSeries } from '../../engine/calculateStats'
import { fmtDate } from '../../lib/format'
import { SLIDE_H, SLIDE_W } from '../../lib/exportPng'

export interface SlideCtx {
  /** Data-URL cover for a series, or null if unavailable. */
  cover: (s: RankedSeries, rank: number) => string | null
  /** Title to show, honoring the "hide titles" switch. */
  label: (s: RankedSeries, rank: number) => string
  hideTitles: boolean
}

export interface SlideProps {
  stats: RecapStats
  ctx: SlideCtx
  frameRef: Ref<HTMLDivElement>
}

export function rangeLabel(stats: RecapStats): string {
  return `${fmtDate(stats.range.start)} – ${fmtDate(stats.range.end)}`
}

interface FrameProps {
  frameRef: Ref<HTMLDivElement>
  from: string
  to: string
  accent: string
  kicker: string
  stats: RecapStats
  children: ReactNode
}

/** Shared 1080×1350 card shell. */
export function SlideFrame({ frameRef, from, to, accent, kicker, stats, children }: FrameProps) {
  return (
    <div
      ref={frameRef}
      style={{
        width: SLIDE_W,
        height: SLIDE_H,
        background: `linear-gradient(160deg, ${from}, ${to})`,
        color: '#fff',
        fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        position: 'relative',
        overflow: 'hidden',
        padding: 90,
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <div
        style={{
          position: 'absolute',
          right: -220,
          top: -220,
          width: 620,
          height: 620,
          borderRadius: '50%',
          background: accent,
          opacity: 0.13,
        }}
      />
      <div style={{ fontSize: 34, letterSpacing: 6, textTransform: 'uppercase', color: accent, fontWeight: 700 }}>
        {kicker}
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', position: 'relative' }}>
        {children}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 28, opacity: 0.7 }}>
        <span>{rangeLabel(stats)}</span>
        <span>Manga Recap</span>
      </div>
    </div>
  )
}

export function Cover({
  src,
  title,
  width,
  height,
  accent,
}: {
  src: string | null
  title: string
  width: number
  height: number
  accent: string
}) {
  const radius = Math.max(12, Math.round(width * 0.06))
  if (src) {
    return (
      <img
        src={src}
        alt=""
        style={{ width, height, objectFit: 'cover', borderRadius: radius, display: 'block', flexShrink: 0 }}
      />
    )
  }
  return (
    <div
      style={{
        width,
        height,
        borderRadius: radius,
        flexShrink: 0,
        background: `linear-gradient(135deg, ${accent}, #222)`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: Math.round(width * 0.45),
        fontWeight: 800,
      }}
    >
      {(title.trim()[0] ?? '?').toUpperCase()}
    </div>
  )
}

/** "est." note shown whenever any of the hours came from estimates. */
export function EstNote({ stats }: { stats: RecapStats }) {
  if (!stats.hoursAvailable || stats.estimatedShare <= 0.005) return null
  return (
    <div style={{ fontSize: 28, opacity: 0.7, marginTop: 18 }}>
      About {Math.round(stats.estimatedShare * 100)}% of this time is an estimate
    </div>
  )
}

export function Bar({ share, color }: { share: number; color: string }) {
  return (
    <div style={{ height: 22, borderRadius: 11, background: 'rgba(255,255,255,0.15)', overflow: 'hidden' }}>
      <div style={{ width: `${Math.max(3, Math.round(share * 100))}%`, height: '100%', background: color, borderRadius: 11 }} />
    </div>
  )
}
