import { create } from 'zustand'
import type { Wish } from '@shared/types.ts'
import { SPOTLIGHT_MS } from '@shared/constants.ts'

export type ConnectionState = 'connecting' | 'online' | 'offline'

interface WishState {
  wishes: Map<string, Wish>
  /** ids that arrived live during this session (animate in + spotlight) */
  fresh: Set<string>
  /** queue of wish ids waiting for their 5-second spotlight */
  spotlightQueue: string[]
  spotlight: string | null
  /** 'new' = a guest's wish arriving live, 'slide' = a slideshow replay */
  spotlightMode: 'new' | 'slide'
  /** wish opened by clicking its decoration */
  selected: string | null
  connection: ConnectionState
  lastSeq: number
  /** slideshow mode: replays saved wishes one by one through the spotlight */
  slideshow: boolean
  /** seq of the wish the slideshow showed last */
  slideCursor: number
  /** last wish featured by the spotlight (new or slide), so the show doesn't repeat it straight away */
  lastFeatured: string | null

  /** decorations a guest asked to sparkle from their phone */
  sparkles: { id: string; key: number }[]
  sparkle: (id: string) => void
  clearSparkle: (key: number) => void

  setSlideshow: (on: boolean) => void
  /** feature the next saved wish (only when nothing else is on screen) */
  nextSlide: () => void

  hydrate: (list: Wish[]) => void
  receive: (wish: Wish) => void
  /** apply an admin edit; ignored for wishes this display doesn't have */
  update: (wish: Wish) => void
  /** after a reconnect: add new wishes, apply edits, drop deleted ones */
  reconcile: (list: Wish[]) => void
  remove: (id: string) => void
  nextSpotlight: () => void
  select: (id: string | null) => void
  setConnection: (c: ConnectionState) => void
}

export const useWishStore = create<WishState>((set, get) => ({
  wishes: new Map(),
  fresh: new Set(),
  spotlightQueue: [],
  spotlight: null,
  spotlightMode: 'new',
  selected: null,
  connection: 'connecting',
  lastSeq: 0,
  slideshow: false,
  slideCursor: 0,
  lastFeatured: null,

  sparkles: [],
  sparkle: (id) =>
    set((s) => (s.wishes.has(id) ? { sparkles: [...s.sparkles.slice(-5), { id, key: performance.now() + Math.random() }] } : {})),
  clearSparkle: (key) => set((s) => ({ sparkles: s.sparkles.filter((x) => x.key !== key) })),

  setSlideshow: (slideshow) => set({ slideshow }),

  nextSlide: () => {
    const s = get()
    if (!s.slideshow || s.spotlight || s.spotlightQueue.length || s.selected || !s.wishes.size) return
    const ordered = [...s.wishes.values()].sort((a, b) => a.seq - b.seq)
    const at = ordered.findIndex((w) => w.seq > s.slideCursor)
    let i = at === -1 ? 0 : at
    if (ordered[i].id === s.lastFeatured && ordered.length > 1) i = (i + 1) % ordered.length
    const next = ordered[i]
    set({ spotlight: next.id, spotlightMode: 'slide', slideCursor: next.seq, lastFeatured: next.id })
  },

  hydrate: (list) =>
    set((s) => {
      const wishes = new Map(s.wishes)
      let lastSeq = s.lastSeq
      for (const w of list) {
        wishes.set(w.id, w)
        lastSeq = Math.max(lastSeq, w.seq)
      }
      return { wishes, lastSeq }
    }),

  receive: (wish) => {
    const s = get()
    if (s.wishes.has(wish.id)) return // duplicate delivery (reconnect replay)
    const wishes = new Map(s.wishes).set(wish.id, wish)
    const fresh = new Set(s.fresh).add(wish.id)
    const queue = [...s.spotlightQueue, wish.id]
    set({ wishes, fresh, spotlightQueue: queue, lastSeq: Math.max(s.lastSeq, wish.seq) })
    if (!s.spotlight) get().nextSpotlight()
  },

  update: (wish) =>
    set((s) => (s.wishes.has(wish.id) ? { wishes: new Map(s.wishes).set(wish.id, wish) } : {})),

  reconcile: (list) => {
    const live = new Set(list.map((w) => w.id))
    for (const id of get().wishes.keys()) if (!live.has(id)) get().remove(id)
    for (const w of list) {
      if (get().wishes.has(w.id)) get().update(w)
      else get().receive(w)
    }
  },

  remove: (id) =>
    set((s) => {
      const wishes = new Map(s.wishes)
      wishes.delete(id)
      return {
        wishes,
        spotlightQueue: s.spotlightQueue.filter((x) => x !== id),
        spotlight: s.spotlight === id ? null : s.spotlight,
        selected: s.selected === id ? null : s.selected,
      }
    }),

  nextSpotlight: () =>
    set((s) => {
      const [next, ...rest] = s.spotlightQueue
      return { spotlight: next ?? null, spotlightMode: 'new', spotlightQueue: rest, lastFeatured: next ?? s.lastFeatured }
    }),

  select: (id) => set({ selected: id }),
  setConnection: (connection) => set({ connection }),
}))

/** Shorter spotlights when a queue builds up, so a rush of wishes never lags far behind. */
export function spotlightDuration(queueLength: number) {
  if (queueLength >= 6) return 3200
  if (queueLength >= 3) return 4000
  return SPOTLIGHT_MS
}
