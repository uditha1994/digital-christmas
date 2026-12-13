import { randomUUID } from 'node:crypto'
import express, { Router, type ErrorRequestHandler } from 'express'
import multer from 'multer'
import type { AppConfig, CreateWishResponse } from '../shared/types.ts'
import { requireAdmin } from './admin.ts'
import { config, lanAddresses } from './config.ts'
import { createWish, findByClientId, isOwner, listWishes, removeWish, updateWish } from './db.ts'
import { emitWishCreated, emitWishRemoved, emitWishSparkle, emitWishUpdated } from './realtime.ts'
import { createRateLimiter } from './rateLimit.ts'
import { discardImages, persistImages, UploadError, wishUpload } from './uploads.ts'
import { isUuid, validateWishEdit, validateWishFields } from './validation.ts'

export const api = Router()
const allow = createRateLimiter(config.rateLimitPerMinute)

/**
 * The guest's real address. Through a Cloudflare tunnel every request reaches us
 * from cloudflared on this machine, with the visitor's address in CF-Connecting-IP.
 */
function clientIp(req: express.Request): string {
  const remote = req.socket.remoteAddress ?? ''
  const viaLocalProxy = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1'
  const cf = req.get('cf-connecting-ip')
  if (viaLocalProxy && cf) return cf
  return req.ip ?? remote ?? 'unknown'
}

api.get('/health', (_req, res) => {
  res.json({ ok: true })
})

api.get('/config', (_req, res) => {
  const body: AppConfig = { lanAddresses: lanAddresses(), publicUrl: config.publicUrl }
  res.json(body)
})

api.get('/wishes', (req, res) => {
  const since = Math.max(0, Number.parseInt(String(req.query.since ?? '0'), 10) || 0)
  res.set('Cache-Control', 'no-store').json({ wishes: listWishes(since) })
})

api.post('/wishes', wishUpload, async (req, res, next) => {
  try {
    const fields = validateWishFields(req.body ?? {})
    if ('error' in fields) return void res.status(400).json({ error: fields.error })

    // idempotent retry: same clientId → same wish, no new upload stored
    const existing = findByClientId(fields.clientId)
    if (existing) return void res.status(200).json({ wish: existing, duplicate: true } satisfies CreateWishResponse)

    if (!allow(clientIp(req))) {
      return void res.status(429).json({ error: 'Whoa, so many wishes! Please wait a moment and try again.' })
    }

    const files = req.files as Record<string, Express.Multer.File[]> | undefined
    const { photoPath, thumbPath } = await persistImages(files?.photo?.[0], files?.thumb?.[0])

    let result: CreateWishResponse
    try {
      result = createWish({
        id: randomUUID(),
        clientId: fields.clientId,
        name: fields.name,
        message: fields.message,
        photoPath,
        thumbPath,
        decoration: fields.decoration,
      })
    } catch (err) {
      await discardImages(photoPath, thumbPath)
      throw err
    }
    if (result.duplicate) {
      await discardImages(photoPath, thumbPath)
    } else {
      emitWishCreated(result.wish)
    }
    res.status(result.duplicate ? 200 : 201).json(result)
  } catch (err) {
    next(err)
  }
})

// a guest makes their own decoration sparkle on the big screen (owner only, gently rate-limited)
const SPARKLE_COOLDOWN_MS = 8000
const lastSparkle = new Map<string, number>()
api.post('/wishes/:id/sparkle', express.json({ limit: '1kb' }), (req, res) => {
  const id = String(req.params.id)
  const clientId = (req.body as { clientId?: unknown } | undefined)?.clientId
  if (!isUuid(id) || !isUuid(clientId) || !isOwner(id, clientId)) return void res.status(404).json({ error: 'Not found' })
  const now = Date.now()
  const wait = (lastSparkle.get(id) ?? 0) + SPARKLE_COOLDOWN_MS - now
  if (wait > 0) return void res.status(429).json({ error: 'Your decoration is still sparkling!', retryAfterMs: wait })
  lastSparkle.set(id, now)
  if (lastSparkle.size > 2000) lastSparkle.delete(lastSparkle.keys().next().value!)
  emitWishSparkle(id)
  res.json({ ok: true, cooldownMs: SPARKLE_COOLDOWN_MS })
})

// ── admin (x-admin-key header) ───────────────────────────────────────────────
api.get('/admin/session', requireAdmin, (_req, res) => {
  res.json({ ok: true })
})

api.patch('/wishes/:id', requireAdmin, express.json({ limit: '4kb' }), (req, res) => {
  const id = String(req.params.id)
  if (!isUuid(id)) return void res.status(404).json({ error: 'Not found' })
  const edit = validateWishEdit(req.body ?? {})
  if ('error' in edit) return void res.status(400).json({ error: edit.error })
  const wish = updateWish(id, edit)
  if (!wish) return void res.status(404).json({ error: 'Not found' })
  emitWishUpdated(wish)
  res.json({ wish })
})

api.delete('/wishes/:id', requireAdmin, (req, res) => {
  const id = String(req.params.id)
  if (!removeWish(id)) return void res.status(404).json({ error: 'Not found' })
  emitWishRemoved(id)
  res.status(204).end()
})

export const apiErrors: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'That photo is too large.' : 'Upload rejected.'
    return void res.status(413).json({ error: msg })
  }
  if (err instanceof UploadError) return void res.status(400).json({ error: err.message })
  console.error('[api]', err)
  res.status(500).json({ error: 'The tree hiccuped. Please try again.' })
}
