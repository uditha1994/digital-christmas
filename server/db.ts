import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { DECORATION_KINDS, type DecorationKind } from '../shared/constants.ts'
import type { Wish } from '../shared/types.ts'
import { config } from './config.ts'

fs.mkdirSync(config.dataDir, { recursive: true })
const db = new DatabaseSync(path.join(config.dataDir, 'wishes.db'))

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  CREATE TABLE IF NOT EXISTS wishes (
    seq         INTEGER PRIMARY KEY AUTOINCREMENT,
    id          TEXT NOT NULL UNIQUE,
    client_id   TEXT NOT NULL UNIQUE,
    name        TEXT,
    message     TEXT NOT NULL,
    photo_path  TEXT NOT NULL,
    thumb_path  TEXT NOT NULL,
    decoration  TEXT NOT NULL,
    slot        INTEGER NOT NULL UNIQUE,
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    deleted_at  TEXT
  );
  CREATE INDEX IF NOT EXISTS wishes_live ON wishes (deleted_at, seq);
`)

interface Row {
  seq: number
  id: string
  name: string | null
  message: string
  photo_path: string
  thumb_path: string
  decoration: DecorationKind
  slot: number
  created_at: string
}

const toWish = (r: Row): Wish => ({
  id: r.id,
  seq: r.seq,
  name: r.name,
  message: r.message,
  photoUrl: `/uploads/${r.photo_path}`,
  thumbUrl: `/uploads/${r.thumb_path}`,
  decoration: r.decoration,
  slot: r.slot,
  createdAt: r.created_at,
})

const q = {
  list: db.prepare('SELECT * FROM wishes WHERE deleted_at IS NULL AND seq > ? ORDER BY seq ASC LIMIT 1000'),
  byClient: db.prepare('SELECT * FROM wishes WHERE client_id = ?'),
  byId: db.prepare('SELECT * FROM wishes WHERE id = ?'),
  nextSlot: db.prepare('SELECT COALESCE(MAX(slot) + 1, 0) AS slot FROM wishes'),
  kindCounts: db.prepare('SELECT decoration, COUNT(*) AS n FROM wishes WHERE deleted_at IS NULL GROUP BY decoration'),
  insert: db.prepare(`INSERT INTO wishes (id, client_id, name, message, photo_path, thumb_path, decoration, slot)
                      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`),
  update: db.prepare('UPDATE wishes SET name = ?, message = ?, decoration = ? WHERE id = ? AND deleted_at IS NULL'),
  softDelete: db.prepare("UPDATE wishes SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE id = ? AND deleted_at IS NULL"),
}

export function listWishes(sinceSeq = 0): Wish[] {
  return (q.list.all(sinceSeq) as unknown as Row[]).map(toWish)
}

export function findByClientId(clientId: string): Wish | null {
  const row = q.byClient.get(clientId) as Row | undefined
  return row ? toWish(row) : null
}

/**
 * Balanced decoration assignment: pick the least-used kind so the tree keeps
 * a pleasing mix, breaking ties randomly so it never feels mechanical.
 */
function chooseDecoration(): DecorationKind {
  const counts = new Map<string, number>(DECORATION_KINDS.map((k) => [k, 0]))
  for (const r of q.kindCounts.all() as { decoration: string; n: number }[]) counts.set(r.decoration, r.n)
  const min = Math.min(...counts.values())
  const pool = DECORATION_KINDS.filter((k) => counts.get(k) === min)
  return pool[Math.floor(Math.random() * pool.length)]
}

export interface NewWish {
  id: string
  clientId: string
  name: string | null
  message: string
  photoPath: string
  thumbPath: string
  /** the guest's own pick; null = balanced automatic choice */
  decoration?: DecorationKind | null
}

/**
 * Inserts a wish and assigns its decoration + unique slot atomically.
 * node:sqlite is synchronous, so concurrent submissions are serialised for free.
 */
export function createWish(input: NewWish): { wish: Wish; duplicate: boolean } {
  db.exec('BEGIN IMMEDIATE')
  try {
    const existing = findByClientId(input.clientId)
    if (existing) {
      db.exec('COMMIT')
      return { wish: existing, duplicate: true }
    }
    const { slot } = q.nextSlot.get() as { slot: number }
    const decoration = input.decoration ?? chooseDecoration()
    q.insert.run(input.id, input.clientId, input.name, input.message, input.photoPath, input.thumbPath, decoration, slot)
    db.exec('COMMIT')
    return { wish: toWish(q.byId.get(input.id) as unknown as Row), duplicate: false }
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }
}

/** True when this wish exists, is live, and was submitted by this clientId. */
export function isOwner(id: string, clientId: string): boolean {
  const row = q.byId.get(id) as (Row & { client_id: string; deleted_at: string | null }) | undefined
  return !!row && !row.deleted_at && row.client_id === clientId
}

export function removeWish(id: string): boolean {
  return Number(q.softDelete.run(id).changes) > 0
}

export interface WishEdit {
  name: string | null
  message: string
  decoration: DecorationKind
}

/** Edits a live wish in place; its slot, photo and timestamps stay the same. */
export function updateWish(id: string, edit: WishEdit): Wish | null {
  const changes = Number(q.update.run(edit.name, edit.message, edit.decoration, id).changes)
  return changes > 0 ? toWish(q.byId.get(id) as unknown as Row) : null
}
