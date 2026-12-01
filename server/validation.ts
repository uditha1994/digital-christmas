import { NAME_MAX_LENGTH, WISH_MAX_LENGTH } from '../shared/constants.ts'

const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​-‏‪-‮⁦-⁩]/g
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Strip control/bidi characters, collapse whitespace, normalise unicode. */
export function cleanText(raw: unknown, { multiline = false } = {}): string {
  if (typeof raw !== 'string') return ''
  let s = raw.normalize('NFC').replace(CONTROL, '')
  s = multiline ? s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n') : s.replace(/\s+/g, ' ')
  return s.trim()
}

export function validateWishFields(body: Record<string, unknown>) {
  const clientId = typeof body.clientId === 'string' ? body.clientId : ''
  if (!UUID.test(clientId)) return { error: 'Invalid submission id.' } as const
  const message = cleanText(body.message, { multiline: true })
  if (!message) return { error: 'Please write a wish.' } as const
  if ([...message].length > WISH_MAX_LENGTH) return { error: `Wishes can be up to ${WISH_MAX_LENGTH} characters.` } as const
  const name = cleanText(body.name)
  if ([...name].length > NAME_MAX_LENGTH) return { error: `Names can be up to ${NAME_MAX_LENGTH} characters.` } as const
  return { clientId, message, name: name || null } as const
}

export const isUuid = (v: unknown): v is string => typeof v === 'string' && UUID.test(v)
