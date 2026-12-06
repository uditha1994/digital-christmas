import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { DECORATION_LABELS } from '@shared/constants.ts'
import type { Wish } from '@shared/types.ts'
import { sparkleWish } from '@/lib/api.ts'
import { renderWishCard, shareOrSave } from '@/lib/wishCard.ts'
import { Button } from '../components/Button.tsx'
import { CheckIcon, SparkleIcon } from '../components/Icons.tsx'
import { DecorationIcon } from '../components/DecorationIcon.tsx'

interface Props {
  wish: Wish
  clientId: string
  previewUrl: string
  landed: boolean
  onAnother: () => void
}

/** "Make it sparkle": the guest's phone becomes a remote for their own decoration. */
function useSparkle(wishId: string, clientId: string) {
  const [state, setState] = useState<'idle' | 'sending' | 'cooldown'>('idle')
  const [cooldown, setCooldown] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  const fire = async () => {
    if (state !== 'idle') return
    setState('sending')
    setError(null)
    navigator.vibrate?.([12, 40, 12, 40, 24])
    try {
      const ms = await sparkleWish(wishId, clientId)
      setCooldown(ms)
      setState('cooldown')
      timer.current = setTimeout(() => setState('idle'), ms)
    } catch (err) {
      setError((err as Error).message)
      setState('idle')
    }
  }
  return { state, cooldown, error, fire }
}

/** Renders the keepsake card as soon as the wish is saved, so sharing is instant on tap. */
function useWishCard(wish: Wish, previewUrl: string) {
  const [blob, setBlob] = useState<Blob | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    let alive = true
    renderWishCard({ photoUrl: previewUrl, message: wish.message, name: wish.name, decorationLabel: DECORATION_LABELS[wish.decoration] })
      .then((b) => alive && setBlob(b))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [wish, previewUrl])

  const save = async () => {
    if (!blob || busy) return
    setBusy(true)
    const result = await shareOrSave(blob, `my-christmas-wish${wish.name ? `-${wish.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` : ''}.png`)
    setBusy(false)
    if (result === 'saved') setNote('Saved — check your downloads or photos ✦')
    if (result === 'shared') setNote('Shared ✦')
  }
  return { ready: !!blob, busy, note, save }
}

export function SuccessStep({ wish, clientId, previewUrl, landed, onAnother }: Props) {
  const sparkle = useSparkle(wish.id, clientId)
  const card = useWishCard(wish, previewUrl)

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
          It became a{' '}
          <span className="inline-flex items-baseline gap-1 font-semibold text-champagne">
            <DecorationIcon kind={wish.decoration} className="size-4 translate-y-0.5 text-gold" />
            {DECORATION_LABELS[wish.decoration]}
          </span>
          . Look up at the big screen ✦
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

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2 }} className="mt-10 w-full max-w-sm space-y-3">
        {/* sparkle remote */}
        <Button
          onClick={sparkle.fire}
          disabled={!landed || sparkle.state !== 'idle'}
          className="relative overflow-hidden"
          icon={<SparkleIcon width={18} height={18} />}
        >
          {sparkle.state === 'cooldown' && (
            <motion.span
              key={sparkle.cooldown}
              className="absolute inset-0 origin-left bg-white/25"
              initial={{ scaleX: 1 }}
              animate={{ scaleX: 0 }}
              transition={{ duration: sparkle.cooldown / 1000, ease: 'linear' }}
            />
          )}
          <span className="relative">
            {!landed ? 'Make it sparkle (once it lands)' : sparkle.state === 'cooldown' ? 'Sparkling on the tree ✨' : 'Make my decoration sparkle'}
          </span>
        </Button>
        <AnimatePresence>
          {sparkle.error && (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="alert" className="text-sm text-red-200">
              {sparkle.error}
            </motion.p>
          )}
        </AnimatePresence>

        {/* keepsake card */}
        <Button
          variant="glass"
          onClick={card.save}
          disabled={!card.ready || card.busy}
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
            </svg>
          }
        >
          {card.ready ? 'Save my wish card' : 'Preparing your card…'}
        </Button>
        <AnimatePresence>
          {card.note && (
            <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-sm text-mint/90">
              {card.note}
            </motion.p>
          )}
        </AnimatePresence>

        <button type="button" onClick={onAnother} className="w-full py-3 text-sm text-mist underline-offset-4 transition hover:text-snow hover:underline">
          Make another wish
        </button>
      </motion.div>
    </div>
  )
}
