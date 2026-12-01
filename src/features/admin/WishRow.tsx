import { useState } from 'react'
import { DECORATION_KINDS, DECORATION_LABELS, NAME_MAX_LENGTH, WISH_MAX_LENGTH, type DecorationKind } from '@shared/constants.ts'
import type { Wish } from '@shared/types.ts'
import { deleteWish, updateWish } from './adminApi.ts'

type Mode = 'view' | 'edit' | 'confirm-delete'

const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', month: 'short', day: 'numeric' })

interface Props {
  wish: Wish
  adminKey: string
  onSaved: (wish: Wish) => void
  onDeleted: (id: string) => void
  onUnauthorized: () => void
}

export function WishRow({ wish, adminKey, onSaved, onDeleted, onUnauthorized }: Props) {
  const [mode, setMode] = useState<Mode>('view')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState(wish.name ?? '')
  const [message, setMessage] = useState(wish.message)
  const [decoration, setDecoration] = useState<DecorationKind>(wish.decoration)

  const startEdit = () => {
    setName(wish.name ?? '')
    setMessage(wish.message)
    setDecoration(wish.decoration)
    setError('')
    setMode('edit')
  }

  const run = async (action: () => Promise<void>) => {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      const status = (err as { status?: number }).status
      if (status === 401) return onUnauthorized()
      if (status === 404) return onDeleted(wish.id) // someone else already removed it
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const save = () =>
    run(async () => {
      onSaved(await updateWish(adminKey, wish.id, { name, message, decoration }))
      setMode('view')
    })

  const remove = () => run(async () => {
    await deleteWish(adminKey, wish.id)
    onDeleted(wish.id)
  })

  const messageLength = [...message.trim()].length
  const canSave = messageLength > 0 && messageLength <= WISH_MAX_LENGTH && !busy

  return (
    <li className="glass flex gap-4 rounded-2xl p-4">
      <a href={wish.photoUrl} target="_blank" rel="noreferrer" className="shrink-0" aria-label="Open full photo">
        <img
          src={wish.thumbUrl}
          alt=""
          loading="lazy"
          className="size-20 rounded-xl object-cover ring-1 ring-gold/30 sm:size-24"
        />
      </a>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs text-mist">
          <span className="font-mono text-gold/80">#{wish.seq}</span>
          <span>{time.format(new Date(wish.createdAt))}</span>
          {mode !== 'edit' && <span className="rounded-full bg-white/5 px-2 py-0.5">{DECORATION_LABELS[wish.decoration]}</span>}
        </div>

        {mode === 'edit' ? (
          <form
            className="flex flex-col gap-3"
            onSubmit={(e) => {
              e.preventDefault()
              if (canSave) void save()
            }}
          >
            <label className="flex flex-col gap-1 text-xs text-mist">
              Name
              <input
                value={name}
                maxLength={NAME_MAX_LENGTH}
                onChange={(e) => setName(e.target.value)}
                placeholder="Anonymous"
                className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-snow outline-none focus:border-gold/60"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-mist">
              <span className="flex justify-between">
                Wish
                <span className={messageLength > WISH_MAX_LENGTH ? 'text-red-400' : ''}>
                  {messageLength}/{WISH_MAX_LENGTH}
                </span>
              </span>
              <textarea
                value={message}
                rows={3}
                onChange={(e) => setMessage(e.target.value)}
                className="resize-y rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-snow outline-none focus:border-gold/60"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-mist">
              Decoration
              <select
                value={decoration}
                onChange={(e) => setDecoration(e.target.value as DecorationKind)}
                className="rounded-lg border border-white/10 bg-black/40 px-3 py-2 text-sm text-snow outline-none focus:border-gold/60"
              >
                {DECORATION_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {DECORATION_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex gap-2">
              <button type="submit" disabled={!canSave} className="rounded-lg bg-gold px-4 py-2 text-sm font-semibold text-void disabled:opacity-40">
                {busy ? 'Saving…' : 'Save'}
              </button>
              <button type="button" onClick={() => setMode('view')} className="rounded-lg px-4 py-2 text-sm text-mist hover:text-snow">
                Cancel
              </button>
            </div>
          </form>
        ) : (
          <>
            <p className="font-display text-xl leading-snug text-snow">“{wish.message}”</p>
            <p className="text-sm text-champagne/80">— {wish.name ?? 'Anonymous'}</p>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              {mode === 'confirm-delete' ? (
                <>
                  <span className="text-sm text-red-300">Remove from every screen?</span>
                  <button onClick={remove} disabled={busy} className="rounded-lg bg-red-500/90 px-3 py-1.5 text-sm font-semibold text-white disabled:opacity-50">
                    {busy ? 'Deleting…' : 'Delete'}
                  </button>
                  <button onClick={() => setMode('view')} className="rounded-lg px-3 py-1.5 text-sm text-mist hover:text-snow">
                    Keep
                  </button>
                </>
              ) : (
                <>
                  <button onClick={startEdit} className="rounded-lg border border-white/10 px-3 py-1.5 text-sm text-snow hover:bg-white/5">
                    Edit
                  </button>
                  <button onClick={() => setMode('confirm-delete')} className="rounded-lg border border-red-400/30 px-3 py-1.5 text-sm text-red-300 hover:bg-red-500/10">
                    Delete
                  </button>
                </>
              )}
            </div>
          </>
        )}
        {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
      </div>
    </li>
  )
}
