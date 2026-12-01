import { randomBytes, timingSafeEqual } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import type { RequestHandler } from 'express'
import { config } from './config.ts'

/**
 * The admin key comes from ADMIN_KEY, or is generated once and kept in the
 * data folder, so the admin page always works and the key survives restarts.
 */
function loadKey(): string {
  if (config.adminKey) return config.adminKey
  const file = path.join(config.dataDir, 'admin.key')
  try {
    const saved = fs.readFileSync(file, 'utf8').trim()
    if (saved) return saved
  } catch {
    /* first run */
  }
  const key = randomBytes(9).toString('base64url')
  fs.mkdirSync(config.dataDir, { recursive: true })
  fs.writeFileSync(file, `${key}\n`, { mode: 0o600 })
  return key
}

export const adminKey = loadKey()
const expected = Buffer.from(adminKey)

export function isAdminKey(candidate: unknown): boolean {
  if (typeof candidate !== 'string') return false
  const given = Buffer.from(candidate)
  return given.length === expected.length && timingSafeEqual(given, expected)
}

export const requireAdmin: RequestHandler = (req, res, next) => {
  if (!isAdminKey(req.get('x-admin-key'))) return void res.status(401).json({ error: 'Wrong admin key.' })
  next()
}
