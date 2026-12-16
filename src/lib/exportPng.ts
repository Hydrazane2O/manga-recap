import { toPng } from 'html-to-image'
import JSZip from 'jszip'

export const SLIDE_W = 1080
export const SLIDE_H = 1350

const opts = { pixelRatio: 1, width: SLIDE_W, height: SLIDE_H, cacheBust: false } as const

/**
 * Render a slide node to a PNG data URL. The first call is thrown away: on
 * Safari the first render often comes out missing images or fonts.
 */
export async function slideToPng(node: HTMLElement): Promise<string> {
  try {
    await document.fonts?.ready
    await toPng(node, opts)
  } catch {
    /* warm-up only */
  }
  return toPng(node, opts)
}

export function downloadDataUrl(dataUrl: string, fileName: string) {
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = fileName
  document.body.appendChild(a)
  a.click()
  a.remove()
}

export async function downloadZip(files: { name: string; dataUrl: string }[], zipName: string) {
  const zip = new JSZip()
  for (const f of files) zip.file(f.name, f.dataUrl.split(',')[1], { base64: true })
  const blob = await zip.generateAsync({ type: 'blob' })
  const url = URL.createObjectURL(blob)
  downloadDataUrl(url, zipName)
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
