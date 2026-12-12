/** Animated line-art tree: a spiral ribbon drawing itself up to a gold star, hung with twinkling baubles. */
export function HoloTreeMark({ className = '' }: { className?: string }) {
  // spiral path generated once: widening toward the bottom
  const pts: string[] = []
  const turns = 5
  const steps = 220
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const y = 26 + t * 150
    const r = 6 + t * 62
    const a = t * turns * Math.PI * 2
    const x = 100 + Math.sin(a) * r
    pts.push(`${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
  }
  const d = pts.join(' ')
  const baubles = [0.2, 0.33, 0.45, 0.56, 0.66, 0.75, 0.83, 0.9, 0.97].map((t, i) => {
    const a = t * turns * Math.PI * 2 + 0.6
    return {
      x: 100 + Math.sin(a) * (6 + t * 62),
      y: 26 + t * 150 + 3,
      r: 2.2 + t * 1.6,
      color: ['#e0384f', '#f2c46b', '#fff0d6'][i % 3],
      front: Math.cos(a) > -0.2,
      delay: -(i * 0.7) % 3,
    }
  })
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden>
      <defs>
        <linearGradient id="rib" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6e7c8" />
          <stop offset="0.45" stopColor="#4a9460" />
          <stop offset="1" stopColor="#0f7a4a" />
        </linearGradient>
        <radialGradient id="starGlow">
          <stop offset="0" stopColor="#ffd98a" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
        <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="2.2" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      <ellipse cx="100" cy="182" rx="64" ry="7" fill="none" stroke="#e0384f" strokeOpacity="0.35" strokeDasharray="3 5" className="origin-center" />
      <ellipse cx="100" cy="182" rx="38" ry="4" fill="none" stroke="#e9c27a" strokeOpacity="0.5" />
      <path d={d} fill="none" stroke="url(#rib)" strokeOpacity="0.18" strokeWidth="1" />
      <path
        d={d}
        fill="none"
        stroke="url(#rib)"
        strokeWidth="1.6"
        strokeLinecap="round"
        filter="url(#soft)"
        pathLength={1}
        strokeDasharray="0.12 0.88"
        className="animate-[ribbon_6s_linear_infinite]"
      />
      {baubles.map((b, i) => (
        <circle
          key={i}
          cx={b.x}
          cy={b.y}
          r={b.r}
          fill={b.color}
          opacity={b.front ? 1 : 0.35}
          filter="url(#soft)"
          className="animate-[twinkle_3s_ease-in-out_infinite]"
          style={{ animationDelay: `${b.delay}s` }}
        />
      ))}
      <circle cx="100" cy="20" r="16" fill="url(#starGlow)" className="animate-[twinkle_3s_ease-in-out_infinite]" />
      <path
        d="M100 10 L102.9 17.2 L110.5 17.6 L104.6 22.4 L106.6 29.8 L100 25.6 L93.4 29.8 L95.4 22.4 L89.5 17.6 L97.1 17.2 Z"
        fill="#f2c46b"
        filter="url(#soft)"
      />
    </svg>
  )
}
