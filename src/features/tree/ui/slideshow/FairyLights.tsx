import { useMemo } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { Wish } from '@shared/types.ts'
import { useWishStore } from '@/store/wishStore.ts'
import { quad, quadTangent, type StringGeometry } from './geometry.ts'

/**
 * The slideshow's string of old-fashioned Christmas lights. The greeting card
 * hangs from it (see SlideGreeting) and the next guests' selfies are pegged
 * along it as little polaroids, which slide up the string as the show moves on.
 */
const BULB_COLORS = ['#ff3a4f', '#ffbf4d', '#fff0d6', '#ff3a4f', '#ffbf4d', '#6fd08a', '#ff3a4f', '#fff0d6', '#ffbf4d']

export function FairyLights({ geo }: { geo: StringGeometry }) {
  const { p0, c, p2 } = geo
  const bulbs = useMemo(() => {
    const length = Math.hypot(c.x - p0.x, c.y - p0.y) + Math.hypot(p2.x - c.x, p2.y - c.y)
    const n = Math.max(8, Math.round(length / (geo.tall ? 44 : 58)))
    return Array.from({ length: n }, (_, i) => {
      const t = (i + 0.5) / n
      const p = quad(p0, c, p2, t)
      const d = quadTangent(p0, c, p2, t)
      const angle = (Math.atan2(d.y, d.x) * 180) / Math.PI + (i % 2 ? 14 : -14)
      return { ...p, angle, color: BULB_COLORS[i % BULB_COLORS.length], delay: -((i * 0.73) % 3.1) }
    })
  }, [p0, c, p2, geo.tall])

  const wire = `M${p0.x},${p0.y} Q${c.x},${c.y} ${p2.x},${p2.y}`

  return (
    <div className="pointer-events-none fixed inset-0 z-[19]" aria-hidden>
      <svg className="absolute inset-0 h-full w-full overflow-visible">
        {/* the warm glow the lights throw on the wall */}
        <path d={wire} fill="none" stroke="#ffb35c" strokeOpacity="0.07" strokeWidth="46" strokeLinecap="round" style={{ filter: 'blur(18px)' }} />
        {/* two twisted wires */}
        <path d={wire} fill="none" stroke="#2c1f17" strokeWidth="2.4" strokeLinecap="round" />
        <path d={wire} fill="none" stroke="#7a5a3a" strokeOpacity="0.55" strokeWidth="0.9" strokeDasharray="7 5" strokeLinecap="round" />
      </svg>

      {bulbs.map((b, i) => (
        <div key={i} className="absolute top-0 left-0" style={{ transform: `translate(${b.x}px, ${b.y}px) rotate(${b.angle}deg)` }}>
          <div className="-translate-x-1/2">
            {/* socket */}
            <div className="mx-auto h-[5px] w-[6px] rounded-[1px] bg-[linear-gradient(90deg,#1d140e,#5a4330,#1d140e)]" />
            {/* glass bulb */}
            <div
              className="mx-auto h-[15px] w-[10px] animate-[bulb_3.1s_ease-in-out_infinite] rounded-[50%_50%_50%_50%/38%_38%_62%_62%]"
              style={{
                background: `radial-gradient(circle at 40% 35%, #fff 0 12%, ${b.color} 45%, color-mix(in oklab, ${b.color} 60%, black) 100%)`,
                boxShadow: `0 0 10px 2px ${b.color}, 0 0 26px 6px color-mix(in oklab, ${b.color} 45%, transparent)`,
                animationDelay: `${b.delay}s`,
              }}
            />
          </div>
        </div>
      ))}

      <UpNext geo={geo} />
    </div>
  )
}

function UpNext({ geo }: { geo: StringGeometry }) {
  const cursor = useWishStore((s) => s.slideCursor)
  const wishes = useWishStore((s) => s.wishes)

  const upcoming = useMemo(() => {
    const ordered = [...wishes.values()].sort((a, b) => a.seq - b.seq)
    if (ordered.length < 2 || !geo.minis.length) return []
    const at = ordered.findIndex((w) => w.seq > cursor)
    const from = at === -1 ? 0 : at
    const count = Math.min(geo.minis.length, cursor > 0 ? ordered.length - 1 : ordered.length)
    return Array.from({ length: count }, (_, k) => ordered[(from + k) % ordered.length])
  }, [wishes, cursor, geo.minis.length])

  if (!upcoming.length) return null
  const first = geo.minis[0]
  return (
    <>
      <AnimatePresence initial={false}>
        {upcoming.map((wish, i) => (
          <Polaroid key={wish.id} wish={wish} slot={i} geo={geo} />
        ))}
      </AnimatePresence>
      <p
        className="absolute top-0 left-0 text-[clamp(8px,0.55vw,10px)] font-semibold tracking-[0.3em] whitespace-nowrap text-candle/70 uppercase"
        style={{ transform: `translate(${first.x}px, ${first.y + geo.miniSize * 1.62}px) translateX(-50%)` }}
      >
        Up next
      </p>
    </>
  )
}

function Polaroid({ wish, slot, geo }: { wish: Wish; slot: number; geo: StringGeometry }) {
  const at = geo.minis[slot]
  const size = geo.miniSize
  const first = slot === 0
  const tilt = slot % 2 ? 5 : -4
  return (
    <motion.div
      className="absolute top-0 left-0"
      initial={{ opacity: 0, x: geo.w + 40, y: at.y }}
      animate={{ opacity: first ? 1 : 0.85, x: at.x, y: at.y }}
      // the next one leaves along the string toward the card
      exit={{ opacity: 0, x: geo.anchor.x, y: geo.anchor.y, scale: 0.5, transition: { duration: 0.9, ease: [0.7, 0, 0.84, 0] } }}
      transition={{ type: 'spring', stiffness: 55, damping: 14 }}
    >
      <div className="-translate-x-1/2">
        {/* wooden peg on the wire */}
        <div className="relative z-10 mx-auto -mt-[7px] h-[18px] w-[7px] rounded-[2px] bg-[linear-gradient(90deg,#8a5d36,#d3a473_45%,#8a5d36)] shadow-[0_1px_2px_rgb(0_0_0/0.6)]" />
        <div className="-mt-[5px] origin-top animate-[swing_5s_ease-in-out_infinite]" style={{ animationDelay: `${-slot * 1.3}s` }}>
          <div
            className="rounded-[2px] bg-[#f5eee2] p-[5px] pb-[17px] shadow-[0_10px_24px_-6px_rgb(0_0_0/0.8)]"
            style={{ width: size, rotate: `${tilt}deg` }}
          >
            <img src={wish.thumbUrl} alt="" className="aspect-square w-full object-cover" draggable={false} />
            <p className="mt-[3px] truncate text-center font-display text-[clamp(10px,0.75vw,14px)] leading-none text-[#4a2a22] italic">
              {wish.name ?? 'A guest'}
            </p>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
