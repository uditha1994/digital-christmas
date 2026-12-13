import {
  PHOTO_MAX_EDGE,
  PHOTO_MAX_UPLOAD_BYTES,
  SOURCE_IMAGE_MAX_BYTES,
  THUMB_EDGE,
  THUMB_MAX_UPLOAD_BYTES,
} from '@shared/constants.ts'

export class ImageError extends Error {}

export interface ProcessedSelfie {
  photo: Blob
  thumb: Blob
  previewUrl: string
  width: number
  height: number
}

type Drawable = ImageBitmap | HTMLImageElement

async function decode(file: File): Promise<Drawable> {
  try {
    // honours EXIF orientation so phone selfies are never sideways
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.decoding = 'async'
      img.src = url
      await img.decode()
      return img
    } catch {
      throw new ImageError("We couldn't read that photo. Please try a JPG or PNG.")
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))

/** whether this browser's canvas can write WebP (Safari can't: it hands back a PNG) */
let nativeWebp: boolean | undefined

/**
 * WebP for every phone: Chrome/Android encode it natively; elsewhere (iPhone
 * Safari) a small WebAssembly encoder is loaded on demand. WebP is ~30–50%
 * smaller than JPEG at the same visual quality. JPEG remains the last resort.
 */
export async function canvasToBlob(canvas: HTMLCanvasElement, quality: number, forceWasm = false): Promise<Blob> {
  if (nativeWebp !== false && !forceWasm) {
    const webp = await toBlob(canvas, 'image/webp', quality)
    nativeWebp = webp?.type === 'image/webp'
    if (webp && nativeWebp) return webp
  }
  try {
    const { default: encode } = await import('@jsquash/webp/encode')
    const data = canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height)
    const buf = await encode(data, { quality: Math.round(quality * 100), method: 4 })
    return new Blob([buf], { type: 'image/webp' })
  } catch {
    const jpeg = await toBlob(canvas, 'image/jpeg', quality)
    if (!jpeg) throw new ImageError('Could not compress photo.')
    return jpeg
  }
}

async function encodeUnder(canvas: HTMLCanvasElement, maxBytes: number, startQuality: number) {
  let q = startQuality
  let blob = await canvasToBlob(canvas, q)
  while (blob.size > maxBytes && q > 0.45) {
    q -= 0.1
    blob = await canvasToBlob(canvas, q)
  }
  if (blob.size > maxBytes) throw new ImageError('That photo is too large even after compression.')
  return blob
}

function sizeOf(src: Drawable) {
  return 'naturalWidth' in src ? { w: src.naturalWidth, h: src.naturalHeight } : { w: src.width, h: src.height }
}

/**
 * Validates, orients, resizes and compresses a selfie in the browser so only a
 * small, clean image ever travels over party Wi-Fi.
 */
export async function processSelfie(file: File): Promise<ProcessedSelfie> {
  if (!file.type.startsWith('image/') && !/\.(heic|heif|jpe?g|png|webp)$/i.test(file.name)) {
    throw new ImageError('Please choose a photo (JPG, PNG or WebP).')
  }
  if (file.size > SOURCE_IMAGE_MAX_BYTES) throw new ImageError('That photo is over 25 MB. Please pick a smaller one.')

  const src = await decode(file)
  const { w, h } = sizeOf(src)
  if (w < 64 || h < 64) throw new ImageError('That photo is too small.')

  // full photo — longest edge capped
  const scale = Math.min(1, PHOTO_MAX_EDGE / Math.max(w, h))
  const pw = Math.round(w * scale)
  const ph = Math.round(h * scale)
  const photoCanvas = document.createElement('canvas')
  photoCanvas.width = pw
  photoCanvas.height = ph
  const pctx = photoCanvas.getContext('2d')!
  pctx.imageSmoothingQuality = 'high'
  pctx.drawImage(src, 0, 0, pw, ph)

  // square thumbnail for the ornament medallion — biased upward where faces usually are
  const side = Math.min(w, h)
  const sx = (w - side) / 2
  const sy = h > w ? (h - side) * 0.3 : 0
  const thumbCanvas = document.createElement('canvas')
  thumbCanvas.width = thumbCanvas.height = THUMB_EDGE
  const tctx = thumbCanvas.getContext('2d')!
  tctx.imageSmoothingQuality = 'high'
  tctx.drawImage(src, sx, sy, side, side, 0, 0, THUMB_EDGE, THUMB_EDGE)

  if ('close' in src) src.close()

  const [photo, thumb] = await Promise.all([
    encodeUnder(photoCanvas, PHOTO_MAX_UPLOAD_BYTES, 0.86),
    encodeUnder(thumbCanvas, THUMB_MAX_UPLOAD_BYTES, 0.82),
  ])
  return { photo, thumb, previewUrl: URL.createObjectURL(photo), width: pw, height: ph }
}
