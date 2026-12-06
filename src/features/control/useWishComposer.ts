import { useCallback, useEffect, useReducer, useRef } from 'react'
import { NAME_MAX_LENGTH, WISH_MAX_LENGTH, type DecorationKind } from '@shared/constants.ts'
import type { Wish } from '@shared/types.ts'
import { ImageError, processSelfie, type ProcessedSelfie } from '@/lib/image.ts'
import { ApiError, submitWish } from '@/lib/api.ts'
import { uuid } from '@/lib/uuid.ts'

export type Step = 'welcome' | 'selfie' | 'wish' | 'sending' | 'success'

interface State {
  step: Step
  selfie: ProcessedSelfie | null
  processing: boolean
  message: string
  name: string
  /** null = surprise me */
  decoration: DecorationKind | null
  clientId: string
  progress: number
  error: string | null
  wish: Wish | null
}

type Action =
  | { type: 'go'; step: Step }
  | { type: 'processing' }
  | { type: 'selfie'; selfie: ProcessedSelfie | null }
  | { type: 'message'; value: string }
  | { type: 'name'; value: string }
  | { type: 'decoration'; value: DecorationKind | null }
  | { type: 'error'; error: string | null }
  | { type: 'progress'; value: number }
  | { type: 'sent'; wish: Wish }
  | { type: 'reset' }

const NAME_KEY = 'wish-tree:name'
const DRAFT_KEY = 'wish-tree:draft'
const readDraft = () => {
  try {
    return sessionStorage.getItem(DRAFT_KEY) ?? ''
  } catch {
    return ''
  }
}
const writeDraft = (v: string) => {
  try {
    if (v) sessionStorage.setItem(DRAFT_KEY, v)
    else sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    /* private mode */
  }
}
const readName = () => {
  try {
    return localStorage.getItem(NAME_KEY) ?? ''
  } catch {
    return ''
  }
}

function initial(): State {
  return {
    step: 'welcome',
    selfie: null,
    processing: false,
    message: readDraft(),
    name: readName(),
    decoration: null,
    clientId: uuid(),
    progress: 0,
    error: null,
    wish: null,
  }
}

function reducer(s: State, a: Action): State {
  switch (a.type) {
    case 'go':
      return { ...s, step: a.step, error: null }
    case 'processing':
      return { ...s, processing: true, error: null }
    case 'selfie':
      return { ...s, selfie: a.selfie, processing: false }
    case 'message':
      return { ...s, message: a.value.slice(0, WISH_MAX_LENGTH) }
    case 'name':
      return { ...s, name: a.value.slice(0, NAME_MAX_LENGTH) }
    case 'decoration':
      return { ...s, decoration: a.value }
    case 'error':
      return { ...s, error: a.error, processing: false }
    case 'progress':
      return { ...s, progress: a.value }
    case 'sent':
      return { ...s, wish: a.wish, step: 'success', progress: 1 }
    case 'reset':
      return { ...initial(), message: '', name: s.name, step: 'selfie' }
  }
}

export function useWishComposer() {
  const [state, dispatch] = useReducer(reducer, undefined, initial)
  const inFlight = useRef(false)

  // keep the wish text if the page reloads or the phone locks mid-way
  useEffect(() => {
    if (state.step !== 'success') writeDraft(state.message)
  }, [state.message, state.step])

  // free the preview blob URL whenever the selfie changes
  useEffect(() => {
    const url = state.selfie?.previewUrl
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [state.selfie])

  const pickFile = useCallback(async (file: File | undefined) => {
    if (!file) return
    dispatch({ type: 'processing' })
    try {
      dispatch({ type: 'selfie', selfie: await processSelfie(file) })
    } catch (err) {
      dispatch({ type: 'error', error: err instanceof ImageError ? err.message : 'Could not use that photo.' })
    }
  }, [])

  const submit = useCallback(async () => {
    const message = state.message.trim()
    if (inFlight.current || !state.selfie || !message) return
    inFlight.current = true
    const name = state.name.trim()
    try {
      localStorage.setItem(NAME_KEY, name)
    } catch {
      /* private mode */
    }
    dispatch({ type: 'go', step: 'sending' })
    dispatch({ type: 'progress', value: 0 })
    const started = performance.now()
    try {
      const res = await submitWish(
        { clientId: state.clientId, message, name, photo: state.selfie.photo, thumb: state.selfie.thumb, decoration: state.decoration },
        (p) => dispatch({ type: 'progress', value: p }),
      )
      // let the sending animation breathe even on fast networks
      const elapsed = performance.now() - started
      if (elapsed < 2200) await new Promise((r) => setTimeout(r, 2200 - elapsed))
      navigator.vibrate?.([30, 60, 30])
      writeDraft('')
      dispatch({ type: 'sent', wish: res.wish })
    } catch (err) {
      dispatch({ type: 'go', step: 'wish' })
      dispatch({ type: 'error', error: err instanceof ApiError ? err.message : 'Could not send your wish. Please try again.' })
    } finally {
      inFlight.current = false
    }
  }, [state.clientId, state.message, state.name, state.selfie, state.decoration])

  return { state, dispatch, pickFile, submit }
}
