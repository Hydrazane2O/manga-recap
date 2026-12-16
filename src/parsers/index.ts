import type { ParseResult } from '../types/wrapped'
import { parseKotatsu } from './kotatsuParser'
import { parseTachibk } from './tachibkParser'

export { parseKotatsu, parseTachibk }

/** Zip files start with "PK". */
function isZip(b: Uint8Array): boolean {
  return b.length > 3 && b[0] === 0x50 && b[1] === 0x4b
}

/** Load the protobuf schema served from /Backup.proto (browser only). */
export async function loadProto(): Promise<string> {
  const res = await fetch(`${import.meta.env.BASE_URL}Backup.proto`)
  if (!res.ok) throw new Error('Could not load Backup.proto')
  return res.text()
}

/**
 * Detect the backup type from file contents (not just the extension) and run
 * the matching parser. `protoText` can be passed in for tests.
 */
export async function parseBackup(
  file: { name: string; bytes: Uint8Array },
  protoText?: string,
): Promise<ParseResult> {
  if (isZip(file.bytes)) return parseKotatsu(file.bytes, file.name)
  const proto = protoText ?? (await loadProto())
  return parseTachibk(file.bytes, proto, file.name)
}
