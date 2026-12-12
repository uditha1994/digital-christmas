/**
 * Draws a guest's wish as a shareable keepsake card (1080×1350 PNG), in the
 * Christmas-Eve style: cranberry glow, gold frame, holly-ringed selfie medallion, serif wish.
 */
interface CardInput {
  photoUrl: string
  message: string
  name: string | null
  decorationLabel: string
}

const W = 1080
const H = 1350
const SERIF = '"Instrument Serif", Georgia, serif'
const SANS = '"Manrope Variable", system-ui, sans-serif'

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('image failed'))
    img.src = src
  })
}

/** deterministic sparkle field, so the same wish always gets the same sky */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  const lines: string[] = []
  for (const para of text.split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const test = line ? `${line} ${word}` : word
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line)
        line = word
      } else line = test
    }
    lines.push(line)
  }
  return lines
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  const widths = [...text].map((c) => ctx.measureText(c).width)
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (widths.length - 1)
  let cx = x - total / 2
  ;[...text].forEach((c, i) => {
    ctx.fillText(c, cx + widths[i] / 2, y)
    cx += widths[i] + spacing
  })
}

export async function renderWishCard({ photoUrl, message, name, decorationLabel }: CardInput): Promise<Blob> {
  await Promise.all(
    [`64px ${SERIF}`, `italic 64px ${SERIF}`, `600 26px ${SANS}`].map((f) => document.fonts?.load(f).catch(() => null)),
  )
  const photo = await loadImage(photoUrl)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  // ── background: deep pine glow + vignette + sparkles
  ctx.fillStyle = '#070405'
  ctx.fillRect(0, 0, W, H)
  let g = ctx.createRadialGradient(W / 2, 420, 40, W / 2, 420, 900)
  g.addColorStop(0, 'rgba(150, 22, 42, 0.55)')
  g.addColorStop(0.55, 'rgba(60, 10, 20, 0.5)')
  g.addColorStop(1, 'rgba(7, 4, 5, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  const rand = rng([...message].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7))
  for (let i = 0; i < 140; i++) {
    const r = rand() * 1.8 + 0.4
    ctx.globalAlpha = 0.15 + rand() * 0.55
    ctx.fillStyle = rand() > 0.6 ? '#ffe2a0' : '#fff4ea'
    ctx.beginPath()
    ctx.arc(rand() * W, rand() * H, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.globalAlpha = 1

  // ── chamfered gold frame
  const m = 40
  const cut = 44
  ctx.strokeStyle = 'rgba(233, 194, 122, 0.6)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(m + cut, m)
  ctx.lineTo(W - m, m)
  ctx.lineTo(W - m, H - m - cut)
  ctx.lineTo(W - m - cut, H - m)
  ctx.lineTo(m, H - m)
  ctx.lineTo(m, m + cut)
  ctx.closePath()
  ctx.stroke()

  // ── header
  ctx.fillStyle = '#c9b9a8'
  ctx.font = `600 24px ${SANS}`
  spaced(ctx, 'THE WISH TREE', W / 2, 128, 9)
  g = ctx.createLinearGradient(W / 2 - 140, 0, W / 2 + 140, 0)
  g.addColorStop(0, 'rgba(233,194,122,0)')
  g.addColorStop(0.5, 'rgba(233,194,122,0.9)')
  g.addColorStop(1, 'rgba(233,194,122,0)')
  ctx.fillStyle = g
  ctx.fillRect(W / 2 - 140, 152, 280, 1.5)

  // ── selfie medallion
  const cx = W / 2
  const cy = 400
  const r = 180
  const halo = ctx.createRadialGradient(cx, cy, r * 0.8, cx, cy, r * 1.7)
  halo.addColorStop(0, 'rgba(233,194,122,0.35)')
  halo.addColorStop(1, 'rgba(233,194,122,0)')
  ctx.fillStyle = halo
  ctx.fillRect(cx - r * 2, cy - r * 2, r * 4, r * 4)
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  const s = Math.max((r * 2) / photo.width, (r * 2) / photo.height)
  const pw = photo.width * s
  const ph = photo.height * s
  ctx.drawImage(photo, cx - pw / 2, cy - ph / 2 - (ph > pw ? ph * 0.06 : 0), pw, ph)
  ctx.restore()
  g = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r)
  g.addColorStop(0, '#fff3d6')
  g.addColorStop(0.45, '#e3b562')
  g.addColorStop(1, '#8b6224')
  ctx.strokeStyle = g
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.arc(cx, cy, r + 4, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([3, 12])
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(233,194,122,0.6)'
  ctx.beginPath()
  ctx.arc(cx, cy, r + 30, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])

  // ── decoration chip
  ctx.font = `600 22px ${SANS}`
  const chip = `✦  ${decorationLabel.toUpperCase()}`
  const cw = ctx.measureText(chip).width + 64
  const chipY = cy + r + 34
  ctx.fillStyle = 'rgba(5,5,5,0.85)'
  ctx.strokeStyle = 'rgba(233,194,122,0.55)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(cx - cw / 2, chipY - 24, cw, 48, 24)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#e9c27a'
  ctx.fillText(chip, cx, chipY + 8)

  // ── the wish (shrinks to fit)
  const maxW = W - 220
  let size = 66
  let lines: string[] = []
  for (; size >= 40; size -= 4) {
    ctx.font = `${size}px ${SERIF}`
    lines = wrap(ctx, `“${message}”`, maxW)
    if (lines.length <= 5) break
  }
  const lh = size * 1.18
  const top = 790 + Math.max(0, (5 - lines.length) * lh * 0.35)
  ctx.fillStyle = '#f4f7f5'
  lines.forEach((line, i) => ctx.fillText(line, W / 2, top + i * lh))

  // ── name
  const nameY = top + lines.length * lh + 46
  ctx.font = `italic 56px ${SERIF}`
  ctx.fillStyle = '#f6e7c8'
  ctx.fillText(`— ${name || 'A guest'}`, W / 2, Math.min(nameY, H - 170))

  // ── footer
  ctx.font = `600 22px ${SANS}`
  ctx.fillStyle = 'rgba(201,185,168,0.8)'
  spaced(ctx, `✦  CHRISTMAS ${new Date().getFullYear()}  ✦`, W / 2, H - 96, 6)

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('render failed'))), 'image/png'))
}

/** Share sheet where the browser supports sharing images, otherwise a download. */
export async function shareOrSave(blob: Blob, filename: string): Promise<'shared' | 'saved' | 'cancelled'> {
  const file = new File([blob], filename, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'My Christmas wish' })
      return 'shared'
    } catch (err) {
      if ((err as Error).name === 'AbortError') return 'cancelled'
    }
  }
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 15_000)
  return 'saved'
}
