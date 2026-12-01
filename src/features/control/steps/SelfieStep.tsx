import { useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { ProcessedSelfie } from '@/lib/image.ts'
import { Button } from '../components/Button.tsx'
import { CameraIcon, ImageIcon, RetakeIcon, TrashIcon } from '../components/Icons.tsx'

interface Props {
  selfie: ProcessedSelfie | null
  processing: boolean
  error: string | null
  onFile: (file: File | undefined) => void
  onRemove: () => void
  onNext: () => void
}

export function SelfieStep({ selfie, processing, error, onFile, onRemove, onNext }: Props) {
  const cameraInput = useRef<HTMLInputElement>(null)
  const galleryInput = useRef<HTMLInputElement>(null)

  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    onFile(e.target.files?.[0])
    e.target.value = '' // allow choosing the same file again
  }

  return (
    <div className="flex flex-1 flex-col px-6 pb-8">
      <header className="pt-2 text-center">
        <h2 className="font-display text-4xl text-snow">Strike a pose</h2>
        <p className="mt-2 text-sm text-mist">Your selfie becomes part of your decoration.</p>
      </header>

      <div className="mt-6 flex flex-1 items-center justify-center">
        <div className="relative aspect-[4/5] w-full max-w-[19rem]">
          {/* rotating holographic frame */}
          <div className="absolute -inset-[2px] overflow-hidden rounded-[30px]">
            <div className="absolute inset-[-60%] animate-[spin-slow_8s_linear_infinite] bg-[conic-gradient(from_0deg,transparent_0%,rgb(233_194_122/0.9)_10%,transparent_22%,transparent_50%,rgb(52_211_153/0.8)_60%,transparent_72%)]" />
          </div>
          <div className="absolute inset-0 overflow-hidden rounded-[28px] bg-night">
            <AnimatePresence mode="wait">
              {selfie ? (
                <motion.div
                  key={selfie.previewUrl}
                  initial={{ opacity: 0, scale: 1.08, filter: 'blur(12px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute inset-0"
                >
                  <img src={selfie.previewUrl} alt="Your selfie preview" className="h-full w-full object-cover" />
                  <div className="pointer-events-none absolute inset-x-0 h-1/3 animate-[scan_2.6s_ease-in-out_1] bg-[linear-gradient(180deg,transparent,rgb(52_211_153/0.35),transparent)]" />
                </motion.div>
              ) : (
                <motion.button
                  key="empty"
                  type="button"
                  onClick={() => cameraInput.current?.click()}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-mist"
                  aria-label="Take a selfie"
                >
                  <span className="grid h-20 w-20 place-items-center rounded-full border border-gold/40 bg-gold/5 text-gold shadow-[0_0_40px_rgb(233_194_122/0.15)]">
                    <CameraIcon width={30} height={30} />
                  </span>
                  <span className="text-sm">Tap to take a selfie</span>
                </motion.button>
              )}
            </AnimatePresence>
            {processing && (
              <div className="absolute inset-0 grid place-items-center bg-void/60 backdrop-blur-sm">
                <div className="h-10 w-10 animate-spin rounded-full border-2 border-gold/20 border-t-gold" />
              </div>
            )}
          </div>
        </div>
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

      {/* capture="user" opens the front camera on phones; the gallery input has no capture */}
      <input ref={cameraInput} type="file" accept="image/*" capture="user" className="hidden" onChange={handle} />
      <input ref={galleryInput} type="file" accept="image/*" className="hidden" onChange={handle} />

      <div className="mx-auto mt-6 w-full max-w-sm space-y-3">
        {selfie ? (
          <>
            <Button onClick={onNext} disabled={processing}>
              Looks great — continue
            </Button>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="glass" onClick={() => cameraInput.current?.click()} icon={<RetakeIcon width={18} height={18} />}>
                Retake
              </Button>
              <Button variant="glass" onClick={onRemove} icon={<TrashIcon width={18} height={18} />}>
                Remove
              </Button>
            </div>
            <button type="button" onClick={() => galleryInput.current?.click()} className="w-full py-2 text-sm text-mist underline-offset-4 hover:underline">
              Choose a different photo
            </button>
          </>
        ) : (
          <>
            <Button onClick={() => cameraInput.current?.click()} icon={<CameraIcon width={20} height={20} />} disabled={processing}>
              Take a selfie
            </Button>
            <Button variant="glass" onClick={() => galleryInput.current?.click()} icon={<ImageIcon width={20} height={20} />} disabled={processing}>
              Choose from gallery
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
