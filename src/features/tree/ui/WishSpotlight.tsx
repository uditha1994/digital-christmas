import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { getSocket } from '@/lib/socket.ts'
import { spotlightDuration, useWishStore } from '@/store/wishStore.ts'
import { ornamentRegistry, ornamentScreenPosition } from '../wishes/registry.ts'
import { WishCard } from './WishCard.tsx'
import { SlideGreeting } from './slideshow/SlideGreeting.tsx'

const ENTER_MS = 900
const FLIGHT_MS = 2600

/** wishes whose guest has been told "it's on the tree" — slideshow replays don't re-announce */
const announced = new Set<string>()

/**
 * The 5-second "new wish" moment. The card glides in beside the tree while the
 * ornament flies up from the emitter, then the card collapses *into* the
 * ornament — so the audience sees exactly where the wish now lives.
 */
export function WishSpotlight() {
  const id = useWishStore((s) => s.spotlight)
  const wish = useWishStore((s) => (s.spotlight ? s.wishes.get(s.spotlight) : undefined))
  const [collapse, setCollapse] = useState<{ x: number; y: number } | null>(null)
  const slide = useWishStore((s) => s.spotlightMode === 'slide')
  const card = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!id || slide) return
    setCollapse(null)
    const queueLength = useWishStore.getState().spotlightQueue.length
    const fresh = useWishStore.getState().fresh.has(id) && !announced.has(id)
    const landed = setTimeout(() => {
      if (!fresh) return
      announced.add(id)
      getSocket().emit('wish:landed', id)
    }, FLIGHT_MS)
    const done = setTimeout(() => {
      const rect = card.current?.getBoundingClientRect()
      const to = ornamentScreenPosition(id)
      if (rect && to) setCollapse({ x: to.x - (rect.left + rect.width / 2), y: to.y - (rect.top + rect.height / 2) })
      else setCollapse({ x: 0, y: 40 })
    }, ENTER_MS + spotlightDuration(queueLength))
    return () => {
      clearTimeout(landed)
      clearTimeout(done)
    }
  }, [id, slide])

  if (!id || !wish) return null
  if (slide) return <SlideGreeting key={id} wish={wish} />

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-center p-[4vmin] landscape:items-center landscape:justify-start landscape:pl-[5vw]">
      <motion.div
        key={id}
        initial={{ opacity: 0, x: -60, scale: 0.92, filter: 'blur(14px)' }}
        animate={
          collapse
            ? { opacity: 0, x: collapse.x, y: collapse.y, scale: 0.04, filter: 'blur(2px)', rotate: 8 }
            : { opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)', rotate: 0 }
        }
        transition={collapse ? { duration: 1, ease: [0.7, 0, 0.84, 0] } : { duration: ENTER_MS / 1000, ease: [0.16, 1, 0.3, 1] }}
        onAnimationComplete={() => {
          if (!collapse) return
          ornamentRegistry.get(id)?.pulse()
          setTimeout(() => useWishStore.getState().nextSpotlight(), 450)
        }}
        style={{ transformOrigin: 'center' }}
      >
        <WishCard ref={card} wish={wish} variant="spotlight" />
      </motion.div>
    </div>
  )
}
