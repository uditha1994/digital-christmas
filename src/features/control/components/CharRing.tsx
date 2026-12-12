/** Circular remaining-characters indicator. */
export function CharRing({ used, max }: { used: number; max: number }) {
  const r = 11
  const c = 2 * Math.PI * r
  const ratio = Math.min(used / max, 1)
  const left = max - used
  const color = left <= 10 ? '#f87171' : left <= 30 ? '#e9c27a' : '#6aa96f'
  return (
    <div className="flex items-center gap-2" aria-live="polite">
      <span className="text-xs tabular-nums text-mist">{left} left</span>
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden>
        <circle cx="14" cy="14" r={r} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="2.5" />
        <circle
          cx="14"
          cy="14"
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
          transform="rotate(-90 14 14)"
          style={{ transition: 'stroke-dashoffset .25s ease, stroke .25s ease' }}
        />
      </svg>
    </div>
  )
}
