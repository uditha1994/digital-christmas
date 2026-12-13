import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import QRCode from 'qrcode'
import { fetchConfig } from '@/lib/api.ts'
import { useWishStore } from '@/store/wishStore.ts'
import { SlideshowBadge } from './Slideshow.tsx'

const isLocal = (h: string) => h === 'localhost' || h === '127.0.0.1' || h === '[::1]'

/**
 * URL guests should open on their phones: the public tunnel address when the
 * party is online, else the LAN address when the display runs on localhost.
 */
async function resolveControlUrl(): Promise<string> {
  const { protocol, hostname, port } = window.location
  if (!isLocal(hostname)) return `${protocol}//${window.location.host}/control`
  try {
    const { lanAddresses, publicUrl } = await fetchConfig()
    if (publicUrl) return `${publicUrl}/control`
    if (lanAddresses[0]) return `${protocol}//${lanAddresses[0]}${port ? `:${port}` : ''}/control`
  } catch {
    /* fall through */
  }
  return `${window.location.origin}/control`
}

function useQr(enabled: boolean) {
  const [qr, setQr] = useState<{ svg: string; url: string } | null>(null)
  useEffect(() => {
    if (!enabled || qr) return
    void resolveControlUrl().then(async (url) => {
      const svg = await QRCode.toString(url, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#050505', light: '#00000000' } })
      setQr({ svg, url })
    })
  }, [enabled, qr])
  return qr
}

/**
 * Nearly invisible chrome for the big screen:
 *  F / double-click → fullscreen · Q → join QR code · cursor & hints auto-hide.
 *  S → wishes slideshow.
 *  /tree?qr=1 shows the QR from the start, /tree?slideshow=1 starts the slideshow.
 */
export function TreeHud() {
  const [showQr, setShowQr] = useState(() => new URLSearchParams(location.search).get('qr') === '1')
  const [active, setActive] = useState(false)
  const connection = useWishStore((s) => s.connection)
  const qr = useQr(showQr)

  useEffect(() => {
    if (new URLSearchParams(location.search).get('slideshow') === '1') useWishStore.getState().setSlideshow(true)
  }, [])

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>
    const wake = () => {
      setActive(true)
      document.body.style.cursor = ''
      clearTimeout(timer)
      timer = setTimeout(() => {
        setActive(false)
        if (!document.querySelector(':hover > canvas')) return
        document.body.style.cursor = 'none'
      }, 2600)
    }
    const toggleFs = () => {
      if (document.fullscreenElement) void document.exitFullscreen()
      else void document.documentElement.requestFullscreen?.().catch(() => {})
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'f' || e.key === 'F') toggleFs()
      if (e.key === 'q' || e.key === 'Q') setShowQr((v) => !v)
      if (e.key === 's' || e.key === 'S') {
        const store = useWishStore.getState()
        store.setSlideshow(!store.slideshow)
      }
      wake()
    }
    window.addEventListener('mousemove', wake)
    window.addEventListener('keydown', onKey)
    window.addEventListener('dblclick', toggleFs)
    return () => {
      clearTimeout(timer)
      document.body.style.cursor = ''
      window.removeEventListener('mousemove', wake)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('dblclick', toggleFs)
    }
  }, [])

  return (
    <>
      <SlideshowBadge visible={active} />

      {/* join QR */}
      <AnimatePresence>
        {showQr && qr && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            // bottom-right always: in the slideshow the card hangs higher up, so this corner is free
            className="glass fixed right-[3vmin] bottom-[3vmin] z-10 flex items-center gap-3 rounded-2xl p-2.5 pr-4"
          >
            <div className="rounded-xl bg-champagne p-2">
              <div className="h-[clamp(4.75rem,6.5vw,7rem)] w-[clamp(4.75rem,6.5vw,7rem)] [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: qr.svg }} />
            </div>
            <div className="max-w-[11rem]">
              <p className="font-display text-[clamp(1.05rem,1.35vw,1.6rem)] leading-tight text-snow">
                Scan to hang <span className="gold-text italic">your wish</span>
              </p>
              <p className="mt-1 break-all text-[10px] text-mist/70">{qr.url.replace(/^https?:\/\//, '')}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* offline indicator — only when it matters */}
      <AnimatePresence>
        {connection === 'offline' && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed top-[3vmin] right-[3vmin] z-10 flex items-center gap-2 rounded-full bg-black/50 px-3 py-1.5 text-xs text-mist backdrop-blur"
          >
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400" /> Reconnecting…
          </motion.div>
        )}
      </AnimatePresence>

      {/* hints appear only while the mouse is moving */}
      <AnimatePresence>
        {active && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed bottom-[3vmin] left-1/2 z-10 -translate-x-1/2 rounded-full bg-black/40 px-4 py-2 text-[11px] tracking-wide text-mist/80 backdrop-blur max-sm:hidden"
          >
            <kbd className="font-semibold text-snow">F</kbd> fullscreen · <kbd className="font-semibold text-snow">Q</kbd> join QR · <kbd className="font-semibold text-snow">S</kbd> slideshow · drag to rotate · tap a
            decoration to read its wish
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
