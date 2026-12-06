import { useEffect, useRef, useState } from 'react'
import { motion, type Variants } from 'motion/react'
import { DECORATION_LABELS, SPOTLIGHT_MS } from '@shared/constants.ts'
import type { Wish } from '@shared/types.ts'
import { useWishStore } from '@/store/wishStore.ts'
import { useNarrow } from '@/hooks/useMediaQuery.ts'
import { ornamentFacing, ornamentRegistry, ornamentScreenPosition } from '../wishes/registry.ts'

/**
 * Slideshow moment, staged as a hologram transmission:
 *   wait   – the camera turns the decoration toward the audience
 *   reach  – a twisting double helix of light (like the tree's own spiral) rises
 *            out of the decoration, which gets a lock-on ring, to the top-right corner
 *   open   – the card materialises outward from where the beam lands
 *   hold   – 5 seconds on screen, with a draining progress line
 *   close  – the card folds back into the beam's tip
 *   return – the light runs back down the beam into the decoration, which pulses
 * The tree keeps turning the whole time; the beam follows its decoration, and
 * dims when the decoration swings behind the tree.
 */
type Phase = 'wait' | 'reach' | 'open' | 'hold' | 'close' | 'return'
const ORDER: Phase[] = ['wait', 'reach', 'open', 'hold', 'close', 'return']
const DURATION: Record<Phase, number> = { wait: 1300, reach: 700, open: 950, hold: SPOTLIGHT_MS, close: 650, return: 800 }
const CUT = 18 // chamfer size (px)
const SAMPLES = 64
const SPARKS = 10
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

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
  const beam = useRef<SVGGElement>(null)
  const glow = useRef<SVGPathElement>(null)
  const spine = useRef<SVGPathElement>(null)
  const strandA = useRef<SVGPathElement>(null)
  const strandB = useRef<SVGPathElement>(null)
  const sparks = useRef<(SVGCircleElement | null)[]>([])
  const reticle = useRef<HTMLDivElement>(null)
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

  // ── helix beam, sparks, lock-on ring and orb, following the decoration every frame ──
  useEffect(() => {
    let raf = 0
    const paths = () => [glow.current, spine.current, strandA.current, strandB.current]
    const hide = () => {
      for (const p of paths()) p?.setAttribute('d', '')
      for (const c of sparks.current) c?.setAttribute('r', '0')
      if (orb.current) orb.current.style.opacity = '0'
      if (reticle.current) reticle.current.style.opacity = '0'
    }
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const { phase: p, at } = clock.current
      const k = Math.min(1, (now - at) / DURATION[p])
      const t = p === 'wait' ? 0 : p === 'reach' ? ease(k) : p === 'return' ? 1 - ease(k) : 1
      const from = ornamentScreenPosition(wish.id)
      const rect = card.current?.getBoundingClientRect()
      if (!from || !rect || t < 0.002) return hide()

      const to = narrow ? { x: rect.left + rect.width / 2, y: rect.bottom } : { x: rect.left + 1, y: rect.bottom - 1 }
      const c = { x: from.x, y: to.y } // rises straight out of the tree, then bends to the card
      const length = Math.hypot(c.x - from.x, c.y - from.y) + Math.hypot(to.x - c.x, to.y - c.y)
      const twists = Math.max(2.5, length / 105)
      const amp = Math.min(12, 4 + length * 0.012)
      const time = now / 1000

      // point, normal and helix offset at curve position s (0 = decoration, 1 = card)
      const at_ = (s: number, sign: number, phaseShift = 0) => {
        const u = 1 - s
        const x = u * u * from.x + 2 * u * s * c.x + s * s * to.x
        const y = u * u * from.y + 2 * u * s * c.y + s * s * to.y
        const tx = 2 * u * (c.x - from.x) + 2 * s * (to.x - c.x)
        const ty = 2 * u * (c.y - from.y) + 2 * s * (to.y - c.y)
        const len = Math.hypot(tx, ty) || 1
        const envelope = Math.pow(Math.sin(Math.PI * s), 0.6) // strands meet at both ends
        const w = sign * Math.sin(s * twists * Math.PI * 2 - time * 3.4 + phaseShift) * amp * envelope
        return { x: x + (-ty / len) * w, y: y + (tx / len) * w }
      }

      let a = ''
      let b = ''
      let m = ''
      for (let i = 0; i <= SAMPLES; i++) {
        const s = (t * i) / SAMPLES
        const pa = at_(s, 1)
        const pb = at_(s, -1)
        const pm = at_(s, 0)
        const cmd = i ? 'L' : 'M'
        a += `${cmd}${pa.x.toFixed(1)},${pa.y.toFixed(1)}`
        b += `${cmd}${pb.x.toFixed(1)},${pb.y.toFixed(1)}`
        m += `${cmd}${pm.x.toFixed(1)},${pm.y.toFixed(1)}`
      }
      strandA.current?.setAttribute('d', a)
      strandB.current?.setAttribute('d', b)
      spine.current?.setAttribute('d', m)
      glow.current?.setAttribute('d', m)

      // sparks riding the strands up toward the card
      sparks.current.forEach((el, j) => {
        if (!el) return
        const f = (time * 0.42 + j / SPARKS) % 1
        const pt = at_(f * t, j % 2 ? 1 : -1)
        const life = Math.sin(Math.PI * f)
        el.setAttribute('cx', pt.x.toFixed(1))
        el.setAttribute('cy', pt.y.toFixed(1))
        el.setAttribute('r', (0.8 + 2 * life).toFixed(2))
        el.setAttribute('opacity', life.toFixed(2))
      })

      // the decoration may swing behind the tree as it turns: let the beam fade with it
      const facing = clamp01((ornamentFacing(wish.id) + 0.35) / 0.7)
      const vis = 0.3 + 0.7 * facing
      if (beam.current) beam.current.style.opacity = vis.toFixed(2)
      if (reticle.current) {
        const lock = clamp01(t * 2.5)
        reticle.current.style.opacity = (lock * vis).toFixed(2)
        reticle.current.style.transform = `translate(${from.x}px, ${from.y}px) translate(-50%, -50%) scale(${(1.6 - 0.6 * lock).toFixed(3)})`
      }
      if (orb.current) {
        const docked = p === 'open' || p === 'hold' || p === 'close'
        const end = at_(t, 0)
        orb.current.style.opacity = '1'
        orb.current.style.transform = `translate(${end.x}px, ${end.y}px) translate(-50%, -50%) scale(${docked ? 0.55 : 1})`
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [wish.id, narrow])

  const shown = phase === 'open' || phase === 'hold'
  const origin = narrow ? '50% 100%' : '0% 100%'
  const { w, h } = box
  const outline = `M${CUT},0.5 H${w - 0.5} V${h - CUT} L${w - CUT},${h - 0.5} H0.5 V${CUT} Z`
  const label = DECORATION_LABELS[wish.decoration]

  return (
    <div className="pointer-events-none fixed inset-0 z-20" role="status" aria-live="polite" aria-label={`Christmas wish${wish.name ? ` from ${wish.name}` : ''}: ${wish.message}`}>
      {/* the helix beam */}
      <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="strand-gold" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#fff3d6" stopOpacity="0.5" />
            <stop offset="0.5" stopColor="#f3cf86" />
            <stop offset="1" stopColor="#e9c27a" />
          </linearGradient>
          <linearGradient id="strand-mint" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0" stopColor="#34d399" stopOpacity="0.4" />
            <stop offset="0.5" stopColor="#a7f3d0" />
            <stop offset="1" stopColor="#d1fae5" />
          </linearGradient>
          <filter id="beam-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="7" />
          </filter>
          <filter id="spark-glow" x="-200%" y="-200%" width="500%" height="500%">
            <feGaussianBlur stdDeviation="2.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g ref={beam}>
          <path ref={glow} fill="none" stroke="#e9c27a" strokeOpacity="0.22" strokeWidth="16" strokeLinecap="round" filter="url(#beam-blur)" />
          <path ref={spine} fill="none" stroke="#fff8e6" strokeOpacity="0.35" strokeWidth="1" strokeDasharray="1 7" strokeLinecap="round" />
          <path ref={strandB} fill="none" stroke="url(#strand-mint)" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
          <path ref={strandA} fill="none" stroke="url(#strand-gold)" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
          <g filter="url(#spark-glow)">
            {Array.from({ length: SPARKS }, (_, j) => (
              <circle
                key={j}
                ref={(el) => {
                  sparks.current[j] = el
                }}
                r="0"
                fill={j % 3 === 1 ? '#a7f3d0' : '#fff6dc'}
              />
            ))}
          </g>
        </g>
      </svg>

      {/* lock-on ring around the decoration */}
      <div ref={reticle} className="absolute top-0 left-0 opacity-0 will-change-transform" aria-hidden>
        <div className="relative size-12">
          <svg viewBox="0 0 48 48" className="absolute inset-0 animate-[spin-slow_6s_linear_infinite]">
            <circle cx="24" cy="24" r="19" fill="none" stroke="#e9c27a" strokeOpacity="0.85" strokeWidth="1" strokeDasharray="6 5" />
          </svg>
          <svg viewBox="0 0 48 48" className="absolute inset-0 animate-[spin-slow_9s_linear_infinite_reverse]">
            {[0, 90, 180, 270].map((r) => (
              <path key={r} d="M24 1 V6" stroke="#a7f3d0" strokeWidth="1.4" strokeLinecap="round" transform={`rotate(${r} 24 24)`} />
            ))}
          </svg>
          <div className="absolute inset-[14px] animate-ping rounded-full border border-champagne/50" />
        </div>
      </div>

      {/* the travelling light */}
      <div ref={orb} className="absolute top-0 left-0 opacity-0 transition-[scale] will-change-transform" aria-hidden>
        <div className="relative size-4">
          <div className="absolute -inset-4 rounded-full bg-[radial-gradient(circle,rgb(255_226_160/0.55),transparent_65%)]" />
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,#fffaf0_20%,#e9c27a_60%,transparent_72%)] shadow-[0_0_18px_6px_rgb(233_194_122/0.6)]" />
          <div className="absolute -inset-2 animate-[spin-slow_3s_linear_infinite] rounded-full border border-dashed border-champagne/60" />
        </div>
      </div>

      {/* the card */}
      <div className="absolute top-[4vmin] right-[4vmin] w-[clamp(16rem,24vw,30rem)] max-sm:top-[calc(3vmin+2.75rem)] max-sm:left-[4vmin] max-sm:w-auto">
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
              className="relative flex flex-col gap-[clamp(0.6rem,1vw,1.05rem)] p-[clamp(0.9rem,1.35vw,1.45rem)] pl-[clamp(1.05rem,1.55vw,1.65rem)]"
            >
              {/* header */}
              <motion.div variants={rise} className="flex items-center justify-between gap-3 text-[clamp(8px,0.6vw,11px)] font-semibold uppercase tracking-[0.3em]">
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
              <motion.div variants={rise} className="flex items-center gap-[clamp(0.75rem,1vw,1.1rem)]">
                <div className="relative size-[clamp(3.6rem,5vw,5.8rem)] shrink-0">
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
                  <p className="truncate font-display text-[clamp(1.15rem,1.55vw,1.9rem)] leading-none text-champagne italic">
                    {wish.name ?? 'A guest'}
                  </p>
                  <p className="mt-1.5 text-[clamp(8.5px,0.65vw,11.5px)] tracking-[0.16em] text-mist/80 uppercase">
                    ✦ {label} · {time(wish.createdAt)}
                  </p>
                </div>
              </motion.div>

              <motion.div variants={rise} className="h-px w-full bg-[linear-gradient(90deg,rgb(233_194_122/0.6),rgb(233_194_122/0.1)_70%,transparent)]" />

              {/* the wish, word by word */}
              <motion.blockquote
                variants={words}
                className="font-display text-[clamp(1.08rem,1.6vw,2.05rem)] leading-[1.18] text-snow [overflow-wrap:anywhere]"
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
