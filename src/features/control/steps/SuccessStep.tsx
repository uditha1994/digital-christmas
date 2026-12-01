import { motion } from 'motion/react'
import { DECORATION_LABELS } from '@shared/constants.ts'
import type { Wish } from '@shared/types.ts'
import { Button } from '../components/Button.tsx'
import { CheckIcon, SparkleIcon } from '../components/Icons.tsx'

interface Props {
  wish: Wish
  previewUrl: string
  landed: boolean
  onAnother: () => void
}

export function SuccessStep({ wish, previewUrl, landed, onAnother }: Props) {
  return (
    <div className="flex flex-1 flex-col items-center justify-between px-6 pt-8 pb-8 text-center">
      <div />
      <div className="flex flex-col items-center">
        <motion.div
          initial={{ scale: 0.3, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 160, damping: 14 }}
          className="relative"
        >
          {/* burst rings */}
          {[0, 1, 2].map((i) => (
            <motion.span
              key={i}
              className="absolute inset-0 rounded-full border border-gold/60"
              initial={{ scale: 1, opacity: 0.8 }}
              animate={{ scale: 2.6, opacity: 0 }}
              transition={{ duration: 2.2, delay: i * 0.45, repeat: Infinity, ease: 'easeOut' }}
            />
          ))}
          <div className="relative h-32 w-32 rounded-full p-[3px] shadow-[0_0_60px_rgb(233_194_122/0.45)] [background:linear-gradient(140deg,#fff3d6,#e3b562_45%,#8b6224)]">
            <img src={previewUrl} alt="" className="h-full w-full rounded-full object-cover" />
          </div>
          <motion.span
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.5, type: 'spring' }}
            className="absolute -right-1 -bottom-1 grid h-10 w-10 place-items-center rounded-full bg-emerald-glow text-void shadow-lg"
          >
            <CheckIcon width={22} height={22} strokeWidth={2.6} />
          </motion.span>
        </motion.div>

        <motion.h2
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3, duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          className="mt-10 font-display text-[2.6rem] leading-[1.02] text-snow"
        >
          Your Christmas wish is now part of the <span className="gold-text italic">tree!</span>
        </motion.h2>
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="mt-4 text-[15px] text-mist"
        >
          It became a <span className="font-semibold text-champagne">{DECORATION_LABELS[wish.decoration]}</span>. Look up at the big screen ✦
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.9 }}
          className={`mt-6 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors duration-700 ${
            landed ? 'border-emerald-glow/40 bg-emerald-glow/10 text-mint' : 'border-white/10 bg-white/[0.04] text-mist'
          }`}
          aria-live="polite"
        >
          {landed ? (
            <>
              <span className="h-2 w-2 rounded-full bg-emerald-glow shadow-[0_0_10px_#34d399]" />
              Glowing on the tree right now
            </>
          ) : (
            <>
              <span className="h-2 w-2 animate-pulse rounded-full bg-gold" />
              Floating up to the tree…
            </>
          )}
        </motion.div>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="w-full max-w-sm">
        <Button variant="glass" onClick={onAnother} icon={<SparkleIcon width={18} height={18} />}>
          Make another wish
        </Button>
      </motion.div>
    </div>
  )
}
