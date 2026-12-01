import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { NAME_MAX_LENGTH, WISH_MAX_LENGTH } from '@shared/constants.ts'
import type { ProcessedSelfie } from '@/lib/image.ts'
import { Button } from '../components/Button.tsx'
import { CharRing } from '../components/CharRing.tsx'
import { SparkleIcon } from '../components/Icons.tsx'

const SUGGESTIONS = [
  'Peace, love and joy for everyone ✨',
  'May the new year bring us all closer',
  'Health and happiness for my family',
  'More laughter, less stress in 2027!',
  'Thankful for this amazing team 💚',
]

interface Props {
  selfie: ProcessedSelfie
  message: string
  name: string
  error: string | null
  onMessage: (v: string) => void
  onName: (v: string) => void
  onSubmit: () => void
}

export function WishStep({ selfie, message, name, error, onMessage, onName, onSubmit }: Props) {
  const area = useRef<HTMLTextAreaElement>(null)
  const canSend = message.trim().length > 0

  // auto-grow textarea
  useEffect(() => {
    const el = area.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`
  }, [message])

  return (
    <form
      className="flex flex-1 flex-col px-6 pb-8"
      onSubmit={(e) => {
        e.preventDefault()
        if (canSend) onSubmit()
      }}
    >
      <header className="flex items-center gap-4 pt-2">
        <div className="relative h-16 w-16 shrink-0">
          <div className="absolute -inset-1 rounded-full bg-[conic-gradient(#e9c27a,#34d399,#e9c27a)] opacity-80 blur-[2px]" />
          <img src={selfie.previewUrl} alt="" className="relative h-16 w-16 rounded-full border-2 border-void object-cover" />
        </div>
        <div>
          <h2 className="font-display text-4xl leading-none text-snow">Your wish</h2>
          <p className="mt-1.5 text-sm text-mist">What do you wish for this Christmas?</p>
        </div>
      </header>

      <div className="glass mt-7 rounded-3xl p-5">
        <label htmlFor="wish" className="sr-only">
          Christmas wish
        </label>
        <textarea
          id="wish"
          ref={area}
          value={message}
          onChange={(e) => onMessage(e.target.value)}
          maxLength={WISH_MAX_LENGTH}
          rows={3}
          placeholder="I wish…"
          enterKeyHint="done"
          className="block w-full resize-none bg-transparent font-display text-[1.6rem] leading-snug text-snow placeholder:text-mist/40 focus:outline-none"
          autoFocus
        />
        <div className="mt-3 flex items-center justify-between border-t border-white/5 pt-3">
          <span className="text-[11px] uppercase tracking-[0.25em] text-mist/60">Christmas wish</span>
          <CharRing used={message.length} max={WISH_MAX_LENGTH} />
        </div>
      </div>

      <AnimatePresence initial={false}>
        {message.length === 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="-mx-6 overflow-hidden"
          >
            <div className="flex gap-2 overflow-x-auto px-6 pt-4 pb-1 [scrollbar-width:none]">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onMessage(s)}
                  className="shrink-0 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-[13px] text-mist transition hover:border-gold/40 hover:text-snow"
                >
                  {s}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-5">
        <label htmlFor="name" className="mb-2 block text-[11px] uppercase tracking-[0.25em] text-mist/70">
          Name or nickname <span className="normal-case tracking-normal text-mist/50">(optional)</span>
        </label>
        <input
          id="name"
          value={name}
          onChange={(e) => onName(e.target.value)}
          maxLength={NAME_MAX_LENGTH}
          autoComplete="nickname"
          placeholder="e.g. Santa’s favourite"
          className="glass h-14 w-full rounded-2xl px-5 text-base text-snow placeholder:text-mist/40 focus:border-gold/50 focus:outline-none"
        />
      </div>

      <AnimatePresence>
        {error && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-4 rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-center text-sm text-red-200"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="mt-auto pt-8">
        <Button type="submit" disabled={!canSend} icon={<SparkleIcon width={18} height={18} />}>
          Hang it on the tree
        </Button>
      </div>
    </form>
  )
}
