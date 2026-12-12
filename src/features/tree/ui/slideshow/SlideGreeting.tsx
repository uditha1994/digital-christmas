import { useEffect, useRef, useState } from 'react'
import { motion, type Variants } from 'motion/react'
import { DECORATION_LABELS, SPOTLIGHT_MS } from '@shared/constants.ts'
import type { Wish } from '@shared/types.ts'
import { useWishStore } from '@/store/wishStore.ts'
import { ornamentFacing, ornamentRegistry, ornamentScreenPosition } from '../../wishes/registry.ts'
import { HollyWreath } from '../HollyWreath.tsx'
import { useStringGeometry, type Pt } from './geometry.ts'

/**
 * One slideshow moment, staged as a Christmas card hung on the lights:
 *   wait   – the camera turns the decoration toward the audience; a gold halo finds it
 *   reach  – a comet of light leaps from the decoration up to the fairy lights,
 *            shedding stardust and leaving a thread of flowing gold dots behind
 *   open   – a crimson velvet card drops onto its ribbon and its cover swings open
 *   hold   – 5 seconds to read; a candy-cane bar runs down
 *   close  – the cover shuts and the card is drawn back up to the string
 *   return – the comet carries the wish back down the thread into its decoration
 * The tree keeps turning; the thread follows its decoration and fades when it
 * swings behind the tree.
 */
type Phase = 'wait' | 'reach' | 'open' | 'hold' | 'close' | 'return'
const ORDER: Phase[] = ['wait', 'reach', 'open', 'hold', 'close', 'return']
const DURATION: Record<Phase, number> = { wait: 1300, reach: 850, open: 1250, hold: SPOTLIGHT_MS, close: 800, return: 850 }
const SAMPLES = 48
const TRAIL = 12
const DUST = 34
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const DUST_COLORS = ['#fff4d6', '#ffd27a', '#ffd27a', '#ff6b7c']

const inside: Variants = {
  out: { transition: { staggerChildren: 0.02, staggerDirection: -1 } },
  in: { transition: { delayChildren: 0.75, staggerChildren: 0.09 } },
}
const rise: Variants = {
  out: { opacity: 0, y: 8, transition: { duration: 0.2 } },
  in: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } },
}
const words: Variants = {
  out: { transition: { staggerChildren: 0.008, staggerDirection: -1 } },
  in: { transition: { staggerChildren: 0.04 } },
}
const word: Variants = {
  out: { opacity: 0, y: 5, filter: 'blur(5px)', transition: { duration: 0.18 } },
  in: { opacity: 1, y: 0, filter: 'blur(0px)', transition: { duration: 0.5, ease: [0.16, 1, 0.3, 1] } },
}

interface Mote {
  x: number
  y: number
  vx: number
  vy: number
  born: number
  life: number
}

