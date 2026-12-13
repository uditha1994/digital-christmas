import type { DecorationKind } from './constants.ts'

export interface Wish {
  id: string
  /** Monotonic server sequence; also used to fetch missed wishes after a reconnect. */
  seq: number
  name: string | null
  message: string
  photoUrl: string
  thumbUrl: string
  decoration: DecorationKind
  /** Index into the tree's deterministic decoration slots — unique per wish. */
  slot: number
  /** Server timestamp (ISO 8601). */
  createdAt: string
}

export interface CreateWishResponse {
  wish: Wish
  /** True when this clientId was already submitted (idempotent retry). */
  duplicate: boolean
}

export interface AppConfig {
  /** LAN IPv4 addresses of the host machine; the client adds its own protocol + port. */
  lanAddresses: string[]
  /** Public https origin (Cloudflare tunnel) when the party is online, else null. */
  publicUrl: string | null
}

export interface ServerToClientEvents {
  'wish:created': (wish: Wish) => void
  /** An admin edited the wish's text or decoration. */
  'wish:updated': (wish: Wish) => void
  'wish:removed': (payload: { id: string }) => void
  /** The guest asked their decoration to sparkle on the big screen. */
  'wish:sparkle': (payload: { id: string }) => void
  /** Sent to the guest who made a wish once a tree display has shown it. */
  'wish:landed': (payload: { id: string }) => void
  'presence': (payload: { displays: number }) => void
}

export interface ClientToServerEvents {
  'display:join': () => void
  'wish:watch': (id: string) => void
  'wish:landed': (id: string) => void
}
