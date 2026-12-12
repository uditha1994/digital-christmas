import { motion } from 'motion/react'
import { Button } from '../components/Button.tsx'
import { HoloTreeMark } from '../components/HoloTreeMark.tsx'
import { SparkleIcon } from '../components/Icons.tsx'

export function WelcomeStep({ onStart }: { onStart: () => void }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-between px-6 pt-10 pb-8 text-center">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
        className="text-[11px] font-semibold uppercase tracking-[0.4em] text-mist"
      >
        Christmas Party · 2026
      </motion.div>

      <div className="flex flex-col items-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.85 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.4, ease: [0.16, 1, 0.3, 1] }}
        >
          <HoloTreeMark className="h-56 w-56 drop-shadow-[0_0_40px_rgb(255_190_110/0.28)]" />
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="mt-6 font-display text-[3.2rem] leading-[0.95] text-snow"
        >
          Hang your <span className="gold-text italic">wish</span>
          <br />
          on the tree
        </motion.h1>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 1, delay: 0.5 }}
          className="mt-5 max-w-[19rem] text-[15px] leading-relaxed text-mist"
        >
          Snap a selfie, write a Christmas wish, and watch it become a glowing decoration on the big screen.
        </motion.p>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.9, delay: 0.7, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-sm"
      >
        <Button onClick={onStart} icon={<SparkleIcon width={18} height={18} />}>
          Make my wish
        </Button>
        <p className="mt-4 text-xs text-mist/70">Takes about 30 seconds</p>
      </motion.div>
    </div>
  )
}
