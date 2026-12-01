import { io, type Socket } from 'socket.io-client'
import type { ClientToServerEvents, ServerToClientEvents } from '@shared/types.ts'

export type WishSocket = Socket<ServerToClientEvents, ClientToServerEvents>

let socket: WishSocket | null = null

/** One shared connection per tab; socket.io handles reconnection with backoff. */
export function getSocket(): WishSocket {
  if (!socket) {
    socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 800,
      reconnectionDelayMax: 6000,
    })
  }
  return socket
}
