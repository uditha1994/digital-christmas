import { DECORATION_KINDS, NAME_MAX_LENGTH, WISH_MAX_LENGTH, type DecorationKind } from '../shared/constants.ts'

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Strip control/bidi characters, collapse whitespace, normalise unicode. */
export function cleanText(raw: unknown, { multiline = false } = {}): string {
  if (typeof raw !== 'string') return ''
  let s = raw.normalize('NFC').replace(CONTROL, '')
  s = multiline ? s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ')
  return s.trim()
}

type Invalid = { error: string }

function validateText(body: Record<string, unknown>): Invalid | { message: string; name: string | null } {
  const message = cleanText(body.message, { multiline: true })
  if (!message) return { error: 'Please write a wish.' }
  if ([...message].length > WISH_MAX_LENGTH) return { error: `Wishes can be up to ${WISH_MAX_LENGTH} characters.` }
  const name = cleanText(body.name)
  if ([...name].length > NAME_MAX_LENGTH) return { error: `Names can be up to ${NAME_MAX_LENGTH} characters.` }
  return { message, name: name || null }
}

export function validateWishFields(
  body: Record<string, unknown>,
): Invalid | { clientId: string; message: string; name: string | null; decoration: DecorationKind | null } {
  const clientId = typeof body.clientId === 'string' ? body.clientId : ''
  if (!UUID.test(clientId)) return { error: 'Invalid submission id.' }
  const text = validateText(body)
  if ('error' in text) return text
  // optional: the guest picked a decoration ("" / missing = surprise me)
  const wanted = body.decoration
  if (wanted !== undefined && wanted !== '' && !DECORATION_KINDS.includes(wanted as DecorationKind)) return { error: 'Unknown decoration.' }
  const decoration = wanted ? (wanted as DecorationKind) : null
  return { clientId, ...text, decoration }
}

export function validateWishEdit(
  body: Record<string, unknown>,
): Invalid | { message: string; name: string | null; decoration: DecorationKind } {
  const text = validateText(body)
  if ('error' in text) return text
  const decoration = body.decoration as DecorationKind
  if (!DECORATION_KINDS.includes(decoration)) return { error: 'Unknown decoration.' }
  return { ...text, decoration }
}

export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
