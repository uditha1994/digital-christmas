/**
 * A ring of holly leaves with red berry clusters and a small bow, drawn to sit
 * around a round photo. Size it with className; the photo goes in the middle
 * ~64% (inset 18%).
 */
import { useId } from 'react'

const LEAVES = 22
const BERRIES = [28, 148, 262]

export function HollyWreath({ className = '', spin = false }: { className?: string; spin?: boolean }) {
  const id = useId()
  const leaf = `${id}-leaf`
  const berry = `${id}-berry`
  return (
    <svg viewBox="0 0 100 100" className={className} aria-hidden>
      <defs>
        <linearGradient id={leaf} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3f8f55" />
          <stop offset="1" stopColor="#14482a" />
        </linearGradient>
        <radialGradient id={berry} cx="0.35" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#ff8a8a" />
          <stop offset="0.45" stopColor="#e0243c" />
          <stop offset="1" stopColor="#7d0b1a" />
        </radialGradient>
      </defs>
      <g className={spin ? 'origin-center animate-[spin-slow_40s_linear_infinite]' : undefined}>
        {Array.from({ length: LEAVES }, (_, i) => {
          const a = (i / LEAVES) * 360
          const tilt = i % 2 ? 28 : -22
          const r = i % 2 ? 41.5 : 44
          return (
            <g key={i} transform={`rotate(${a} 50 50) translate(50 ${50 - r}) rotate(${tilt})`}>
              {/* a spiky holly leaf */}
              <path
                d="M0 -7 L2.2 -4.6 L4.4 -4.9 L3.6 -2.2 L5 0 L3.6 2.2 L4.4 4.9 L2.2 4.6 L0 7 L-2.2 4.6 L-4.4 4.9 L-3.6 2.2 L-5 0 L-3.6 -2.2 L-4.4 -4.9 L-2.2 -4.6 Z"
                transform="scale(0.78 1.05)"
                fill={`url(#${leaf})`}
                stroke="#0c3019"
                strokeWidth="0.4"
              />
              <path d="M0 -6 V6" stroke="#7fc08a" strokeOpacity="0.55" strokeWidth="0.35" />
            </g>
          )
        })}
        {BERRIES.map((a) => (
          <g key={a} transform={`rotate(${a} 50 50) translate(50 7)`}>
            <circle cx="-2.4" cy="0.6" r="2.6" fill={`url(#${berry})`} />
            <circle cx="2.4" cy="0.4" r="2.6" fill={`url(#${berry})`} />
            <circle cx="0" cy="-2.6" r="2.6" fill={`url(#${berry})`} />
          </g>
        ))}
      </g>
      {/* little red bow at the bottom */}
      <g transform="translate(50 92)">
        <path d="M0 0 C -6 -6, -12 -3, -11 2 C -10 6, -4 4, 0 0Z" fill="#c8162f" stroke="#e9c27a" strokeWidth="0.5" />
        <path d="M0 0 C 6 -6, 12 -3, 11 2 C 10 6, 4 4, 0 0Z" fill="#c8162f" stroke="#e9c27a" strokeWidth="0.5" />
        <path d="M-1 1 L-5 9 L-2.5 8 L-1.5 10.5Z M1 1 L5 9 L2.5 8 L1.5 10.5Z" fill="#a3112a" />
        <circle r="2" fill="#e9c27a" />
      </g>
    </svg>
  )
}
