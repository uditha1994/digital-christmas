import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { ProcessedSelfie } from '@/lib/image.ts'
import { Button } from '../components/Button.tsx'
import { CameraIcon, ImageIcon, RetakeIcon, TrashIcon } from '../components/Icons.tsx'
import { liveCameraSupported, useLiveCamera } from '../useLiveCamera.ts'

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
  const camera = useLiveCamera()
  const [flash, setFlash] = useState(0)
  const [timer, setTimer] = useState(false)
  const [count, setCount] = useState<number | null>(null)
  const countdown = useRef<ReturnType<typeof setInterval> | null>(null)
  const live = !!camera.stream

  const stopCountdown = () => {
    if (countdown.current) clearInterval(countdown.current)
    countdown.current = null
    setCount(null)
  }
  useEffect(() => stopCountdown, [])
  useEffect(() => {
    if (!live) stopCountdown()
  }, [live])

  const handle = (e: React.ChangeEvent<HTMLInputElement>) => {
    camera.stop()
    onFile(e.target.files?.[0])
    e.target.value = '' // allow choosing the same file again
  }

  // live preview where the browser allows it (https / localhost), otherwise the phone's own camera app
  const openCamera = () => {
    camera.clearError()
    if (liveCameraSupported()) void camera.start('user')
    else cameraInput.current?.click()
  }

  const snap = async () => {
    setFlash((n) => n + 1)
    navigator.vibrate?.(15)
    const file = await camera.capture()
    if (file) onFile(file)
  }

  // optional 3-second self-timer, so guests can hold the phone out or pose with friends
  const shoot = () => {
    if (count !== null) return
    if (!timer) return void snap()
    let n = 3
    setCount(n)
    navigator.vibrate?.(10)
    countdown.current = setInterval(() => {
      n -= 1
      if (n > 0) {
        setCount(n)
        navigator.vibrate?.(10)
        return
      }
      stopCountdown()
      void snap()
    }, 1000)
  }

  const shownError = camera.error ?? error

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
              {live ? (
                <motion.div key="live" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0">
                  <video
                    ref={camera.video}
                    playsInline
                    muted
                    autoPlay
                    className={`h-full w-full object-cover ${camera.facing === 'user' ? '-scale-x-100' : ''}`}
                  />
                  {/* face guide */}
                  <div className="pointer-events-none absolute inset-[14%_18%_26%] rounded-[50%] border border-dashed border-gold/40" />
                  {/* self-timer toggle */}
                  <button
                    type="button"
                    onClick={() => setTimer((v) => !v)}
                    disabled={count !== null}
                    aria-pressed={timer}
                    className={`absolute top-3 right-3 flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur transition ${
                      timer ? 'bg-gold text-void' : 'bg-black/45 text-snow/85'
                    }`}
                  >
                    <svg viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                      <circle cx="12" cy="13" r="8" />
                      <path d="M12 9v4l2.5 2M9.5 2.5h5" />
                    </svg>
                    3s
                  </button>
                  {/* countdown */}
                  <AnimatePresence>
                    {count !== null && (
                      <motion.span
                        key={count}
                        initial={{ opacity: 0, scale: 1.8 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.6 }}
                        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                        className="gold-text pointer-events-none absolute inset-0 grid place-items-center font-display text-[7rem] leading-none drop-shadow-[0_4px_30px_rgb(0_0_0/0.6)]"
                        aria-live="assertive"
                      >
                        {count}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.div>
              ) : selfie ? (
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
                  onClick={openCamera}
                  disabled={camera.starting}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-mist"
                  aria-label="Take a selfie"
                >
                  <span className="grid h-20 w-20 place-items-center rounded-full border border-gold/40 bg-gold/5 text-gold shadow-[0_0_40px_rgb(233_194_122/0.15)]">
                    <CameraIcon width={30} height={30} />
                  </span>
                  <span className="text-sm">{camera.starting ? 'Starting camera…' : 'Tap to take a selfie'}</span>
                </motion.button>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {flash > 0 && (
                <motion.div
                  key={flash}
                  initial={{ opacity: 0.9 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 0.5 }}
                  className="pointer-events-none absolute inset-0 bg-white"
                />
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
        {shownError && (
          <motion.p
            role="alert"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mt-4 rounded-xl border border-red-400/20 bg-red-500/10 px-4 py-3 text-center text-sm text-red-200"
          >
            {shownError}
          </motion.p>
        )}
      </AnimatePresence>

      {/* fallback: capture="user" asks the phone to open its front camera; the gallery input has no capture */}
      <input ref={cameraInput} type="file" accept="image/*" capture="user" className="hidden" onChange={handle} />
      <input ref={galleryInput} type="file" accept="image/*" className="hidden" onChange={handle} />

      <div className="mx-auto mt-6 w-full max-w-sm space-y-3">
        {live ? (
          <>
            <Button onClick={shoot} disabled={count !== null} icon={<CameraIcon width={20} height={20} />}>
              {count !== null ? 'Smile!' : timer ? 'Capture in 3s' : 'Capture'}
            </Button>
            <div className={`grid gap-3 ${camera.canFlip ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {camera.canFlip && (
                <Button variant="glass" onClick={() => void camera.flip()} icon={<RetakeIcon width={18} height={18} />}>
                  Flip
                </Button>
              )}
              <Button
                variant="glass"
                onClick={() => {
                  stopCountdown()
                  camera.stop()
                }}
              >
                Cancel
              </Button>
            </div>
          </>
        ) : selfie ? (
          <>
            <Button onClick={onNext} disabled={processing}>
              Looks great — continue
            </Button>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="glass" onClick={openCamera} disabled={camera.starting} icon={<RetakeIcon width={18} height={18} />}>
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
            <Button onClick={openCamera} icon={<CameraIcon width={20} height={20} />} disabled={processing || camera.starting}>
              {camera.starting ? 'Starting camera…' : 'Take a selfie'}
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
