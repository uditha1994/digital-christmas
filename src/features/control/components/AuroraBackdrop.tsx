/** Slow-drifting emerald/gold aurora behind the control panel. Pure CSS, GPU-cheap. */
export function AuroraBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-void">
      <div className="absolute -left-1/3 -top-1/4 h-[70vh] w-[90vw] animate-[drift_18s_ease-in-out_infinite_alternate] rounded-full bg-[radial-gradient(closest-side,rgb(16_120_80/0.35),transparent)] blur-2xl" />
      <div className="absolute -right-1/3 top-1/3 h-[60vh] w-[80vw] animate-[drift_22s_ease-in-out_infinite_alternate-reverse] rounded-full bg-[radial-gradient(closest-side,rgb(10_80_55/0.35),transparent)] blur-2xl" />
      <div className="absolute bottom-[-20vh] left-1/4 h-[45vh] w-[60vw] animate-[drift_26s_ease-in-out_infinite_alternate] rounded-full bg-[radial-gradient(closest-side,rgb(233_194_122/0.12),transparent)] blur-2xl" />
      <Stars />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,transparent_60%,rgb(5_5_5/0.85))]" />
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
