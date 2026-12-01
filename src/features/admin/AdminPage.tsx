import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import type { Wish } from '@shared/types.ts'
import { fetchWishes } from '@/lib/api.ts'
import { getSocket } from '@/lib/socket.ts'
import { checkKey, loadSavedKey, saveKey } from './adminApi.ts'
import { WishRow } from './WishRow.tsx'

/** Takes ?key=… from the URL once (then hides it), else the key saved for this tab. */
function initialKey() {
  const url = new URL(window.location.href)
  const fromUrl = url.searchParams.get('key')
  if (fromUrl) {
    url.searchParams.delete('key')
    window.history.replaceState(null, '', url)
    return fromUrl
  }
  return loadSavedKey()
}

export default function AdminPage() {
  const [key, setKey] = useState<string | null>(null)
  const [candidate] = useState(initialKey)

  useEffect(() => {
    document.title = 'Admin · Wish Tree'
  }, [])

  const logout = () => {
    saveKey(null)
    setKey(null)
  }

  return key ? <WishManager adminKey={key} onLogout={logout} /> : <KeyGate initial={candidate} onUnlock={setKey} />
}

function KeyGate({ initial, onUnlock }: { initial: string; onUnlock: (key: string) => void }) {
  const [value, setValue] = useState(initial)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (key: string) => {
    if (!key) return
    setBusy(true)
    setError('')
    try {
      await checkKey(key)
      saveKey(key)
      onUnlock(key)
    } catch (err) {
      setError((err as Error).message)
      saveKey(null)
    } finally {
      setBusy(false)
    }
  }

  // try a key that came from the URL or this tab's session without asking
  useEffect(() => {
    if (initial) void submit(initial)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <main className="grid min-h-full place-items-center px-4 py-16">
      <form
        className="glass flex w-full max-w-sm flex-col gap-4 rounded-3xl p-6"
        onSubmit={(e) => {
          e.preventDefault()
          void submit(value.trim())
        }}
      >
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.3em] text-mist">Wish Tree</p>
          <h1 className="mt-1 font-display text-4xl text-snow">Admin</h1>
        </div>
        <label className="flex flex-col gap-1.5 text-sm text-mist">
          Admin key
          <input
            type="password"
            autoComplete="current-password"
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="rounded-xl border border-white/10 bg-black/40 px-4 py-3 text-snow outline-none focus:border-gold/60"
          />
        </label>
        <p className="text-xs leading-relaxed text-mist/80">
          The key is printed in the server console when it starts, and saved in <code className="text-champagne">data/admin.key</code>.
        </p>
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
        <button type="submit" disabled={busy || !value.trim()} className="rounded-xl bg-gold px-4 py-3 font-semibold text-void disabled:opacity-40">
          {busy ? 'Checking…' : 'Unlock'}
        </button>
      </form>
    </main>
  )
}

function WishManager({ adminKey, onLogout }: { adminKey: string; onLogout: () => void }) {
  const [wishes, setWishes] = useState<Map<string, Wish>>(new Map())
  const [loaded, setLoaded] = useState(false)
  const [online, setOnline] = useState(true)
  const [query, setQuery] = useState('')

  useEffect(() => {
    const socket = getSocket()
    let cancelled = false
    const load = async () => {
      try {
        const list = await fetchWishes(0)
        if (!cancelled) setWishes(new Map(list.map((w) => [w.id, w])))
      } finally {
        if (!cancelled) setLoaded(true)
      }
    }
    const upsert = (w: Wish) => setWishes((m) => new Map(m).set(w.id, w))
    const drop = ({ id }: { id: string }) =>
      setWishes((m) => {
        const next = new Map(m)
        next.delete(id)
        return next
      })
    const onConnect = () => {
      setOnline(true)
      void load()
    }
    const onDisconnect = () => setOnline(false)

    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('wish:created', upsert)
    socket.on('wish:updated', upsert)
    socket.on('wish:removed', drop)
    void load()
    return () => {
      cancelled = true
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('wish:created', upsert)
      socket.off('wish:updated', upsert)
      socket.off('wish:removed', drop)
    }
  }, [])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return [...wishes.values()]
      .filter((w) => !q || w.message.toLowerCase().includes(q) || (w.name ?? '').toLowerCase().includes(q))
      .sort((a, b) => b.seq - a.seq)
  }, [wishes, query])

  const upsert = (w: Wish) => setWishes((m) => new Map(m).set(w.id, w))
  const drop = (id: string) =>
    setWishes((m) => {
      const next = new Map(m)
      next.delete(id)
      return next
    })

  return (
    <main className="mx-auto flex min-h-full w-full max-w-5xl flex-col gap-6 px-4 py-6 sm:py-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link to="/" className="text-[11px] font-semibold uppercase tracking-[0.3em] text-mist hover:text-snow">
            Wish Tree
          </Link>
          <h1 className="mt-1 font-display text-4xl text-snow sm:text-5xl">Admin</h1>
          <p className="mt-1 flex items-center gap-2 text-sm text-mist">
            <span className={`size-2 rounded-full ${online ? 'bg-emerald-glow' : 'bg-red-400'}`} />
            {online ? 'Live' : 'Reconnecting…'} · {wishes.size} {wishes.size === 1 ? 'wish' : 'wishes'} on the tree
          </p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search wishes or names"
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-snow outline-none focus:border-gold/60 sm:w-72"
          />
          <button onClick={onLogout} className="rounded-xl border border-white/10 px-4 py-2.5 text-sm text-mist hover:text-snow">
            Lock
          </button>
        </div>
      </header>

      {!loaded ? (
        <p className="text-mist">Loading wishes…</p>
      ) : visible.length === 0 ? (
        <p className="glass rounded-2xl p-8 text-center text-mist">{query ? 'No wishes match that search.' : 'No wishes yet.'}</p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {visible.map((w) => (
            <WishRow key={w.id} wish={w} adminKey={adminKey} onSaved={upsert} onDeleted={drop} onUnauthorized={onLogout} />
          ))}
        </ul>
      )}
    </main>
  )
}
