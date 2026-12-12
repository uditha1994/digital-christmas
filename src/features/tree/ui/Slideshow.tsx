import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useWishStore } from '@/store/wishStore.ts'
import { FairyLights } from './slideshow/FairyLights.tsx'
import { useStringGeometry } from './slideshow/geometry.ts'

/** pause between slides, so the camera settles and the tree gets a moment of its own */
const GAP_MS = 1400

/**
 * Slideshow mode: when nothing else is happening, replay saved wishes one by
 * one through the same spotlight a new wish gets (card → collapse into its
 * decoration). New wishes from guests always go first; clicking a decoration
 * pauses the show until its card is closed.
 */
export function Slideshow() {
  const on = useWishStore((s) => s.slideshow)
  const idle = useWishStore((s) => !s.spotlight && s.spotlightQueue.length === 0 && !s.selected)
  const count = useWishStore((s) => s.wishes.size)
  const geo = useStringGeometry()

  useEffect(() => {
    if (!on || !idle || !count) return
    const t = setTimeout(() => useWishStore.getState().nextSlide(), GAP_MS)
    return () => clearTimeout(t)
  }, [on, idle, count])

  return (
    <>
      {/* a soft shadow behind the right-hand column so the card and lights read clearly */}
      <AnimatePresence>
        {on && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.2 }}
            className="pointer-events-none fixed inset-0 z-[5] bg-[radial-gradient(55%_90%_at_100%_40%,rgb(0_0_0/0.5),transparent_70%)] max-sm:hidden"
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {on && (
          <motion.div key="lights" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.2 }}>
            <FairyLights geo={geo} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

/** Small corner indicator / toggle. Visible while the show runs or while the mouse moves. */
export function SlideshowBadge({ visible }: { visible: boolean }) {
  const on = useWishStore((s) => s.slideshow)
  const total = useWishStore((s) => s.wishes.size)
  const index = useWishStore((s) => {
    let n = 0
    for (const w of s.wishes.values()) if (w.seq <= s.slideCursor) n++
    return n
  })
  const position = on ? { index, total } : null

  return (
    <AnimatePresence>
      {(on || visible) && (
        <motion.button
          type="button"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          onClick={() => useWishStore.getState().setSlideshow(!on)}
          className="fixed top-[3vmin] left-[3vmin] z-10 flex items-center gap-2.5 rounded-full bg-black/45 px-4 py-2 text-xs tracking-wide text-mist backdrop-blur transition hover:text-snow"
          aria-pressed={on}
        >
          {on ? (
            <>
              <span className="relative flex size-2">
                <span className="absolute inset-0 animate-ping rounded-full bg-gold/70" />
                <span className="relative size-2 rounded-full bg-gold" />
              </span>
              <span className="text-champagne">Slideshow</span>
              {position && position.total > 0 && position.index > 0 && (
                <span className="tabular-nums text-mist/80">
                  {position.index} / {position.total}
                </span>
              )}
              {position?.total === 0 && <span className="text-mist/70">waiting for wishes</span>}
            </>
          ) : (
            <>
              <span className="text-gold">▶</span> Start slideshow <kbd className="font-semibold text-snow">S</kbd>
            </>
          )}
        </motion.button>
      )}
    </AnimatePresence>
  )
}
