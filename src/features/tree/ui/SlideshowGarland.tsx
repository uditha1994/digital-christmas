import { useMemo } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Wish } from '@shared/types.ts'
import { useWishStore } from '@/store/wishStore.ts'
import { useNarrow } from '@/hooks/useMediaQuery.ts'

/**
 * "Up next" garland under the slideshow card: the next guests' selfies hang
 * like baubles on a gold string with fairy lights. When a slide starts, its
 * bauble floats up toward the card and the rest slide along the string.
 */
const SLOTS = 5
const H = 60 // string band height (px)
const Y0 = 6 // string ends
const YC = 50 // control point → the droop
const SPOTS = [0.1, 0.3, 0.5, 0.7, 0.9]
const THREADS = [12, 24, 16, 28, 14]
const LIGHTS = [
  { t: 0.2, c: '#ffd98a' },
  { t: 0.4, c: '#a7f3d0' },
  { t: 0.6, c: '#ff8fa3' },
  { t: 0.8, c: '#ffd98a' },
]
const curveY = (t: number) => (1 - t) * (1 - t) * Y0 + 2 * t * (1 - t) * YC + t * t * Y0

export function SlideshowGarland() {
  const on = useWishStore((s) => s.slideshow)
  const cursor = useWishStore((s) => s.slideCursor)
  const wishes = useWishStore((s) => s.wishes)
  const narrow = useNarrow()

  const upcoming = useMemo(() => {
    const ordered = [...wishes.values()].sort((a, b) => a.seq - b.seq)
    if (ordered.length < 2) return []
    const at = ordered.findIndex((w) => w.seq > cursor)
    const from = at === -1 ? 0 : at
    const count = Math.min(SLOTS, cursor > 0 ? ordered.length - 1 : ordered.length)
    return Array.from({ length: count }, (_, k) => ordered[(from + k) % ordered.length])
  }, [wishes, cursor])

  return (
    <AnimatePresence>
      {on && !narrow && upcoming.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 24 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          className="pointer-events-none fixed right-[4vmin] bottom-[4vmin] z-10 w-[clamp(16rem,24vw,30rem)]"
          aria-hidden
        >
          <div className="flex items-baseline justify-between gap-4 px-1">
            <span className="text-[clamp(9px,0.7vw,12px)] font-semibold tracking-[0.32em] text-mist/70 uppercase">Up next</span>
            <AnimatePresence mode="wait">
              <motion.span
                key={upcoming[0].id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="truncate font-display text-[clamp(1rem,1.4vw,1.6rem)] text-champagne/90 italic"
              >
                {upcoming[0].name ?? 'A guest'}
              </motion.span>
            </AnimatePresence>
          </div>

          <div className="relative mt-1" style={{ height: H + 70 }}>
            <svg className="absolute inset-x-0 top-0 h-[60px] w-full overflow-visible" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none">
              <defs>
                <linearGradient id="garland-string" x1="0" x2="1">
                  <stop offset="0" stopColor="#e9c27a" stopOpacity="0" />
                  <stop offset="0.12" stopColor="#e9c27a" stopOpacity="0.7" />
                  <stop offset="0.88" stopColor="#e9c27a" stopOpacity="0.7" />
                  <stop offset="1" stopColor="#e9c27a" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path d={`M0 ${Y0} Q50 ${YC} 100 ${Y0}`} fill="none" stroke="url(#garland-string)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
            </svg>

            {LIGHTS.map(({ t, c }, i) => (
              <span
                key={t}
                className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 animate-[twinkle_2.4s_ease-in-out_infinite] rounded-full"
                style={{ left: `${t * 100}%`, top: curveY(t), background: c, boxShadow: `0 0 10px 2px ${c}`, animationDelay: `${-i * 0.6}s` }}
              />
            ))}

            <AnimatePresence initial={false}>
              {upcoming.map((wish, i) => (
                <Bauble key={wish.id} wish={wish} slot={i} />
              ))}
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function Bauble({ wish, slot }: { wish: Wish; slot: number }) {
  const t = SPOTS[slot]
  const first = slot === 0
  return (
    <motion.div
      className="absolute -translate-x-1/2"
      initial={{ opacity: 0, scale: 0.4, left: '108%', top: Y0 }}
      animate={{ opacity: first ? 1 : 0.82, scale: 1, left: `${t * 100}%`, top: curveY(t) }}
      exit={{ opacity: 0, y: -90, scale: 0.6, filter: 'blur(6px)', transition: { duration: 0.9, ease: [0.7, 0, 0.84, 0] } }}
      transition={{ type: 'spring', stiffness: 60, damping: 15 }}
    >
      <div className="origin-top animate-[swing_4.5s_ease-in-out_infinite]" style={{ animationDelay: `${-slot * 0.9}s` }}>
        <div className="mx-auto w-px bg-gradient-to-b from-gold/70 to-gold/30" style={{ height: THREADS[slot] }} />
        <div className="mx-auto h-1.5 w-3 rounded-t-[3px] bg-[linear-gradient(90deg,#8a6420,#f3d58e,#8a6420)]" />
        <div
          className={`relative overflow-hidden rounded-full ${
            first
              ? 'size-[clamp(3.2rem,4.6vw,4.8rem)] ring-2 ring-gold/80 shadow-[0_0_24px_rgb(233_194_122/0.45)]'
              : 'size-[clamp(2.3rem,3.2vw,3.4rem)] ring-1 ring-gold/50'
          }`}
        >
          <img src={wish.thumbUrl} alt="" className="size-full object-cover" draggable={false} />
          {/* glass bauble gloss */}
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle_at_32%_26%,rgb(255_255_255/0.55),transparent_32%),radial-gradient(circle_at_50%_120%,rgb(0_0_0/0.45),transparent_60%)]" />
        </div>
      </div>
    </motion.div>
  )
}
