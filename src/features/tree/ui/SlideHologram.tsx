import { useEffect, useRef, useState } from 'react'
import { motion, type Variants } from 'motion/react'
import { DECORATION_LABELS, SPOTLIGHT_MS } from '@shared/constants.ts'
import type { Wish } from '@shared/types.ts'
import { useWishStore } from '@/store/wishStore.ts'
import { ornamentRegistry, ornamentScreenPosition } from '../wishes/registry.ts'

/**
 * Slideshow moment, staged as a hologram transmission:
 *   wait   – the camera turns the decoration toward the audience
 *   reach  – a beam of light rises out of the decoration to the top-right corner
 *   open   – the card materialises outward from where the beam lands
 *   hold   – 5 seconds on screen, with a draining progress line
 *   close  – the card folds back into the beam's tip
 *   return – the light runs back down the beam into the decoration, which pulses
 * The tree itself never moves or shrinks.
 */
type Phase = 'wait' | 'reach' | 'open' | 'hold' | 'close' | 'return'
const ORDER: Phase[] = ['wait', 'reach', 'open', 'hold', 'close', 'return']
const DURATION: Record<Phase, number> = { wait: 1300, reach: 700, open: 950, hold: SPOTLIGHT_MS, close: 650, return: 800 }
const CUT = 22 // chamfer size (px)

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

/** phone-width screens stack the card across the top instead of the corner */
function useNarrow() {
  const query = '(max-width: 639px)'
  const [portrait, setPortrait] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const on = () => setPortrait(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return portrait
}

const content: Variants = {
  out: { transition: { staggerChildren: 0.02, staggerDirection: -1 } },
  in: { transition: { delayChildren: 0.35, staggerChildren: 0.08 } },
}
const rise: Variants = {
  out: { opacity: 0, y: 10, filter: 'blur(6px)', transition: { duration: 0.25 } },
  in: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } },
}
const words: Variants = {
  out: { transition: { staggerChildren: 0.01, staggerDirection: -1 } },
  in: { transition: { staggerChildren: 0.035 } },
}
const word: Variants = {
  out: { opacity: 0, filter: 'blur(8px)', y: 6, transition: { duration: 0.2 } },
  in: { opacity: 1, filter: 'blur(0px)', y: 0, transition: { duration: 0.55, ease: [0.16, 1, 0.3, 1] } },
}