export function SlideGreeting({ wish }: { wish: Wish }) {
  const [phase, setPhase] = useState<Phase>('wait')
  const clock = useRef({ phase: 'wait' as Phase, at: performance.now() })
  const geo = useStringGeometry()
  const bow = useRef<Pt>({ x: 0, y: 0 })
  bow.current = { x: geo.anchor.x, y: geo.anchor.y + geo.ribbon }

  const layer = useRef<SVGGElement>(null)
  const glow = useRef<SVGPathElement>(null)
  const thread = useRef<SVGPathElement>(null)
  const trail = useRef<(SVGPathElement | null)[]>([])
  const dust = useRef<(SVGCircleElement | null)[]>([])
  const halo = useRef<HTMLDivElement>(null)
  const comet = useRef<HTMLDivElement>(null)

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

  // ── comet, stardust, thread and halo, following the decoration every frame ──
  useEffect(() => {
    let raf = 0
    let last = performance.now()
    const motes: (Mote | null)[] = Array.from({ length: DUST }, () => null)
    let next = 0

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const { phase: p, at } = clock.current
      const k = Math.min(1, (now - at) / DURATION[p])
      const flying = p === 'reach' || p === 'return'
      const t = p === 'wait' ? 0 : p === 'reach' ? ease(k) : p === 'return' ? 1 - ease(k) : 1
      const from = ornamentScreenPosition(wish.id)
      const to = bow.current

      // stardust keeps falling even after the comet has gone
      motes.forEach((m, j) => {
        const el = dust.current[j]
        if (!el) return
        if (!m || now - m.born > m.life) {
          el.setAttribute('r', '0')
          motes[j] = null
          return
        }
        m.vy += 60 * dt
        m.vx *= 0.985
        m.x += m.vx * dt
        m.y += m.vy * dt
        const life = 1 - (now - m.born) / m.life
        el.setAttribute('cx', m.x.toFixed(1))
        el.setAttribute('cy', m.y.toFixed(1))
        el.setAttribute('r', (0.6 + 1.8 * life).toFixed(2))
        el.setAttribute('opacity', (life * (0.6 + 0.4 * Math.sin(now / 60 + j))).toFixed(2))
      })

      if (!from || t < 0.002) {
        thread.current?.setAttribute('d', '')
        glow.current?.setAttribute('d', '')
        for (const s of trail.current) s?.setAttribute('d', '')
        if (comet.current) comet.current.style.opacity = '0'
        if (halo.current) {
          halo.current.style.opacity = from && p === 'wait' ? clamp01(k * 2 - 0.4).toFixed(2) : '0'
          if (from) halo.current.style.transform = `translate(${from.x}px, ${from.y}px) translate(-50%, -50%)`
        }
        return
      }

      // a tossed arc: up and over, landing on the bow from above
      const c = { x: (from.x + to.x) / 2, y: Math.max(geo.h * 0.02, Math.min(from.y, to.y) - geo.h * 0.12) }
      const point = (s: number) => {
        const u = 1 - s
        return { x: u * u * from.x + 2 * u * s * c.x + s * s * to.x, y: u * u * from.y + 2 * u * s * c.y + s * s * to.y }
      }

      let d = ''
      for (let i = 0; i <= SAMPLES; i++) {
        const q = point((t * i) / SAMPLES)
        d += `${i ? 'L' : 'M'}${q.x.toFixed(1)},${q.y.toFixed(1)}`
      }
      thread.current?.setAttribute('d', d)
      glow.current?.setAttribute('d', d)

      // the comet's tapering tail
      const tail = flying ? 0.28 : 0
      trail.current.forEach((seg, j) => {
        if (!seg) return
        if (!flying) return seg.setAttribute('d', '')
        const dir = p === 'reach' ? 1 : -1
        const s1 = t - dir * tail * (j / TRAIL)
        const s0 = t - dir * tail * ((j + 1) / TRAIL)
        if (s0 < 0 || s0 > 1 || s1 < 0 || s1 > 1) return seg.setAttribute('d', '')
        const a = point(s0)
        const b = point(s1)
        seg.setAttribute('d', `M${a.x.toFixed(1)},${a.y.toFixed(1)}L${b.x.toFixed(1)},${b.y.toFixed(1)}`)
      })

      const head = point(t)
      if (flying) {
        // shed a few motes of stardust from the head
        for (let n = 0; n < 2; n++) {
          motes[next] = {
            x: head.x + (Math.random() - 0.5) * 6,
            y: head.y + (Math.random() - 0.5) * 6,
            vx: (Math.random() - 0.5) * 70,
            vy: -10 + Math.random() * 30,
            born: now,
            life: 700 + Math.random() * 700,
          }
          next = (next + 1) % DUST
        }
      }

      const facing = clamp01((ornamentFacing(wish.id) + 0.35) / 0.7)
      const vis = 0.3 + 0.7 * facing
      if (layer.current) layer.current.style.opacity = vis.toFixed(2)
      if (halo.current) {
        halo.current.style.opacity = vis.toFixed(2)
        halo.current.style.transform = `translate(${from.x}px, ${from.y}px) translate(-50%, -50%)`
      }
      if (comet.current) {
        comet.current.style.opacity = flying ? '1' : '0'
        comet.current.style.transform = `translate(${head.x}px, ${head.y}px) translate(-50%, -50%)`
      }
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [wish.id, geo.h])

  const hung = phase === 'open' || phase === 'hold'
  const label = DECORATION_LABELS[wish.decoration]
  const name = wish.name ?? 'A guest'

  return (
    <div className="pointer-events-none fixed inset-0 z-20" role="status" aria-live="polite" aria-label={`Christmas wish from ${name}: ${wish.message}`}>
      <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
        <defs>
          <filter id="greeting-blur" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <filter id="greeting-spark" x="-300%" y="-300%" width="700%" height="700%">
            <feGaussianBlur stdDeviation="1.6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <g ref={layer}>
          <path ref={glow} fill="none" stroke="#ffc45e" strokeOpacity="0.13" strokeWidth="10" strokeLinecap="round" filter="url(#greeting-blur)" />
          {/* gold dots flowing from the decoration up to the card */}
          <path
            ref={thread}
            fill="none"
            stroke="#ffe0a0"
            strokeOpacity="0.85"
            strokeWidth="2.2"
            strokeDasharray="0.1 11"
            strokeLinecap="round"
            className="animate-[dots-flow_0.9s_linear_infinite]"
          />
          {Array.from({ length: TRAIL }, (_, j) => (
            <path
              key={j}
              ref={(el) => {
                trail.current[j] = el
              }}
              fill="none"
              stroke={j < 3 ? '#fffaf0' : '#ffcf73'}
              strokeOpacity={(1 - j / TRAIL) * 0.95}
              strokeWidth={Math.max(0.6, 5 * (1 - j / TRAIL))}
              strokeLinecap="round"
            />
          ))}
        </g>
        <g filter="url(#greeting-spark)">
          {Array.from({ length: DUST }, (_, j) => (
            <circle
              key={j}
              ref={(el) => {
                dust.current[j] = el
              }}
              r="0"
              fill={DUST_COLORS[j % DUST_COLORS.length]}
            />
          ))}
        </g>
      </svg>

      {/* gold halo on the decoration */}
      <div ref={halo} className="absolute top-0 left-0 opacity-0 will-change-transform" aria-hidden>
        <div className="relative size-14">
          <div className="absolute -inset-3 rounded-full bg-[radial-gradient(circle,rgb(255_200_110/0.35),transparent_65%)]" />
          <svg viewBox="0 0 56 56" className="absolute inset-0 animate-[spin-slow_7s_linear_infinite]">
            <circle cx="28" cy="28" r="21" fill="none" stroke="#ffd98a" strokeOpacity="0.8" strokeWidth="1" strokeDasharray="2 4" />
            {[0, 90, 180, 270].map((r) => (
              <path key={r} d="M28 1 L29.3 5 L28 9 L26.7 5Z" fill="#fff1cc" transform={`rotate(${r} 28 28)`} />
            ))}
          </svg>
        </div>
      </div>

      {/* the comet */}
      <div ref={comet} className="absolute top-0 left-0 opacity-0 will-change-transform" aria-hidden>
        <div className="relative size-3.5">
          <div className="absolute -inset-5 rounded-full bg-[radial-gradient(circle,rgb(255_210_120/0.5),transparent_65%)]" />
          <div className="absolute inset-0 rounded-full bg-[radial-gradient(circle,#fff_25%,#ffd27a_60%,transparent_75%)] shadow-[0_0_16px_6px_rgb(255_200_110/0.65)]" />
        </div>
      </div>

      {/* the card, tied to the lights */}
      <div className="absolute top-0 left-0" style={{ transform: `translate(${geo.anchor.x}px, ${geo.anchor.y}px)` }}>
        <div className="-translate-x-1/2" style={{ width: geo.cardWidth }}>
          <motion.div
            className="origin-top"
            initial={{ opacity: 0, y: -24, scaleY: 0.2, scaleX: 0.6 }}
            animate={
              hung
                ? { opacity: 1, y: 0, scaleY: 1, scaleX: 1 }
                : { opacity: phase === 'close' ? [1, 1, 0] : 0, y: -24, scaleY: 0.2, scaleX: 0.6 }
            }
            transition={
              hung
                ? { type: 'spring', stiffness: 120, damping: 11, mass: 0.9 }
                : { duration: DURATION.close / 1000, ease: [0.7, 0, 0.84, 0], times: [0, 0.45, 1], delay: 0 }
            }
          >
            <div className="origin-top animate-[card-sway_7s_ease-in-out_infinite]">
              <Ribbon height={geo.ribbon} />
              <Card wish={wish} name={name} label={label} index={index} total={total} phase={phase} />
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}

/** Two velvet ribbons from the string down to a bow on the card. */
function Ribbon({ height }: { height: number }) {
  return (
    <div className="relative mx-auto w-16" style={{ height }}>
      <div className="absolute top-0 bottom-2 left-1/2 w-[5px] -translate-x-[6px] -rotate-[8deg] origin-top rounded-b bg-[linear-gradient(90deg,#6e0b19,#c8162f_55%,#7d0d1c)]" />
      <div className="absolute top-0 bottom-2 left-1/2 w-[5px] translate-x-[1px] rotate-[8deg] origin-top rounded-b bg-[linear-gradient(90deg,#6e0b19,#c8162f_55%,#7d0d1c)]" />
      <svg viewBox="0 0 64 30" className="absolute -bottom-[12px] left-1/2 z-10 w-14 -translate-x-1/2 drop-shadow-[0_3px_4px_rgb(0_0_0/0.6)]">
        <path d="M32 14 C 20 0, 4 2, 6 12 C 8 22, 22 20, 32 14Z" fill="#c8162f" stroke="#e9c27a" strokeWidth="0.8" />
        <path d="M32 14 C 44 0, 60 2, 58 12 C 56 22, 42 20, 32 14Z" fill="#c8162f" stroke="#e9c27a" strokeWidth="0.8" />
        <path d="M14 8 C 18 10, 24 12, 30 13 M50 8 C 46 10, 40 12, 34 13" stroke="#ff6d7e" strokeOpacity="0.6" strokeWidth="1" fill="none" />
        <path d="M30 15 L22 29 L27 27 L29 30Z M34 15 L42 29 L37 27 L35 30Z" fill="#9f1027" />
        <rect x="28.5" y="10" width="7" height="8" rx="2" fill="#a3112a" stroke="#e9c27a" strokeWidth="0.8" />
      </svg>
    </div>
  )
}

interface CardProps {
  wish: Wish
  name: string
  label: string
  index: number
  total: number
  phase: Phase
}

function Card({ wish, name, label, index, total, phase }: CardProps) {
  const open = phase === 'open' || phase === 'hold'
  return (
    <div className="relative [perspective:1600px]">
      {/* ── inside of the card ── */}
      <div className="relative overflow-hidden rounded-[6px] bg-[#f4e9d6] shadow-[0_30px_70px_-18px_rgb(0_0_0/0.9),0_0_60px_-10px_rgb(255_180_100/0.25)]">
        {/* paper: warm vignette + fine grain */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_90%_at_50%_30%,transparent_55%,rgb(120_70_30/0.18))]" />
        <div className="pointer-events-none absolute inset-0 opacity-50 [background:repeating-linear-gradient(115deg,rgb(120_80_40/0.035)_0_1px,transparent_1px_3px)]" />
        {/* gold foil border */}
        <div className="pointer-events-none absolute inset-[7px] rounded-[3px] border border-[#c9a04f]/70" />
        <div className="pointer-events-none absolute inset-[10px] rounded-[2px] border border-[#c9a04f]/35" />
        <Snowcap />

        <motion.div
          variants={inside}
          initial="out"
          animate={open || phase === 'close' ? 'in' : 'out'}
          className="relative flex flex-col gap-[clamp(0.55rem,0.9vw,1rem)] px-[clamp(1.1rem,1.6vw,1.8rem)] pt-[clamp(1.3rem,1.9vw,2.1rem)] pb-[clamp(1rem,1.4vw,1.5rem)]"
        >
          <motion.div variants={rise} className="flex items-center gap-[clamp(0.7rem,1vw,1.1rem)]">
            <div className="relative size-[clamp(4.2rem,5.6vw,6.6rem)] shrink-0">
              <HollyWreath className="absolute -inset-[16%] size-[132%]" />
              <div className="absolute inset-[6%] overflow-hidden rounded-full ring-2 ring-[#c9a04f] shadow-[inset_0_0_0_2px_#f4e9d6]">
                <img src={wish.photoUrl} alt="" className="size-full object-cover" draggable={false} />
              </div>
            </div>
            <div className="min-w-0">
              <p className="text-[clamp(8px,0.55vw,10.5px)] font-bold tracking-[0.3em] text-[#a3112a]/80 uppercase">Merry Christmas from</p>
              <p className="mt-1 truncate font-display text-[clamp(1.35rem,1.9vw,2.35rem)] leading-none text-[#8e1426] italic">{name}</p>
              <p className="mt-1.5 text-[clamp(8px,0.58vw,11px)] tracking-[0.14em] text-[#8a6f5c] uppercase">
                ✦ {label} · {time(wish.createdAt)}
              </p>
            </div>
          </motion.div>

          <motion.div variants={rise} className="flex items-center gap-2" aria-hidden>
            <span className="h-px flex-1 bg-[linear-gradient(90deg,transparent,#c9a04f)]" />
            <svg viewBox="0 0 40 12" className="h-3 w-10">
              <path d="M20 6 C 14 0, 6 2, 2 6 C 6 9, 14 10, 20 6Z" fill="#2e6b3f" />
              <path d="M20 6 C 26 0, 34 2, 38 6 C 34 9, 26 10, 20 6Z" fill="#245a34" />
              <circle cx="18" cy="6.5" r="2" fill="#d21f37" />
              <circle cx="22" cy="6.5" r="2" fill="#b3172d" />
              <circle cx="20" cy="3.6" r="2" fill="#e02a42" />
            </svg>
            <span className="h-px flex-1 bg-[linear-gradient(90deg,#c9a04f,transparent)]" />
          </motion.div>

          <motion.blockquote
            variants={words}
            className="font-display text-[clamp(1.1rem,1.5vw,1.95rem)] leading-[1.2] text-[#2b1712] [overflow-wrap:anywhere]"
          >
            <motion.span variants={word} className="mr-1 inline-block text-[#b8873b] italic">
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
            <motion.span variants={word} className="ml-1 inline-block text-[#b8873b] italic">
              ”
            </motion.span>
          </motion.blockquote>

          <motion.div variants={rise} className="flex items-center gap-3">
            <span className="text-[clamp(8px,0.55vw,10.5px)] font-bold tracking-[0.22em] whitespace-nowrap text-[#8a6f5c] tabular-nums uppercase">
              № {index} of {total}
            </span>
            {/* candy-cane timer */}
            <div className="relative h-[6px] flex-1 overflow-hidden rounded-full bg-[#e5d5bb]">
              <motion.div
                className="absolute inset-0 origin-left rounded-full animate-[candy_0.8s_linear_infinite] bg-[repeating-linear-gradient(135deg,#c8102e_0_6px,#fff7ec_6px_12px)] [background-size:24px_100%]"
                initial={{ scaleX: 1 }}
                animate={{ scaleX: phase === 'hold' ? 0 : phase === 'close' || phase === 'return' ? 0 : 1 }}
                transition={phase === 'hold' ? { duration: DURATION.hold / 1000, ease: 'linear' } : { duration: 0.2 }}
              />
            </div>
          </motion.div>
        </motion.div>
      </div>

      {/* ── the cover, which swings open on its left hinge ── */}
      <motion.div
        className="absolute inset-0 origin-left [transform-style:preserve-3d]"
        initial={{ rotateY: 0, opacity: 1 }}
        animate={open ? { rotateY: -178, opacity: [1, 1, 0] } : { rotateY: 0, opacity: 1 }}
        transition={
          open
            ? { rotateY: { delay: 0.45, duration: 1.05, ease: [0.45, 0, 0.2, 1] }, opacity: { delay: 0.45, duration: 1.05, times: [0, 0.6, 1] } }
            : { duration: 0.45, ease: [0.4, 0, 0.6, 1] }
        }
      >
        <Cover name={name} />
        {/* back of the cover */}
        <div className="absolute inset-0 rounded-[6px] bg-[linear-gradient(90deg,#e3d4ba,#f1e5d0)] [backface-visibility:hidden] [transform:rotateY(180deg)]" />
      </motion.div>
    </div>
  )
}

function Cover({ name }: { name: string }) {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[6px] bg-[radial-gradient(120%_90%_at_30%_20%,#b8182f,#7d0c1d_55%,#4a0713)] [backface-visibility:hidden] shadow-[0_30px_70px_-18px_rgb(0_0_0/0.9)]">
      {/* velvet sheen */}
      <div className="absolute inset-0 animate-[shine_6s_ease-in-out_infinite] [background:linear-gradient(115deg,transparent_35%,rgb(255_210_160/0.16)_48%,transparent_60%)] [background-size:250%_100%]" />
      <div className="absolute inset-0 opacity-40 [background:repeating-linear-gradient(45deg,rgb(0_0_0/0.08)_0_1px,transparent_1px_3px)]" />
      <div className="absolute inset-[8px] rounded-[3px] border border-gold/70" />
      <div className="absolute inset-[11px] rounded-[2px] border border-gold/30" />
      <Snowcap />
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-center">
        <div className="relative size-[clamp(4rem,5.4vw,6.4rem)]">
          <HollyWreath className="absolute inset-0 size-full" />
          <svg viewBox="0 0 24 24" className="absolute inset-[30%] drop-shadow-[0_0_8px_rgb(255_210_120/0.8)]">
            <path d="M12 1.5 L14.6 8.6 L22 9 L16.2 13.6 L18.3 21 L12 16.8 L5.7 21 L7.8 13.6 L2 9 L9.4 8.6Z" fill="#f3cf86" />
          </svg>
        </div>
        <p className="text-[clamp(8px,0.6vw,11px)] font-bold tracking-[0.34em] text-gold/90 uppercase">A Christmas wish</p>
        <p className="max-w-[85%] truncate font-display text-[clamp(1.1rem,1.5vw,1.8rem)] leading-none text-champagne italic">from {name}</p>
      </div>
    </div>
  )
}

/** a soft drift of snow along the top edge */
function Snowcap() {
  return (
    <svg viewBox="0 0 200 10" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 h-[clamp(7px,0.7vw,12px)] w-full" aria-hidden>
      <path
        d="M0 0 H200 V4 C 192 8, 186 5, 180 7 C 172 10, 166 5, 158 6 C 150 7, 146 10, 136 7 C 128 5, 122 9, 112 8 C 104 7, 98 4, 90 7 C 82 10, 74 6, 66 6 C 58 6, 52 10, 42 8 C 34 6, 28 9, 20 7 C 12 5, 6 8, 0 6Z"
        fill="#fffdf8"
      />
    </svg>
  )
}
