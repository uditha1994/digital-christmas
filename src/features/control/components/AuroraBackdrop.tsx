/** Slow-drifting cranberry / holly / candle-gold glow behind the control panel. Pure CSS, GPU-cheap. */
export function AuroraBackdrop({ lights = false }: { lights?: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-void">
      <div className="absolute -left-1/3 -top-1/4 h-[70vh] w-[90vw] animate-[drift_18s_ease-in-out_infinite_alternate] rounded-full bg-[radial-gradient(closest-side,rgb(170_24_46/0.34),transparent)] blur-2xl" />
      <div className="absolute -right-1/3 top-1/3 h-[60vh] w-[80vw] animate-[drift_22s_ease-in-out_infinite_alternate-reverse] rounded-full bg-[radial-gradient(closest-side,rgb(24_78_44/0.26),transparent)] blur-2xl" />
      <div className="absolute bottom-[-20vh] left-1/4 h-[45vh] w-[60vw] animate-[drift_26s_ease-in-out_infinite_alternate] rounded-full bg-[radial-gradient(closest-side,rgb(255_196_110/0.14),transparent)] blur-2xl" />
      <Stars />
      <Snow />
      <div className={`transition-opacity duration-700 ${lights ? 'opacity-100' : 'opacity-0'}`}>
        <Lights />
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,rgb(6_4_5/0.85))]" />
    </div>
  )
}

function Stars() {
  // static, deterministic sparkle field
  const dots = Array.from({ length: 46 }, (_, i) => {
    const x = (i * 73.13) % 100
    const y = (i * 37.71 + (i % 7) * 11) % 100
    const s = i % 9 === 0 ? 2 : 1
    const d = (i % 5) * 0.9
    return (
      <span
        key={i}
        className="absolute rounded-full bg-champagne/70 animate-[twinkle_4s_ease-in-out_infinite]"
        style={{ left: `${x}%`, top: `${y}%`, width: s, height: s, animationDelay: `${d}s` }}
      />
    )
  })
  return <div className="absolute inset-0">{dots}</div>
}

/** gentle snowfall — a few dozen CSS flakes */
function Snow() {
  const flakes = Array.from({ length: 28 }, (_, i) => {
    const x = (i * 61.7) % 100
    const size = 2 + (i % 4)
    const dur = 11 + (i % 7) * 2.3
    return (
      <span
        key={i}
        className="absolute -top-4 rounded-full bg-white/70 blur-[0.5px] animate-[snow-fall_linear_infinite]"
        style={{ left: `${x}%`, width: size, height: size, animationDuration: `${dur}s`, animationDelay: `${-((i * 3.7) % dur)}s`, opacity: 0.35 + (i % 3) * 0.2 }}
      />
    )
  })
  return <div className="absolute inset-0">{flakes}</div>
}

const BULBS = ['#ff3a4f', '#ffbf4d', '#fff0d6', '#6fd08a', '#ff3a4f', '#ffbf4d', '#fff0d6', '#ff3a4f', '#ffbf4d']

/** a string of Christmas lights drooping across the top of the screen */
function Lights() {
  return (
    <div className="absolute inset-x-0 top-0 h-16">
      <svg viewBox="0 0 100 16" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d="M-2 1 Q50 22 102 1" fill="none" stroke="#2c1f17" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
      </svg>
      {BULBS.map((c, i) => {
        const t = (i + 0.5) / BULBS.length
        // the same quadratic as the wire: y = 1 + 2·t(1-t)·21 (in a 16-unit tall box → %)
        const y = ((1 + 42 * t * (1 - t)) / 16) * 100
        const tilt = (t - 0.5) * -40 + (i % 2 ? 10 : -10)
        return (
          <span key={i} className="absolute" style={{ left: `${t * 100}%`, top: `${y}%`, transform: `translateX(-50%) rotate(${tilt}deg)` }}>
            <span className="mx-auto block h-[4px] w-[5px] rounded-[1px] bg-[#4a3626]" />
            <span
              className="mx-auto block h-[12px] w-[8px] animate-[bulb_3.1s_ease-in-out_infinite] rounded-[50%_50%_50%_50%/38%_38%_62%_62%]"
              style={{
                background: `radial-gradient(circle at 40% 35%, #fff 0 12%, ${c} 45%, color-mix(in oklab, ${c} 60%, black) 100%)`,
                boxShadow: `0 0 9px 2px ${c}`,
                animationDelay: `${-(i * 0.73) % 3.1}s`,
              }}
            />
          </span>
        )
      })}
    </div>
  )
}
