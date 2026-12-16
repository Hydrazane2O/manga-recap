import { useEffect, useMemo, useState } from 'react'

type Fetcher = typeof fetch

export interface CoverRequest {
  /** Stable key, usually the series id. */
  key: string
  title: string
  /** Cover link stored in the backup (backups never contain the image itself). */
  url?: string
}

export type CoverSource = 'backup' | 'backup-proxy' | 'anilist' | 'jikan' | 'kitsu' | 'none'

export interface CoverResult {
  dataUrl: string | null
  source: CoverSource
}

/** Free public image proxy that adds the CORS headers sites leave out. Only the image link is sent. */
export const imageProxy = (u: string) =>
  `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=600&output=jpg`

async function toDataUrl(url: string, f: Fetcher, timeoutMs = 8000): Promise<string | null> {
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), timeoutMs)
    const res = await f(url, { mode: 'cors', signal: ctrl.signal })
    clearTimeout(timer)
    if (!res.ok) return null
    const blob = await res.blob()
    if (!blob.type.startsWith('image/')) return null
    return await new Promise<string | null>((resolve) => {
      const r = new FileReader()
      r.onload = () => resolve(typeof r.result === 'string' ? r.result : null)
      r.onerror = () => resolve(null)
      r.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

/** Lowercase, drop bracketed extras like "(Official)" or "[Colored]", strip punctuation. */
const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[(\[{][^)\]}]*[)\]}]/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

function tokenOverlap(a: string, b: string): number {
  const ta = new Set(a.split(' ').filter(Boolean))
  const tb = new Set(b.split(' ').filter(Boolean))
  if (!ta.size || !tb.size) return 0
  let common = 0
  for (const t of ta) if (tb.has(t)) common++
  return common / Math.max(ta.size, tb.size)
}

/**
 * Accept a match only when the titles are the same, one contains the other, or
 * they share almost all their words, so we never show a wrong cover.
 */
export function titlesMatch(wanted: string, candidates: (string | null | undefined)[]): boolean {
  const w = norm(wanted)
  if (w.length < 2) return false
  return candidates.some((c) => {
    if (!c) return false
    const n = norm(c)
    if (!n) return false
    if (n === w) return true
    if (Math.min(n.length, w.length) >= 5 && (n.includes(w) || w.includes(n))) return true
    return n.split(' ').length >= 2 && tokenOverlap(n, w) >= 0.8
  })
}

const ANILIST_QUERY = `query ($s: String) {
  Page(perPage: 5) {
    media(search: $s, type: MANGA) {
      title { romaji english native }
      synonyms
      coverImage { extraLarge large }
    }
  }
}`

export async function anilistCoverUrl(title: string, f: Fetcher): Promise<string | null> {
  try {
    const res = await f('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query: ANILIST_QUERY, variables: { s: title } }),
    })
    if (!res.ok) return null
    const json = await res.json()
    const list: any[] = json?.data?.Page?.media ?? []
    for (const m of list) {
      const names = [m.title?.romaji, m.title?.english, m.title?.native, ...(m.synonyms ?? [])]
      if (titlesMatch(title, names)) return m.coverImage?.extraLarge || m.coverImage?.large || null
    }
    return null
  } catch {
    return null
  }
}

export async function jikanCoverUrl(title: string, f: Fetcher): Promise<string | null> {
  try {
    const res = await f(`https://api.jikan.moe/v4/manga?q=${encodeURIComponent(title)}&limit=5`)
    if (!res.ok) return null
    const json = await res.json()
    for (const m of (json?.data ?? []) as any[]) {
      const names = [m.title, m.title_english, m.title_japanese, ...((m.titles ?? []) as any[]).map((t) => t?.title)]
      if (titlesMatch(title, names)) return m.images?.jpg?.large_image_url || m.images?.jpg?.image_url || null
    }
    return null
  } catch {
    return null
  }
}

export async function kitsuCoverUrl(title: string, f: Fetcher): Promise<string | null> {
  try {
    const res = await f(
      `https://kitsu.io/api/edge/manga?filter%5Btext%5D=${encodeURIComponent(title)}&page%5Blimit%5D=5`,
      { headers: { Accept: 'application/vnd.api+json' } },
    )
    if (!res.ok) return null
    const json = await res.json()
    for (const m of (json?.data ?? []) as any[]) {
      const a = m.attributes ?? {}
      const names = [a.canonicalTitle, ...Object.values(a.titles ?? {}), ...(a.abbreviatedTitles ?? [])] as string[]
      if (titlesMatch(title, names)) return a.posterImage?.large || a.posterImage?.original || null
    }
    return null
  } catch {
    return null
  }
}

/**
 * Find a cover as a data URL (needed so PNG export can embed it), trying in order:
 * 1. the cover link from the backup, 2. that link through an image proxy,
 * 3. a title search on AniList, then MyAnimeList (Jikan), then Kitsu, each image fetched directly, then via the proxy.
 * Steps 2 and 3 only run when `online` is true.
 */
export async function resolveCover(
  req: CoverRequest,
  online: boolean,
  f: Fetcher = fetch,
): Promise<CoverResult> {
  if (req.url) {
    const direct = await toDataUrl(req.url, f)
    if (direct) return { dataUrl: direct, source: 'backup' }
    if (online) {
      const proxied = await toDataUrl(imageProxy(req.url), f)
      if (proxied) return { dataUrl: proxied, source: 'backup-proxy' }
    }
  }
  if (online) {
    const lookups: [CoverSource, (t: string, f: Fetcher) => Promise<string | null>][] = [
      ['anilist', anilistCoverUrl],
      ['jikan', jikanCoverUrl],
      ['kitsu', kitsuCoverUrl],
    ]
    for (const [source, lookup] of lookups) {
      const link = await lookup(req.title, f)
      if (!link) continue
      const direct = await toDataUrl(link, f)
      if (direct) return { dataUrl: direct, source }
      const proxied = await toDataUrl(imageProxy(link), f)
      if (proxied) return { dataUrl: proxied, source }
    }
  }
  return { dataUrl: null, source: 'none' }
}

const cache = new Map<string, Promise<CoverResult>>()

export function useCovers(
  requests: CoverRequest[],
  online: boolean,
): { map: Map<string, CoverResult>; loading: boolean } {
  const id = useMemo(
    () => JSON.stringify([online, requests.map((r) => [r.key, r.title, r.url ?? ''])]),
    [requests, online],
  )
  const [map, setMap] = useState<Map<string, CoverResult>>(new Map())
  const [loading, setLoading] = useState(requests.length > 0)

  useEffect(() => {
    let alive = true
    const [, list] = JSON.parse(id) as [boolean, [string, string, string][]]
    setLoading(list.length > 0)
    Promise.all(
      list.map(async ([key, title, url]) => {
        const ck = `${online}|${title}|${url}`
        let p = cache.get(ck)
        if (!p) {
          p = resolveCover({ key, title, url: url || undefined }, online)
          cache.set(ck, p)
        }
        return [key, await p] as const
      }),
    ).then((pairs) => {
      if (!alive) return
      setMap(new Map(pairs))
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [id, online])

  return { map, loading }
}
