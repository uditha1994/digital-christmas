import type { DecorationKind } from '@shared/constants.ts'
import type { AppConfig, CreateWishResponse, Wish } from '@shared/types.ts'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryable: boolean,
  ) {
    super(message)
  }
}

export interface WishSubmission {
  clientId: string
  message: string
  name: string
  photo: Blob
  thumb: Blob
  /** the guest's pick; omitted = surprise me (server balances the mix) */
  decoration?: DecorationKind | null
}

function extOf(blob: Blob) {
  return blob.type === 'image/webp' ? 'webp' : blob.type === 'image/png' ? 'png' : 'jpg'
}

function postOnce(input: WishSubmission, onProgress?: (p: number) => void): Promise<CreateWishResponse> {
  return new Promise((resolve, reject) => {
    const form = new FormData()
    form.append('clientId', input.clientId)
    form.append('message', input.message)
    form.append('name', input.name)
    if (input.decoration) form.append('decoration', input.decoration)
    form.append('photo', input.photo, `photo.${extOf(input.photo)}`)
    form.append('thumb', input.thumb, `thumb.${extOf(input.thumb)}`)

    const xhr = new XMLHttpRequest()
    xhr.open('POST', '/api/wishes')
    xhr.timeout = 30_000
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total)
    xhr.onload = () => {
      let body: unknown = null
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        /* non-JSON */
      }
      if (xhr.status >= 200 && xhr.status < 300) return resolve(body as CreateWishResponse)
      const msg = (body as { error?: string } | null)?.error ?? 'Something went wrong. Please try again.'
      reject(new ApiError(msg, xhr.status, xhr.status >= 500 || xhr.status === 429))
    }
    xhr.onerror = () => reject(new ApiError('Connection lost. Retrying…', 0, true))
    xhr.ontimeout = () => reject(new ApiError('The connection timed out.', 0, true))
    xhr.send(form)
  })
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * Upload with automatic retries. The same clientId is reused on every attempt,
 * so the server de-duplicates — a flaky connection can never create two wishes.
 */
export async function submitWish(input: WishSubmission, onProgress?: (p: number) => void, attempts = 4) {
  let lastError: unknown
  for (let i = 0; i < attempts; i++) {
    try {
      return await postOnce(input, onProgress)
    } catch (err) {
      lastError = err
      if (!(err instanceof ApiError) || !err.retryable) throw err
      await sleep(700 * 2 ** i)
    }
  }
  throw lastError
}

export async function fetchWishes(since = 0): Promise<Wish[]> {
  const res = await fetch(`/api/wishes?since=${since}`)
  if (!res.ok) throw new ApiError('Could not load wishes', res.status, true)
  const body = (await res.json()) as { wishes: Wish[] }
  return body.wishes
}

/** Ask the big screen to make this guest's decoration sparkle. Resolves to the cooldown in ms. */
export async function sparkleWish(id: string, clientId: string): Promise<number> {
  let res: Response
  try {
    res = await fetch(`/api/wishes/${id}/sparkle`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clientId }),
    })
  } catch {
    throw new ApiError('Connection lost. Try again.', 0, true)
  }
  const body = (await res.json().catch(() => null)) as { error?: string; cooldownMs?: number; retryAfterMs?: number } | null
  if (res.status === 429) return body?.retryAfterMs ?? 4000
  if (!res.ok) throw new ApiError(body?.error ?? 'Could not reach the tree.', res.status, res.status >= 500)
  return body?.cooldownMs ?? 8000
}

export async function fetchConfig(): Promise<AppConfig> {
  const res = await fetch('/api/config')
  if (!res.ok) throw new ApiError('Could not load config', res.status, true)
  return res.json()
}
