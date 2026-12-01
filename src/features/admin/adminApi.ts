import type { DecorationKind } from '@shared/constants.ts'
import type { Wish } from '@shared/types.ts'
import { ApiError } from '@/lib/api.ts'

const STORAGE_KEY = 'wishtree.adminKey'

export function loadSavedKey(): string {
  try {
    return sessionStorage.getItem(STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function saveKey(key: string | null) {
  try {
    if (key) sessionStorage.setItem(STORAGE_KEY, key)
    else sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* private mode: the key just won't be remembered */
  }
}

async function request<T>(path: string, key: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: { 'x-admin-key': key, ...(init.body ? { 'content-type': 'application/json' } : {}), ...init.headers },
    })
  } catch {
    throw new ApiError('Could not reach the server.', 0, true)
  }
  if (res.status === 204) return undefined as T
  const body = (await res.json().catch(() => null)) as { error?: string } | null
  if (!res.ok) throw new ApiError(body?.error ?? 'Something went wrong.', res.status, res.status >= 500)
  return body as T
}

export const checkKey = (key: string) => request<{ ok: true }>('/admin/session', key)

export interface WishEdit {
  name: string
  message: string
  decoration: DecorationKind
}

export const updateWish = (key: string, id: string, edit: WishEdit) =>
  request<{ wish: Wish }>(`/wishes/${id}`, key, { method: 'PATCH', body: JSON.stringify(edit) }).then((r) => r.wish)

export const deleteWish = (key: string, id: string) => request<void>(`/wishes/${id}`, key, { method: 'DELETE' })
