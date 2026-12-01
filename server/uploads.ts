import fs from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import multer from 'multer'
import { PHOTO_MAX_UPLOAD_BYTES, THUMB_MAX_UPLOAD_BYTES } from '../shared/constants.ts'
import { uploadsDir } from './config.ts'

/** Files are kept in memory only long enough to verify their bytes, then written to disk. */
export const wishUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: PHOTO_MAX_UPLOAD_BYTES, files: 2, fields: 8, fieldSize: 4 * 1024 },
}).fields([
  { name: 'photo', maxCount: 1 },
  { name: 'thumb', maxCount: 1 },
])

type ImageKind = 'jpg' | 'png' | 'webp'

/** Trust magic bytes, not the client-declared mimetype. */
export function sniffImage(buf: Buffer): ImageKind | null {
  if (buf.length < 12) return null
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg'
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png'
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  return null
}

export class UploadError extends Error {}

export async function persistImages(photo: Express.Multer.File | undefined, thumb: Express.Multer.File | undefined) {
  if (!photo || !thumb) throw new UploadError('A selfie is required.')
  const photoKind = sniffImage(photo.buffer)
  const thumbKind = sniffImage(thumb.buffer)
  if (!photoKind || !thumbKind) throw new UploadError('Only JPG, PNG or WebP photos are supported.')
  if (thumb.size > THUMB_MAX_UPLOAD_BYTES) throw new UploadError('Thumbnail is too large.')

  const dir = uploadsDir()
  await fs.mkdir(dir, { recursive: true })
  const base = randomUUID()
  const photoPath = `${base}.${photoKind}`
  const thumbPath = `${base}.thumb.${thumbKind}`
  await Promise.all([
    fs.writeFile(path.join(dir, photoPath), photo.buffer),
    fs.writeFile(path.join(dir, thumbPath), thumb.buffer),
  ])
  return { photoPath, thumbPath }
}

export async function discardImages(...names: string[]) {
  await Promise.allSettled(names.map((n) => fs.unlink(path.join(uploadsDir(), n))))
}
