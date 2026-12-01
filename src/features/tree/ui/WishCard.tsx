import { forwardRef } from 'react'
import { DECORATION_LABELS } from '@shared/constants.ts'
import type { Wish } from '@shared/types.ts'

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

function Sprig({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 40" className={className} aria-hidden fill="none">
      <path d="M2 30 C 30 26, 60 18, 118 6" stroke="#e9c27a" strokeOpacity=".55" strokeWidth="1" />
      {[18, 36, 54, 72, 90].map((x, i) => (
        <g key={x} transform={`translate(${x} ${27 - i * 4.6}) rotate(${-14 - i * 2})`}>
          <path d="M0 0 C 4 -8, 12 -9, 16 -8 C 12 -4, 6 -1, 0 0Z" fill="#1fae74" fillOpacity=".55" />
          <path d="M0 0 C 4 6, 11 8, 15 7 C 11 3, 5 1, 0 0Z" fill="#0f7a4a" fillOpacity=".6" />
        </g>
      ))}
      <circle cx="104" cy="11" r="3.2" fill="#e9c27a" />
      <circle cx="110" cy="16" r="2.4" fill="#b8873b" />
    </svg>
  )
}

interface Props {
  wish: Wish
  variant: 'spotlight' | 'slide' | 'detail'
  onClose?: () => void
}

/** The glass "wish card": selfie, wish in display serif, name, decoration chip. */
export const WishCard = forwardRef<HTMLDivElement, Props>(function WishCard({ wish, variant, onClose }, ref) {
  const label = DECORATION_LABELS[wish.decoration]
  return (
    <div
      ref={ref}
      className="glass relative w-[min(92vw,46rem)] overflow-hidden rounded-[2rem] p-4 sm:p-5 landscape:w-[min(46vw,50rem)]"
      role={variant === 'detail' ? 'dialog' : 'status'}
      aria-label={`Christmas wish${wish.name ? ` from ${wish.name}` : ''}`}
    >
      {/* shimmering gold edge */}
      <div className="pointer-events-none absolute inset-0 rounded-[2rem] [background:linear-gradient(120deg,transparent_30%,rgb(233_194_122/0.18)_45%,transparent_60%)] [background-size:250%_100%] animate-[shine_5s_ease-in-out_infinite]" />
      <div className="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full bg-emerald-glow/10 blur-3xl" />

      <div className="relative flex flex-row items-stretch gap-4 sm:gap-5">
        <div className="relative w-[clamp(6.5rem,28vw,10rem)] shrink-0 self-center sm:w-[clamp(11rem,17vw,19rem)]">
          <div className="absolute -inset-[3px] rounded-[1.45rem] [background:linear-gradient(150deg,#fff3d6,#e3b562_40%,#6b4a1a_70%,#e9c27a)]" />
          <img
            src={wish.photoUrl}
            alt={wish.name ? `Selfie of ${wish.name}` : 'Guest selfie'}
            className="relative aspect-[4/5] w-full rounded-[1.3rem] object-cover"
            draggable={false}
          />
          <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-gold/40 bg-void/85 px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-gold backdrop-blur sm:px-3 sm:text-[11px] sm:tracking-[0.2em]">
            ✦ {label}
          </span>
        </div>

        <div className="flex min-w-0 flex-1 flex-col justify-between py-1 pr-1 text-left sm:py-2">
          <div>
            <p className="pr-8 text-[9px] font-semibold uppercase tracking-[0.3em] text-mist sm:text-[11px] sm:tracking-[0.35em]">
              {variant === 'spotlight' ? 'A new wish on the tree' : variant === 'slide' ? 'From the wish tree' : 'Christmas wish'}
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
              <p className="mt-1 text-xs text-mist/70">{time(wish.createdAt)}</p>
            </div>
            <Sprig className="w-28 opacity-90 max-sm:hidden" />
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
