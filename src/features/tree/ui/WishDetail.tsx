import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useWishStore } from '@/store/wishStore.ts'
import { ornamentScreenPosition } from '../wishes/registry.ts'
import { WishCard } from './WishCard.tsx'

let closer: (() => void) | null = null
/** Lets the 3D canvas close the card (e.g. tapping empty space) with the collapse animation. */
export function requestDetailClose() {
  if (closer) closer()
  else useWishStore.getState().select(null)
}

interface ExitTo {
  x: number
  y: number
}

/** Opened by clicking/tapping a wish decoration. Esc, backdrop or ✕ closes it. */
export function WishDetail() {
  const selected = useWishStore((s) => s.selected)
  const wish = useWishStore((s) => (s.selected ? s.wishes.get(s.selected) : undefined))
  const card = useRef<HTMLDivElement>(null)
  const [exitTo, setExitTo] = useState<ExitTo>({ x: 0, y: 30 })

  const close = () => {
    const id = useWishStore.getState().selected
    const rect = card.current?.getBoundingClientRect()
    const to = id ? ornamentScreenPosition(id) : null
    if (rect && to) setExitTo({ x: to.x - (rect.left + rect.width / 2), y: to.y - (rect.top + rect.height / 2) })
    // next tick: let the exit target commit before the card unmounts
    setTimeout(() => useWishStore.getState().select(null), 0)
  }

  useEffect(() => {
    if (!selected) return
    closer = close
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    return () => {
      closer = null
      window.removeEventListener('keydown', onKey)
    }
  }, [selected])

  return (
    <AnimatePresence custom={exitTo}>
      {selected && wish && (
        <motion.div
          key="detail-layer"
          // pass-through layer: other ornaments stay clickable; empty space closes via the canvas
          className="pointer-events-none fixed inset-0 z-30 flex items-end justify-center p-[4vmin] landscape:items-center landscape:justify-start landscape:pl-[5vw]"
          initial={{ backgroundColor: 'rgba(0,0,0,0)' }}
          animate={{ backgroundColor: 'rgba(0,0,0,0.22)' }}
          exit={{ backgroundColor: 'rgba(0,0,0,0)' }}
        >
          <motion.div
            key={wish.id}
            className="pointer-events-auto"
            custom={exitTo}
            initial={{ opacity: 0, y: 30, scale: 0.94, filter: 'blur(10px)' }}
            animate={{ opacity: 1, x: 0, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit="collapse"
            variants={{
              collapse: (c: ExitTo) => ({ opacity: 0, x: c.x, y: c.y, scale: 0.05, transition: { duration: 0.7, ease: [0.7, 0, 0.84, 0] } }),
            }}
            transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
          >
            <WishCard ref={card} wish={wish} variant="detail" onClose={close} />
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
