import { useEffect, useMemo, useRef } from 'react'
import { motion } from 'motion/react'
import { useWishStore } from '@/store/wishStore.ts'
import { ornamentRegistry, ornamentScreenPosition } from '../wishes/registry.ts'

const LIFE_MS = 3600
const RAYS = 14

/**
 * "Make it sparkle" from a guest's phone: their decoration pulses, a burst of
 * golden sparks flies out of it and a little name tag says hi — wherever the
 * decoration is as the tree turns.
 */
export function SparkleBursts() {
  const sparkles = useWishStore((s) => s.sparkles)
  return (
    <div className="pointer-events-none fixed inset-0 z-[15]" aria-hidden>
      {sparkles.map((s) => (
        <Burst key={s.key} id={s.id} burstKey={s.key} />
      ))}
    </div>
  )
}

function Burst({ id, burstKey }: { id: string; burstKey: number }) {
  const root = useRef<HTMLDivElement>(null)
  const name = useWishStore((s) => s.wishes.get(id)?.name ?? null)
  const rays = useMemo(
    () =>
      Array.from({ length: RAYS }, (_, i) => {
        const a = (i / RAYS) * Math.PI * 2 + Math.random() * 0.4
        const d = 46 + Math.random() * 58
        return { x: Math.cos(a) * d, y: Math.sin(a) * d, s: 0.6 + Math.random() * 0.9, delay: Math.random() * 0.25, star: i % 3 === 0 }
      }),
    [],
  )

  useEffect(() => {
    const pulses = [0, 650, 1300].map((ms) => setTimeout(() => ornamentRegistry.get(id)?.pulse(), ms))
    const done = setTimeout(() => useWishStore.getState().clearSparkle(burstKey), LIFE_MS)
    let raf = 0
    const follow = () => {
      raf = requestAnimationFrame(follow)
      const p = ornamentScreenPosition(id)
      if (root.current && p) root.current.style.transform = `translate(${p.x}px, ${p.y}px)`
    }
    follow()
    return () => {
      pulses.forEach(clearTimeout)
      clearTimeout(done)
      cancelAnimationFrame(raf)
    }
  }, [id, burstKey])

  return (
    <div ref={root} className="absolute top-0 left-0 will-change-transform">
      {/* shock rings */}
      {[0, 0.35].map((delay) => (
        <motion.span
          key={delay}
          className="absolute -top-6 -left-6 size-12 rounded-full border border-gold/80"
          initial={{ scale: 0.3, opacity: 1 }}
          animate={{ scale: 3.4, opacity: 0 }}
          transition={{ duration: 1.4, delay, ease: 'easeOut' }}
        />
      ))}
      {/* sparks */}
      {rays.map((r, i) => (
        <motion.span
          key={i}
          className={`absolute -translate-x-1/2 -translate-y-1/2 ${r.star ? 'text-[14px] text-champagne' : 'size-1.5 rounded-full bg-[#ffe2a0] shadow-[0_0_10px_3px_rgb(255_226_160/0.7)]'}`}
          initial={{ x: 0, y: 0, opacity: 0, scale: 0.2 }}
          animate={{ x: r.x, y: r.y + 18, opacity: [0, 1, 1, 0], scale: r.s }}
          transition={{ duration: 1.6, delay: r.delay, ease: [0.16, 1, 0.3, 1] }}
        >
          {r.star ? '✦' : null}
        </motion.span>
      ))}
      {/* name tag */}
      <motion.div
        className="absolute bottom-7 left-0 -translate-x-1/2 whitespace-nowrap rounded-full border border-gold/40 bg-black/55 px-3.5 py-1.5 text-[clamp(11px,0.9vw,15px)] text-champagne backdrop-blur"
        initial={{ opacity: 0, y: 10, scale: 0.9 }}
        animate={{ opacity: [0, 1, 1, 0], y: [10, 0, -6, -14], scale: 1 }}
        transition={{ duration: LIFE_MS / 1000, times: [0, 0.12, 0.8, 1], ease: 'easeOut' }}
      >
        ✨ <span className="font-display italic">{name ?? 'A guest'}</span> says hi!
      </motion.div>
    </div>
  )
}
