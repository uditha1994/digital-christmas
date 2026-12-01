/** Limits shared by the control panel (client validation) and the server (authoritative validation). */
export const WISH_MAX_LENGTH = 160
export const NAME_MAX_LENGTH = 32
export const PHOTO_MAX_UPLOAD_BYTES = 3 * 1024 * 1024 // after client-side compression
export const THUMB_MAX_UPLOAD_BYTES = 400 * 1024
export const SOURCE_IMAGE_MAX_BYTES = 25 * 1024 * 1024 // what a guest may pick before compression
export const PHOTO_MAX_EDGE = 1080
export const THUMB_EDGE = 256
export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const

/** How long a new wish is spotlighted on the big screen before it collapses into its decoration. */
export const SPOTLIGHT_MS = 5000

export const DECORATION_KINDS = ['ball', 'gift', 'star', 'snowflake', 'bell', 'ornament'] as const
export type DecorationKind = (typeof DECORATION_KINDS)[number]

export const DECORATION_LABELS: Record<DecorationKind, string> = {
  ball: 'Glass Bauble',
  gift: 'Gift Box',
  star: 'Golden Star',
  snowflake: 'Crystal Snowflake',
  bell: 'Golden Bell',
  ornament: 'Aurora Ornament',
}
