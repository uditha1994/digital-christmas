import { useEffect } from 'react'
import { fetchWishes } from '@/lib/api.ts'
import { getSocket } from '@/lib/socket.ts'
import { useWishStore } from '@/store/wishStore.ts'

/**
 * Tree display data flow:
 *  1. load every persisted wish (no spotlight — they're already on the tree)
 *  2. stream new wishes over the socket
 *  3. after any reconnect, re-fetch the list so missed wishes, edits and
 *     deletions all catch up
 */
export function useWishSync() {
  useEffect(() => {
    const socket = getSocket()
    const store = useWishStore.getState
    let cancelled = false

    const catchUp = async (initial: boolean) => {
      for (let attempt = 0; !cancelled; attempt++) {
        try {
          const list = await fetchWishes(0)
          if (initial) store().hydrate(list)
          else store().reconcile(list)
          return
        } catch {
          await new Promise((r) => setTimeout(r, Math.min(8000, 1000 * 2 ** attempt)))
        }
      }
    }

    const onConnect = () => {
      store().setConnection('online')
      socket.emit('display:join')
      // a fresh connection may have missed events while we were away
      if (store().lastSeq > 0 || store().wishes.size > 0) void catchUp(false)
    }
    const onDisconnect = () => store().setConnection('offline')

    void catchUp(true)
    socket.on('connect', onConnect)
    socket.on('disconnect', onDisconnect)
    socket.on('wish:created', (w) => store().receive(w))
    socket.on('wish:updated', (w) => store().update(w))
    socket.on('wish:sparkle', ({ id }) => store().sparkle(id))
    socket.on('wish:removed', ({ id }) => store().remove(id))
    if (socket.connected) onConnect()

    return () => {
      cancelled = true
      socket.off('connect', onConnect)
      socket.off('disconnect', onDisconnect)
      socket.off('wish:created')
      socket.off('wish:updated')
      socket.off('wish:sparkle')
      socket.off('wish:removed')
    }
  }, [])
}
