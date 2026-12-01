import { Link } from 'react-router'

/** Tiny chooser for whoever opens the bare URL. Guests normally arrive at /control via QR. */
export function Landing() {
  return (
    <main className="relative grid min-h-full place-items-center overflow-hidden px-6 py-16">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_50%_at_50%_100%,rgb(16_185_129/0.16),transparent_70%)]"
      />
      <div className="relative flex max-w-md flex-col items-center text-center">
        <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-mist">Christmas Party</p>
        <h1 className="mt-4 font-display text-6xl leading-none text-snow sm:text-7xl">
          The <span className="gold-text italic">Wish</span> Tree
        </h1>
        <div className="hairline mt-8 w-40" />
        <div className="mt-10 grid w-full gap-3 sm:grid-cols-2">
          <Link
            to="/control"
            className="rounded-2xl bg-gold px-6 py-4 font-semibold text-void transition hover:brightness-110"
          >
            Make a wish
          </Link>
          <Link
            to="/tree"
            className="glass rounded-2xl px-6 py-4 font-semibold text-snow transition hover:bg-white/10"
          >
            Open tree display
          </Link>
        </div>
      </div>
    </main>
  )
}
