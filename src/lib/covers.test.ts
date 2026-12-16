import { describe, expect, it } from 'vitest'
import { anilistCoverUrl, jikanCoverUrl, kitsuCoverUrl, resolveCover, titlesMatch } from './covers'

// Minimal FileReader for the node test environment.
class FakeReader {
  result: string | null = null
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  readAsDataURL(_b: Blob) {
    this.result = 'data:image/png;base64,AAAA'
    queueMicrotask(() => this.onload?.())
  }
}
;(globalThis as any).FileReader = FakeReader

const img = () => new Response(new Blob(['x'], { type: 'image/png' }), { status: 200 })
const blocked = () => Promise.reject(new TypeError('CORS'))

describe('titlesMatch', () => {
  it('accepts equal or contained titles, rejects unrelated ones', () => {
    expect(titlesMatch('Skyward Lanterns', ['skyward lanterns'])).toBe(true)
    expect(titlesMatch('Skyward Lanterns (Official)', ['Skyward Lanterns'])).toBe(true)
    expect(titlesMatch('Skyward Lanterns', ['Iron Orchard', null])).toBe(false)
    expect(titlesMatch('A', ['A Very Long Title'])).toBe(false)
    // bracketed extras and word order differences from sources
    expect(titlesMatch('The Quiet Tide Café [Official Colored]', ['The Quiet Tide Cafe'])).toBe(true)
    expect(titlesMatch('Rebirth of a Lazy Mage', ['Lazy Mage Rebirth of a'])).toBe(true)
    expect(titlesMatch('Dungeon Gardener', ['Dungeon Master Chronicles'])).toBe(false)
  })
})

describe('resolveCover', () => {
  it('uses the backup link when it can be fetched', async () => {
    const f = (async () => img()) as unknown as typeof fetch
    const r = await resolveCover({ key: '1', title: 'X', url: 'https://a/b.jpg' }, true, f)
    expect(r.source).toBe('backup')
    expect(r.dataUrl).toMatch(/^data:image/)
  })

  it('falls back to the proxy when the direct fetch is blocked', async () => {
    const f = (async (u: string) => (u.startsWith('https://wsrv.nl') ? img() : blocked())) as unknown as typeof fetch
    const r = await resolveCover({ key: '1', title: 'X', url: 'https://a/b.jpg' }, true, f)
    expect(r.source).toBe('backup-proxy')
  })

  it('falls back to AniList by title when the backup link is dead', async () => {
    const f = (async (u: string) => {
      if (u === 'https://graphql.anilist.co')
        return new Response(
          JSON.stringify({
            data: { Page: { media: [{ title: { romaji: 'Skyward Lanterns' }, synonyms: [], coverImage: { large: 'https://s4.anilist.co/c.jpg' } }] } },
          }),
          { status: 200 },
        )
      if (u === 'https://s4.anilist.co/c.jpg') return img()
      return blocked()
    }) as unknown as typeof fetch
    const r = await resolveCover({ key: '1', title: 'Skyward Lanterns', url: 'https://dead/x.jpg' }, true, f)
    expect(r.source).toBe('anilist')
  })

  it('does not use a wrong AniList match', async () => {
    const f = (async (u: string) =>
      u === 'https://graphql.anilist.co'
        ? new Response(
            JSON.stringify({ data: { Page: { media: [{ title: { romaji: 'Totally Different' }, coverImage: { large: 'https://s4/c.jpg' } }] } } }),
            { status: 200 },
          )
        : blocked()) as unknown as typeof fetch
    expect(await anilistCoverUrl('Skyward Lanterns', f)).toBeNull()
  })

  it('makes no online requests when online lookup is off', async () => {
    const seen: string[] = []
    const f = (async (u: string) => {
      seen.push(u)
      return blocked()
    }) as unknown as typeof fetch
    const r = await resolveCover({ key: '1', title: 'X', url: 'https://a/b.jpg' }, false, f)
    expect(r.source).toBe('none')
    expect(seen).toEqual(['https://a/b.jpg'])
  })

  it('tries MyAnimeList then Kitsu when AniList has nothing', async () => {
    const f = (async (u: string) => {
      if (u.startsWith('https://api.jikan.moe'))
        return new Response(JSON.stringify({ data: [{ title: 'Other Thing', images: { jpg: { large_image_url: 'https://cdn/x.jpg' } } }] }), { status: 200 })
      if (u.startsWith('https://kitsu.io'))
        return new Response(
          JSON.stringify({ data: [{ attributes: { canonicalTitle: 'Skyward Lanterns', titles: {}, posterImage: { large: 'https://media.kitsu/p.jpg' } } }] }),
          { status: 200 },
        )
      if (u === 'https://media.kitsu/p.jpg') return img()
      return blocked()
    }) as unknown as typeof fetch
    expect(await jikanCoverUrl('Skyward Lanterns', f)).toBeNull()
    expect(await kitsuCoverUrl('Skyward Lanterns', f)).toBe('https://media.kitsu/p.jpg')
    const r = await resolveCover({ key: '1', title: 'Skyward Lanterns' }, true, f)
    expect(r.source).toBe('kitsu')
  })
})
