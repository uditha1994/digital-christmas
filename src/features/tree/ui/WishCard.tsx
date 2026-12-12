import { forwardRef } from 'react'
import { DECORATION_LABELS } from '@shared/constants.ts'
import type { Wish } from '@shared/types.ts'
import { HollyWreath } from './HollyWreath.tsx'

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

interface Props {
  wish: Wish
  variant: 'spotlight' | 'detail'
  onClose?: () => void
}

/** The "wish card": wine-velvet card with gold foil, selfie under a holly sprig, wish in display serif. */
export const WishCard = forwardRef<HTMLDivElement, Props>(function WishCard({ wish, variant, onClose }, ref) {
  const label = DECORATION_LABELS[wish.decoration]
  return (
    <div
      ref={ref}
      className="relative w-[min(92vw,46rem)] overflow-hidden rounded-[1.4rem] bg-[radial-gradient(120%_100%_at_20%_0%,#5c0d1b,#2a0710_55%,#150409)] p-4 shadow-[0_40px_90px_-25px_rgb(0_0_0/0.9),0_0_80px_-20px_rgb(224_56_79/0.35)] sm:p-5 landscape:w-[min(46vw,50rem)]"
      role={variant === 'detail' ? 'dialog' : 'status'}
      aria-label={`Christmas wish${wish.name ? ` from ${wish.name}` : ''}`}
    >
      {/* velvet sheen, gold foil border, a dusting of snow */}
      <div className="pointer-events-none absolute inset-0 [background:linear-gradient(120deg,transparent_30%,rgb(255_210_160/0.13)_45%,transparent_60%)] [background-size:250%_100%] animate-[shine_5s_ease-in-out_infinite]" />
      <div className="pointer-events-none absolute inset-0 opacity-40 [background:repeating-linear-gradient(45deg,rgb(0_0_0/0.1)_0_1px,transparent_1px_3px)]" />
      <div className="pointer-events-none absolute inset-[7px] rounded-[1.05rem] border border-gold/45" />
      <div className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-candle/10 blur-3xl" />

      <div className="relative flex flex-row items-stretch gap-4 sm:gap-5">
        <div className="relative w-[clamp(6.5rem,28vw,10rem)] shrink-0 self-center sm:w-[clamp(11rem,17vw,19rem)]">
          <div className="absolute -inset-[3px] rounded-[1.05rem] [background:linear-gradient(150deg,#fff3d6,#e3b562_40%,#6b4a1a_70%,#e9c27a)]" />
          <HollyWreath className="absolute -top-[6%] -left-[6%] z-10 w-[32%] drop-shadow-[0_4px_6px_rgb(0_0_0/0.6)]" />
          <img
            src={wish.photoUrl}
            alt={wish.name ? `Selfie of ${wish.name}` : 'Guest selfie'}
            className="relative aspect-[4/5] w-full rounded-[0.9rem] object-cover"
            draggable={false}
          />
          <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-gold/50 bg-[#3a0a12]/90 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-gold backdrop-blur sm:px-3 sm:text-[11px] sm:tracking-[0.2em]">
            ✦ {label}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between py-1 pr-1 text-left sm:py-2">
          <div>
            <p className="pr-8 text-[9px] font-semibold uppercase tracking-[0.3em] text-candle/80 sm:text-[11px] sm:tracking-[0.35em]">
              {variant === 'spotlight' ? 'A new wish on the tree' : 'Christmas wish'}
            </p>
            <div className="hairline mt-3 w-24" />
          </div>
          <blockquote className="my-3 font-display text-[clamp(1.15rem,2.6vw,3.1rem)] leading-[1.12] text-snow [overflow-wrap:anywhere] sm:my-5">
            <span className="gold-text mr-1 italic">“</span>
            {wish.message}
            <span className="gold-text ml-1 italic">”</span>
          </blockquote>
          <div className="flex items-end justify-between gap-4">
            <div>
              {wish.name && <p className="font-display text-[clamp(1.2rem,1.6vw,1.9rem)] italic text-champagne">— {wish.name}</p>}
              <p className="mt-1 text-xs text-champagne/55">{time(wish.createdAt)}</p>
            </div>
            <svg viewBox="0 0 24 24" className="size-9 shrink-0 drop-shadow-[0_0_10px_rgb(255_200_110/0.8)] max-sm:hidden" aria-hidden>
              <path d="M12 1.5 L14.6 8.6 L22 9 L16.2 13.6 L18.3 21 L12 16.8 L5.7 21 L7.8 13.6 L2 9 L9.4 8.6Z" fill="#f3cf86" />
            </svg>
          </div>
        </div>
      </div>

      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3 right-3 grid h-10 w-10 place-items-center rounded-full bg-black/40 text-snow/80 backdrop-blur transition hover:bg-black/60 hover:text-snow"
          aria-label="Close"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      )}
    </div>
  )
})
