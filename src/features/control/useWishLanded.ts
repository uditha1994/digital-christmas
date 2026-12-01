import { useEffect, useState } from 'react'
import { getSocket } from '@/lib/socket.ts'

/**
 * Listens for the tree display confirming it has shown this guest's wish.
 * Re-subscribes after reconnects; falls back to "landed" after a grace period
 * so a guest is never left waiting if no display is currently open.
 */
export function useWishLanded(id: string | null) {
  const [landed, setLanded] = useState(false)

  useEffect(() => {
    setLanded(false)
    if (!id) return
    const socket = getSocket()
    const watch = () => socket.emit('wish:watch', id)
    const onLanded = (p: { id: string }) => p.id === id && setLanded(true)
    socket.on('connect', watch)
    socket.on('wish:landed', onLanded)
    if (socket.connected) watch()
    const fallback = setTimeout(() => setLanded(true), 12_000)
    return () => {
      clearTimeout(fallback)
      socket.off('connect', watch)
      socket.off('wish:landed', onLanded)
    }
  }, [id])

  return landed
}
