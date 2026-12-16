const ALIASES: Record<string, string> = {
  'sci fi': 'sci-fi',
  scifi: 'sci-fi',
  'science fiction': 'sci-fi',
  shonen: 'shounen',
  shojo: 'shoujo',
  'slice-of-life': 'slice of life',
  sol: 'slice of life',
  'martial-arts': 'martial arts',
  'school-life': 'school life',
  'reincarnation': 'isekai',
  'transported to another world': 'isekai',
}

/** Tags that describe format or origin rather than genre. */
const JUNK = new Set([
  'manga',
  'manhwa',
  'manhua',
  'webtoon',
  'webtoons',
  'web comic',
  'long strip',
  'full color',
  'official colored',
  'fan colored',
  'oneshot',
  'one shot',
  'doujinshi',
  '4-koma',
  '4koma',
  'adaptation',
  'anthology',
  'award winning',
  'user created',
  'comic',
  'comics',
])

function titleCase(s: string): string {
  return s.replace(/(^|[\s-])([a-z])/g, (_, p, c) => p + c.toUpperCase())
}

/** Lowercase, split, alias, drop junk, dedupe, and title-case a raw tag list. */
export function normalizeGenres(raw: string[]): string[] {
  const out = new Set<string>()
  for (const entry of raw) {
    for (const part of entry.split(/[,;/]/)) {
      let t = part.trim().toLowerCase()
      if (t.length < 2 || t.length > 30 || /^\d+$/.test(t)) continue
      t = ALIASES[t] ?? t
      if (JUNK.has(t)) continue
      out.add(titleCase(t))
    }
  }
  return [...out]
}
