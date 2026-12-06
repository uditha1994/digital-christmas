import type { Server as HttpServer } from 'node:http'
import { Server } from 'socket.io'
import type { ClientToServerEvents, ServerToClientEvents, Wish } from '../shared/types.ts'
import { isUuid } from './validation.ts'

type IO = Server<ClientToServerEvents, ServerToClientEvents>
let io: IO | null = null

const DISPLAYS = 'displays'

/** Recently landed wishes, so a phone that subscribes late still gets its confirmation. */
const landed = new Set<string>()
function rememberLanded(id: string) {
  landed.add(id)
  if (landed.size > 500) landed.delete(landed.values().next().value!)
}

function broadcastPresence() {
  if (!io) return
  const displays = io.sockets.adapter.rooms.get(DISPLAYS)?.size ?? 0
  io.emit('presence', { displays })
}

export function attachRealtime(server: HttpServer) {
  io = new Server(server, {
    // generous timeouts: phones on party Wi-Fi drop and recover constantly
    pingInterval: 20_000,
    pingTimeout: 25_000,
    connectionStateRecovery: { maxDisconnectionDuration: 2 * 60_000 },
    maxHttpBufferSize: 16 * 1024,
  })

  io.on('connection', (socket) => {
    socket.on('display:join', () => {
      socket.join(DISPLAYS)
      broadcastPresence()
    })

    // a guest's phone listens for its own wish landing on the tree
    socket.on('wish:watch', (id) => {
      if (!isUuid(id)) return
      socket.join(`wish:${id}`)
      if (landed.has(id)) socket.emit('wish:landed', { id })
    })

    // a tree display reports that it has rendered a wish
    socket.on('wish:landed', (id) => {
      if (!isUuid(id) || !socket.rooms.has(DISPLAYS)) return
      rememberLanded(id)
      io!.to(`wish:${id}`).emit('wish:landed', { id })
    })

    socket.on('disconnect', broadcastPresence)
  })
  return io
}

export function emitWishCreated(wish: Wish) {
  io?.emit('wish:created', wish)
}

export function emitWishRemoved(id: string) {
  io?.emit('wish:removed', { id })
}

export function emitWishSparkle(id: string) {
  io?.to(DISPLAYS).emit('wish:sparkle', { id })
}

export function emitWishUpdated(wish: Wish) {
  io?.emit('wish:updated', wish)
}
