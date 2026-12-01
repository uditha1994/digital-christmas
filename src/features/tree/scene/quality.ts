import { create } from 'zustand'

export type QualityTier = 'high' | 'medium' | 'low'

export interface QualitySettings {
  tier: QualityTier
  foliageDensity: number
  dpr: [number, number]
  bloom: boolean
  reflections: boolean
  snowCount: number
  trailDust: number
}

const PRESETS: Record<QualityTier, Omit<QualitySettings, 'tier'>> = {
  high: { foliageDensity: 1, dpr: [1, 2], bloom: true, reflections: true, snowCount: 900, trailDust: 2600 },
  medium: { foliageDensity: 0.7, dpr: [1, 1.5], bloom: true, reflections: false, snowCount: 550, trailDust: 1600 },
  low: { foliageDensity: 0.55, dpr: [0.8, 1.25], bloom: true, reflections: false, snowCount: 300, trailDust: 900 },
}

function detectInitialTier(): QualityTier {
  if (typeof window === 'undefined') return 'high'
  const params = new URLSearchParams(window.location.search)
  const forced = params.get('quality')
  if (forced === 'high' || forced === 'medium' || forced === 'low') return forced
  const coarse = window.matchMedia('(pointer: coarse)').matches
  const small = Math.min(window.innerWidth, window.innerHeight) < 600
  const cores = navigator.hardwareConcurrency ?? 4
  if (coarse && small) return 'low'
  if (coarse || cores <= 4) return 'medium'
  return 'high'
}

interface QualityStore extends QualitySettings {
  setTier: (tier: QualityTier) => void
  degrade: () => void
  upgrade: () => void
}

const ORDER: QualityTier[] = ['low', 'medium', 'high']
const hidden = () => typeof document !== 'undefined' && document.visibilityState !== 'visible'

const initial = detectInitialTier()

export const useQualityStore = create<QualityStore>((set, get) => ({
  tier: initial,
  ...PRESETS[initial],
  setTier: (tier) => set({ tier, ...PRESETS[tier] }),
  // a hidden/background tab reports terrible FPS — never judge quality from that
  degrade: () => {
    if (hidden()) return
    const next = ORDER[Math.max(0, ORDER.indexOf(get().tier) - 1)]
    if (next !== get().tier) set({ tier: next, ...PRESETS[next] })
  },
  // recover, but never above what the device was detected to handle
  upgrade: () => {
    if (hidden()) return
    const next = ORDER[Math.min(ORDER.indexOf(initial), ORDER.indexOf(get().tier) + 1)]
    if (next !== get().tier) set({ tier: next, ...PRESETS[next] })
  },
}))

export const useQuality = () => useQualityStore()