export function SlideHologram({ wish }: { wish: Wish }) {
  const [phase, setPhase] = useState<Phase>('wait')
  const clock = useRef({ phase: 'wait' as Phase, at: performance.now() })
  const card = useRef<HTMLDivElement>(null)
  const glow = useRef<SVGPathElement>(null)
  const core = useRef<SVGPathElement>(null)
  const flow = useRef<SVGPathElement>(null)
  const orb = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const narrow = useNarrow()
  const total = useWishStore((s) => s.wishes.size)
  const index = useWishStore((s) => {
    let n = 0
    for (const w of s.wishes.values()) if (w.seq <= wish.seq) n++
    return n
  })

  // ── timeline ──
  useEffect(() => {
    let i = 0
    let timer: ReturnType<typeof setTimeout>
    const step = () => {
      const p = ORDER[i]
      clock.current = { phase: p, at: performance.now() }
      setPhase(p)
      if (p === 'reach') ornamentRegistry.get(wish.id)?.pulse()
      timer = setTimeout(() => {
        if (++i < ORDER.length) return step()
        ornamentRegistry.get(wish.id)?.pulse()
        timer = setTimeout(() => useWishStore.getState().nextSpotlight(), 450)
      }, DURATION[p])
    }
    step()
    return () => clearTimeout(timer)
  }, [wish.id])

  // ── card size, for the traced outline ──
  useEffect(() => {
    const el = card.current
    if (!el) return
    const ro = new ResizeObserver(() => setBox({ w: el.offsetWidth, h: el.offsetHeight }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // ── beam + orb, following the decoration every frame ──
  useEffect(() => {
    let raf = 0
    const hide = () => {
      for (const p of [glow.current, core.current, flow.current]) p?.setAttribute('d', '')
      if (orb.current) orb.current.style.opacity = '0'
    }
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const { phase: p, at } = clock.current
      const k = Math.min(1, (performance.now() - at) / DURATION[p])
      const t = p === 'wait' ? 0 : p === 'reach' ? ease(k) : p === 'return' ? 1 - ease(k) : 1
      const from = ornamentScreenPosition(wish.id)
      const rect = card.current?.getBoundingClientRect()
      if (!from || !rect || t < 0.002) return hide()

      const to = narrow ? { x: rect.left + rect.width / 2, y: rect.bottom } : { x: rect.left + 1, y: rect.bottom - 1 }
      const c = { x: from.x, y: to.y } // rises straight out of the tree, then bends to the card
      // de Casteljau: the part of the curve from the decoration up to t
      const q1 = { x: from.x + (c.x - from.x) * t, y: from.y + (c.y - from.y) * t }
      const q2 = { x: c.x + (to.x - c.x) * t, y: c.y + (to.y - c.y) * t }
      const end = { x: q1.x + (q2.x - q1.x) * t, y: q1.y + (q2.y - q1.y) * t }
      const d = `M${from.x.toFixed(1)},${from.y.toFixed(1)} Q${q1.x.toFixed(1)},${q1.y.toFixed(1)} ${end.x.toFixed(1)},${end.y.toFixed(1)}`
      for (const path of [glow.current, core.current, flow.current]) path?.setAttribute('d', d)

      if (orb.current) {
        const docked = p === 'open' || p === 'hold' || p === 'close'
        orb.current.style.opacity = '1'
        orb.current.style.transform = `translate(${end.x}px, ${end.y}px) translate(-50%, -50%) scale(${docked ? 0.55 : 1})`
      }
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [wish.id, narrow])

  const shown = phase === 'open' || phase === 'hold'
  const origin = narrow ? '50% 100%' : '0% 100%'
  const { w, h } = box
  const outline = `M${CUT},0.5 H${w - 0.5} V${h - CUT} L${w - CUT},${h - 0.5} H0.5 V${CUT} Z`
  const label = DECORATION_LABELS[wish.decoration]

  return (
    <div className="pointer-events-none fixed inset-0 z-20" role="status" aria-live="polite" aria-label={`Christmas wish${wish.name ? ` from ${wish.name}` : ''}: ${wish.message}`}>
      {/* the beam */}
      <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="beam-core" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#a7f3d0" />
            <stop offset="0.55" stopColor="#ffe9b8" />
            <stop offset="1" stopColor="#e9c27a" />
          </linearGradient>
          <filter id="beam-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
        </defs>
        <path ref={glow} fill="none" stroke="#e9c27a" strokeOpacity="0.45" strokeWidth="10" strokeLinecap="round" filter="url(#beam-blur)" />
        <path ref={core} fill="none" stroke="url(#beam-core)" strokeWidth="1.6" strokeLinecap="round" />
        <path
          ref={flow}
          fill="none"
          stroke="#fff8e6"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeDasharray="2 22"
          className="animate-[beam-flow_0.9s_linear_infinite]"
        />
      </svg>

      {/* the travelling light */}
      <div ref={orb} className="absolute top-0 left-0 opacity-0 transition-[scale] will-change-transform" aria-hidden>
        <div className="relative size-4">
          <div className="absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgb(255_226_160/0.55),transparent_65%)]" />
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,#fffaf0_20%,#e9c27a_60%,transparent_72%)] shadow-[0_0_18px_6px_rgb(233_194_122/0.6)]" />
          <div className="absolute -inset-2 animate-[spin-slow_3s_linear_infinite] rounded-full border border-dashed border-champagne/60" />
        </div>
      </div>

      {/* the card */}
      <div className="absolute top-[4vmin] right-[4vmin] w-[clamp(19rem,31vw,38rem)] max-sm:top-[calc(3vmin+2.75rem)] max-sm:left-[4vmin] max-sm:w-auto">
        <motion.div
          className="relative"
          initial={{ clipPath: `circle(0% at ${origin})`, opacity: 0, filter: 'brightness(2.4) saturate(0.4)' }}
          animate={
            shown
              ? { clipPath: `circle(150% at ${origin})`, opacity: 1, filter: 'brightness(1) saturate(1)' }
              : { clipPath: `circle(0% at ${origin})`, opacity: phase === 'close' ? 1 : 0, filter: 'brightness(2.4) saturate(0.4)' }
          }
          transition={
            shown
              ? { duration: DURATION.open / 1000, ease: [0.16, 1, 0.3, 1] }
              : { duration: DURATION.close / 1000, ease: [0.7, 0, 0.84, 0] }
          }
        >
          <div
            ref={card}
            className="relative overflow-hidden"
            style={{
              clipPath: `polygon(${CUT}px 0, 100% 0, 100% calc(100% - ${CUT}px), calc(100% - ${CUT}px) 100%, 0 100%, 0 ${CUT}px)`,
              background:
                'linear-gradient(155deg, rgb(255 236 190 / 0.10), rgb(255 255 255 / 0.02) 38%, rgb(52 211 153 / 0.07)), rgb(6 12 9 / 0.72)',
              backdropFilter: 'blur(20px) saturate(150%)',
              WebkitBackdropFilter: 'blur(20px) saturate(150%)',
            }}
          >
            {/* scanlines + travelling scan band + shimmer */}
            <div className="pointer-events-none absolute inset-0 opacity-60 [background:repeating-linear-gradient(0deg,rgb(255_255_255/0.035)_0_1px,transparent_1px_4px)]" />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-1/4 animate-[holo-sweep_3.6s_ease-in-out_infinite] bg-[linear-gradient(180deg,transparent,rgb(167_243_208/0.10),transparent)]" />
            <div className="pointer-events-none absolute inset-0 animate-[shine_6s_ease-in-out_infinite] [background:linear-gradient(115deg,transparent_35%,rgb(233_194_122/0.14)_48%,transparent_60%)] [background-size:250%_100%]" />
            <div className="pointer-events-none absolute -right-20 -bottom-24 size-64 rounded-full bg-emerald-glow/10 blur-3xl" />

            <motion.div
              variants={content}
              initial="out"
              animate={shown || phase === 'close' ? 'in' : 'out'}
              className="relative flex flex-col gap-[clamp(0.8rem,1.4vw,1.4rem)] p-[clamp(1.1rem,1.8vw,1.9rem)] pl-[clamp(1.3rem,2vw,2.1rem)]"
            >
              {/* header */}
              <motion.div variants={rise} className="flex items-center justify-between gap-3 text-[clamp(9px,0.7vw,12px)] font-semibold uppercase tracking-[0.32em]">
                <span className="flex items-center gap-2 text-mint/80">
                  <span className="size-1.5 animate-pulse rounded-full bg-emerald-glow shadow-[0_0_8px_#34d399]" />
                  Wish transmission
                </span>
                <span className="tabular-nums text-gold/80">
                  № {String(index).padStart(2, '0')}
                  <span className="text-mist/50"> / {String(total).padStart(2, '0')}</span>
                </span>
              </motion.div>

              {/* guest */}
              <motion.div variants={rise} className="flex items-center gap-[clamp(0.9rem,1.3vw,1.4rem)]">
                <div className="relative size-[clamp(4.8rem,7vw,8rem)] shrink-0">
                  <svg viewBox="0 0 100 100" className="absolute -inset-[14%] size-[128%] animate-[spin-slow_14s_linear_infinite]" aria-hidden>
                    <circle cx="50" cy="50" r="48" fill="none" stroke="#e9c27a" strokeOpacity="0.7" strokeWidth="0.8" strokeDasharray="1.5 4" />
                    <circle cx="50" cy="2" r="1.8" fill="#ffe2a0" />
                  </svg>
                  <svg viewBox="0 0 100 100" className="absolute -inset-[6%] size-[112%] animate-[spin-slow_9s_linear_infinite_reverse]" aria-hidden>
                    <circle cx="50" cy="50" r="48" fill="none" stroke="#a7f3d0" strokeOpacity="0.45" strokeWidth="0.7" strokeDasharray="40 30 8 30" />
                  </svg>
                  <div className="absolute inset-0 overflow-hidden rounded-full ring-2 ring-gold/70 shadow-[0_0_30px_rgb(233_194_122/0.35)]">
                    <img src={wish.photoUrl} alt="" className="size-full object-cover" draggable={false} />
                    <div className="absolute inset-x-0 top-0 h-1/3 animate-[holo-sweep_2.8s_ease-in-out_infinite] bg-[linear-gradient(180deg,transparent,rgb(167_243_208/0.28),transparent)] mix-blend-screen" />
                  </div>
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-[clamp(1.4rem,2vw,2.4rem)] leading-none text-champagne italic">
                    {wish.name ?? 'A guest'}
                  </p>
                  <p className="mt-2 text-[clamp(10px,0.8vw,13px)] tracking-[0.18em] text-mist/80 uppercase">
                    ✦ {label} · {time(wish.createdAt)}
                  </p>
                </div>
              </motion.div>

              <motion.div variants={rise} className="h-px w-full bg-[linear-gradient(90deg,rgb(233_194_122/0.6),rgb(233_194_122/0.1)_70%,transparent)]" />

              {/* the wish, word by word */}
              <motion.blockquote
                variants={words}
                className="font-display text-[clamp(1.3rem,2.15vw,2.7rem)] leading-[1.15] text-snow [overflow-wrap:anywhere]"
              >
                <motion.span variants={word} className="gold-text mr-1 inline-block italic">
                  “
                </motion.span>
                {wish.message.split(/(\s+)/).map((part, i) =>
                  /^\s+$/.test(part) ? (
                    part
                  ) : (
                    <motion.span key={i} variants={word} className="inline-block">
                      {part}
                    </motion.span>
                  ),
                )}
                <motion.span variants={word} className="gold-text ml-1 inline-block italic">
                  ”
                </motion.span>
              </motion.blockquote>

              {/* 5-second line */}
              <motion.div variants={rise} className="relative h-[2px] w-full overflow-hidden rounded-full bg-white/8">
                <motion.div
                  className="absolute inset-0 origin-left rounded-full bg-[linear-gradient(90deg,#a7f3d0,#e9c27a)] shadow-[0_0_10px_#e9c27a]"
                  initial={{ scaleX: 1 }}
                  animate={{ scaleX: phase === 'hold' ? 0 : phase === 'close' || phase === 'return' ? 0 : 1 }}
                  transition={phase === 'hold' ? { duration: DURATION.hold / 1000, ease: 'linear' } : { duration: 0.2 }}
                />
              </motion.div>
            </motion.div>

            {/* corner brackets */}
            <span className="pointer-events-none absolute top-3 right-3 size-4 border-t border-r border-gold/60" />
            <span className="pointer-events-none absolute bottom-3 left-3 size-4 border-b border-l border-gold/60" />
          </div>

          {/* outline that traces itself as the card opens */}
          {w > 0 && (
            <svg className="pointer-events-none absolute inset-0 overflow-visible" width={w} height={h} aria-hidden>
              <motion.path
                d={outline}
                fill="none"
                stroke="#e9c27a"
                strokeOpacity="0.75"
                strokeWidth="1"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: shown ? 1 : 0 }}
                transition={{ duration: shown ? 1.3 : 0.5, ease: [0.65, 0, 0.35, 1] }}
              />
            </svg>
          )}
        </motion.div>
      </div>
    </div>
  )
}
