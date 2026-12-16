export type BackupFormat = 'tachibk' | 'kotatsu'

/** How trustworthy a duration is. */
export type DurationKind = 'real' | 'estimated' | 'unknown'

/** How fine-grained the timestamps in a backup are. */
export type Granularity = 'per-chapter' | 'per-manga' | 'per-session'

/** One normalized "the user read something at this time" event. */
export interface ReadEvent {
  mangaId: string
  title: string
  source: string
  genres: string[]
  coverUrl?: string
  /** Epoch milliseconds of the read. */
  timestamp: number
  /** Duration in milliseconds. */
  durationMs: number
  durationKind: DurationKind
  chapterName?: string
}

export interface DebugReport {
  format: BackupFormat
  fileName: string
  totalEntries: number
  parsedEntries: number
  failedEntries: number
  errors: string[]
  /** Counts of how many entries have each kind of data (anonymized, no titles). */
  fieldCounts: Record<string, number>
  eventsWithRealDuration: number
  eventsWithEstimatedDuration: number
  eventsWithUnknownDuration: number
  eventsMissingTimestamp: number
  earliest?: number
  latest?: number
  /** Names of files inside a zip backup (no contents). */
  zipEntries?: string[]
  /** Top-level key names seen per section, to learn the real schema. */
  sectionKeys?: Record<string, string[]>
  /** Free-form sanity-check notes. */
  notes?: string[]
}

export interface ParseResult {
  format: BackupFormat
  granularity: Granularity
  events: ReadEvent[]
  debug: DebugReport
}
