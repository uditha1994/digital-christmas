import { useCallback, useEffect, useRef, useState } from 'react'

export type Facing = 'user' | 'environment'

/**
 * Live in-page camera (getUserMedia). Browsers only allow it on https:// or
 * localhost; elsewhere `supported` is false and the caller falls back to the
 * native camera picker (<input capture>).
 */
export const liveCameraSupported = () =>
  typeof window !== 'undefined' && window.isSecureContext && !!navigator.mediaDevices?.getUserMedia

function describe(err: unknown): string {
  const name = (err as { name?: string })?.name
  if (name === 'NotAllowedError' || name === 'SecurityError')
    return 'Camera access was blocked. Allow the camera for this site, or choose a photo instead.'
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No camera found on this device. Choose a photo instead.'
  if (name === 'NotReadableError') return 'The camera is busy in another app. Close it and try again.'
  return 'Could not start the camera. Choose a photo instead.'
}

export function useLiveCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [facing, setFacing] = useState<Facing>('user')
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [canFlip, setCanFlip] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const current = useRef<MediaStream | null>(null)

  const stop = useCallback(() => {
    current.current?.getTracks().forEach((t) => t.stop())
    current.current = null
    setStream(null)
  }, [])

  const start = useCallback(
    async (want: Facing = facing) => {
      setStarting(true)
      setError(null)
      try {
        const next = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: want, width: { ideal: 1440 }, height: { ideal: 1440 } },
        })
        current.current?.getTracks().forEach((t) => t.stop())
        current.current = next
        setFacing(want)
        setStream(next)
        const devices = await navigator.mediaDevices.enumerateDevices().catch(() => [])
        setCanFlip(devices.filter((d) => d.kind === 'videoinput').length > 1)
      } catch (err) {
        setError(describe(err))
      } finally {
        setStarting(false)
      }
    },
    [facing],
  )

  const flip = useCallback(() => start(facing === 'user' ? 'environment' : 'user'), [facing, start])

  // attach the stream to the <video> — it may mount after the stream starts (exit animations)
  const attach = (v: HTMLVideoElement | null, s: MediaStream | null) => {
    if (!v || !s || v.srcObject === s) return
    v.srcObject = s
    void v.play().catch(() => {})
  }
  const videoRef = useCallback((el: HTMLVideoElement | null) => {
    video.current = el
    attach(el, current.current)
  }, [])
  useEffect(() => attach(video.current, stream), [stream])

  // never leave the camera light on
  useEffect(() => stop, [stop])

  /** Grabs the current frame, cropped to the on-screen 4:5 frame (mirrored like the preview for selfies). */
  const capture = useCallback(async (): Promise<File | null> => {
    const v = video.current
    if (!v || !v.videoWidth) return null
    const vw = v.videoWidth
    const vh = v.videoHeight
    const aspect = 4 / 5
    const sw = vw / vh > aspect ? vh * aspect : vw
    const sh = vw / vh > aspect ? vh : vw / aspect
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(sw)
    canvas.height = Math.round(sh)
    const ctx = canvas.getContext('2d')!
    if (facing === 'user') {
      ctx.translate(canvas.width, 0)
      ctx.scale(-1, 1)
    }
    ctx.drawImage(v, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.92))
    if (!blob) return null
    stop()
    return new File([blob], 'selfie.jpg', { type: 'image/jpeg' })
  }, [facing, stop])

  return { video: videoRef, stream, facing, starting, error, canFlip, start, stop, flip, capture, clearError: () => setError(null) }
}
