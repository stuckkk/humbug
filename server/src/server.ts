import { existsSync } from 'node:fs'
import { createServer, type IncomingMessage, type Server } from 'node:http'
import path from 'node:path'
import sirv from 'sirv'
import { WebSocketServer, type WebSocket } from 'ws'
import { isClientMessage, type ServerMessage } from '../../src/network/protocol'
import { RoomManager, type Connection, type RoomManagerOptions } from './roomManager'

const MAX_PAYLOAD_BYTES = 16 * 1024
const HEARTBEAT_MS = 30_000
/** Built files under /assets/ have a fingerprint in their name; everything else is checked for a newer version. */
const KEEP_ASSETS = 'public,max-age=31536000,immutable'

export interface GameServer {
  http: Server
  rooms: RoomManager
  close(): Promise<void>
}

export interface ServerOptions extends Partial<RoomManagerOptions> {
  staticDir?: string
  /** Behind a reverse proxy: take the client address from X-Forwarded-For. */
  trustProxy?: boolean
}

function clientAddress(req: IncomingMessage, trustProxy: boolean): string {
  const forwarded = req.headers['x-forwarded-for']
  if (trustProxy && typeof forwarded === 'string') return forwarded.split(',')[0].trim()
  return req.socket.remoteAddress ?? 'unknown'
}

/** HTTP (built frontend from dist/, health check) plus the game WebSocket on /ws. */
export function createGameServer(options: ServerOptions = {}): GameServer {
  const { staticDir = path.resolve(process.cwd(), 'dist'), trustProxy = false, ...roomOptions } = options
  const rooms = new RoomManager(roomOptions)
  // Without a build (`npm run dev:server`) there is nothing to serve; Vite does that then.
  const serveStatic = existsSync(staticDir)
    ? sirv(staticDir, {
        single: true,
        etag: true,
        maxAge: 0,
        setHeaders: (res, pathname) => {
          if (/^\/assets\/.+\.\w+$/.test(pathname)) res.setHeader('Cache-Control', KEEP_ASSETS)
        },
      })
    : null
  const http = createServer((req, res) => {
    if ((req.url ?? '').split('?')[0] === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain' })
      res.end('ok')
      return
    }
    if (serveStatic) return serveStatic(req, res)
    res.writeHead(404, { 'Content-Type': 'text/plain' })
    res.end('Frontend not built. Run `npm run build`, or use `npm run dev` during development.')
  })

  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: MAX_PAYLOAD_BYTES })

  // A phone that lost its network never says goodbye: drop connections that miss a ping.
  const alive = new WeakSet<WebSocket>()
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!alive.has(socket)) {
        socket.terminate()
        continue
      }
      alive.delete(socket)
      socket.ping()
    }
  }, HEARTBEAT_MS)
  heartbeat.unref()

  wss.on('connection', (socket, req) => {
    const conn: Connection = { roomId: null, memberId: null, address: clientAddress(req, trustProxy) }
    const fail = () => {
      const msg: ServerMessage = { type: 'error', code: 'MALFORMED_MESSAGE' }
      if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(msg))
    }
    alive.add(socket)
    socket.on('pong', () => alive.add(socket))
    socket.on('error', () => {})
    socket.on('message', raw => {
      // Whatever a client sends must never take the server down.
      try {
        const msg: unknown = JSON.parse(raw.toString())
        if (!isClientMessage(msg)) return fail()
        rooms.handle(socket, conn, msg)
      } catch (err) {
        console.error('message handling failed', err)
        fail()
      }
    })
    socket.on('close', () => rooms.detach(socket, conn))
  })

  return {
    http,
    rooms,
    close: () =>
      new Promise(resolve => {
        clearInterval(heartbeat)
        rooms.close()
        for (const socket of wss.clients) socket.terminate()
        wss.close(() => http.close(() => resolve()))
      }),
  }
}
