import { motion } from 'motion/react'

const LINES = ['Wrapping your wish…', 'Tying a golden ribbon…', 'Sending it to the tree…']

/** Selfie collapses into a glowing orb that rises toward the tree. */
export function SendingStep({ previewUrl, progress }: { previewUrl: string; progress: number }) {
  const line = LINES[Math.min(LINES.length - 1, Math.floor(progress * LINES.length))]
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
      <div className="relative h-64 w-64">
        {/* orbiting particles */}
        {Array.from({ length: 10 }, (_, i) => (
          <motion.span
            key={i}
            className="absolute left-1/2 top-1/2 h-1.5 w-1.5 rounded-full bg-gold"
            style={{ boxShadow: '0 0 12px 2px rgb(233 194 122 / .7)' }}
            animate={{
              x: [Math.cos((i / 10) * Math.PI * 2) * 120, 0],
              y: [Math.sin((i / 10) * Math.PI * 2) * 120, -10],
              opacity: [0, 1, 0],
              scale: [0.4, 1.2, 0.2],
            }}
            transition={{ duration: 1.8, repeat: Infinity, delay: i * 0.18, ease: 'easeIn' }}
          />
        ))}
        <motion.div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          initial={{ scale: 1, y: 0 }}
          animate={{ scale: [1, 0.55, 0.62], y: [0, 6, -4] }}
          transition={{ duration: 1.6, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="relative h-40 w-40">
            <div className="absolute -inset-6 animate-pulse rounded-full bg-emerald-glow/25 blur-2xl" />
            <div className="absolute -inset-1 animate-[spin-slow_3s_linear_infinite] rounded-full bg-[conic-gradient(#e9c27a,transparent_35%,#34d399_60%,transparent_80%,#e9c27a)]" />
            <img src={previewUrl} alt="" className="relative h-40 w-40 rounded-full border-4 border-void object-cover" />
          </div>
        </motion.div>
      </div>

      <motion.p key={line} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-6 font-display text-3xl text-snow">
        {line}
      </motion.p>
      <div className="mt-6 h-1 w-48 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full rounded-full bg-[linear-gradient(90deg,#34d399,#e9c27a)]"
          animate={{ width: `${Math.max(8, progress * 100)}%` }}
          transition={{ ease: 'easeOut' }}
        />
      </div>
    </div>
  )
}
