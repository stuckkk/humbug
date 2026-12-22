import { randomBytes, randomInt } from 'node:crypto'
import { networkInterfaces } from 'node:os'
import type { WebSocket } from 'ws'
import type { BaseState, BotLevel } from '../../src/core/game'
import type { GameId } from '../../src/core/ids'
import { gameOf, type AnyView } from '../../src/games/registry'
import type { ClientMessage, RoomInfo, ServerError, ServerMessage } from '../../src/network/protocol'
import { nextBot, type BotPacing } from './botDriver'
import { CreationLimiter } from './creationLimiter'

interface Member {
  id: string
  token: string
  name: string
  bot: BotLevel | null
  socket: WebSocket | null
  /** The browser tab that holds this seat. */
  tabId: string
}

interface Room {
  id: string
  hostId: string
  members: Member[]
  gameId: GameId
  options: unknown
  state: BaseState | null
  botTimer: ReturnType<typeof setTimeout> | null
  lastActivity: number
}

/** What a room looks like on disk (no sockets, no timers). */
export type RoomSnapshot = Omit<Room, 'botTimer' | 'members'> & { members: Omit<Member, 'socket'>[] }

export interface Connection {
  roomId: string | null
  memberId: string | null
  /** Network address, for the room-creation limit. */
  address: string
}

export interface RoomManagerOptions extends BotPacing {
  /** Rooms nobody is connected to are removed after this long. */
  idleTimeoutMs: number
  maxRooms: number
}

export const DEFAULT_ROOM_OPTIONS: RoomManagerOptions = {
  botDelayMs: 650,
  trickPauseMs: 1250,
  idleTimeoutMs: 2 * 60 * 60 * 1000,
  maxRooms: 200,
}

const BOT_NAMES = ['Grete', 'Hannes', 'Olga', 'Fjodor', 'Lotte', 'Kuno', 'Vera', 'Anton', 'Ilse', 'Boris', 'Trude', 'Emil']
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'

function send(socket: WebSocket | null, msg: ServerMessage): void {
  if (socket && socket.readyState === socket.OPEN) socket.send(JSON.stringify(msg))
}

function lanHost(): string | null {
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list ?? []) if (net.family === 'IPv4' && !net.internal) return net.address
  }
  return null
}

function cleanTabId(raw: unknown): string {
  return typeof raw === 'string' ? raw.slice(0, 40) : ''
}

function cleanName(raw: unknown): string {
  const name = typeof raw === 'string' ? raw.replace(/\s+/g, ' ').trim().slice(0, 20) : ''
  return name || 'Gast'
}

export class RoomManager {
  private rooms = new Map<string, Room>()
  private options: RoomManagerOptions
  private limiter = new CreationLimiter()
  private sweeper: ReturnType<typeof setInterval>

  constructor(options: Partial<RoomManagerOptions> = {}) {
    this.options = { ...DEFAULT_ROOM_OPTIONS, ...options }
    this.sweeper = setInterval(() => this.sweep(), 60_000)
    this.sweeper.unref()
  }

  close(): void {
    clearInterval(this.sweeper)
    for (const room of this.rooms.values()) if (room.botTimer) clearTimeout(room.botTimer)
    this.rooms.clear()
  }

  get roomCount(): number {
    return this.rooms.size
  }

  snapshot(): RoomSnapshot[] {
    return [...this.rooms.values()].map(r => ({
      id: r.id,
      hostId: r.hostId,
      gameId: r.gameId,
      options: r.options,
      state: r.state,
      lastActivity: r.lastActivity,
      members: r.members.map(m => ({ id: m.id, token: m.token, name: m.name, bot: m.bot, tabId: m.tabId })),
    }))
  }

  /** Brings back rooms saved by snapshot(); everyone reconnects with their stored token. */
  restore(rooms: RoomSnapshot[]): void {
    for (const saved of rooms) {
      const room: Room = { ...saved, members: saved.members.map(m => ({ ...m, socket: null })), botTimer: null, lastActivity: Date.now() }
      this.rooms.set(room.id, room)
      this.scheduleBots(room)
    }
  }

  private sweep(): void {
    const now = Date.now()
    for (const room of this.rooms.values()) {
      const empty = room.members.every(m => !m.socket)
      if (empty && now - room.lastActivity > this.options.idleTimeoutMs) this.deleteRoom(room)
    }
  }

  private deleteRoom(room: Room): void {
    if (room.botTimer) clearTimeout(room.botTimer)
    this.rooms.delete(room.id)
  }

  private newRoomId(): string {
    for (;;) {
      let id = ''
      for (let i = 0; i < 5; i++) id += ROOM_ALPHABET[randomInt(ROOM_ALPHABET.length)]
      if (!this.rooms.has(id)) return id
    }
  }

  private roomInfo(room: Room): RoomInfo {
    return {
      id: room.id,
      hostId: room.hostId,
      game: room.gameId,
      started: !!room.state,
      options: room.options,
      seats: room.members.map(m => ({ id: m.id, name: m.name, bot: m.bot, connected: !!m.bot || !!m.socket })),
    }
  }

  private broadcast(room: Room): void {
    const info = this.roomInfo(room)
    const game = gameOf(room.gameId)
    room.members.forEach((m, i) => {
      if (!m.socket) return
      send(m.socket, { type: 'room', room: info })
      send(m.socket, { type: 'game', view: room.state ? (game.viewFor(room.state, i) as AnyView) : null })
    })
  }

  private uniqueName(room: Room, name: string): string {
    const taken = new Set(room.members.map(m => m.name))
    if (!taken.has(name)) return name
    for (let i = 2; ; i++) if (!taken.has(`${name} ${i}`)) return `${name} ${i}`
  }

  private addMember(room: Room, name: string, bot: BotLevel | null): Member {
    const member: Member = {
      id: randomBytes(6).toString('hex'),
      token: bot ? '' : randomBytes(18).toString('base64url'),
      name: this.uniqueName(room, name),
      bot,
      socket: null,
      tabId: '',
    }
    room.members.push(member)
    return member
  }

  private addBot(room: Room, level: BotLevel): void {
    const free = BOT_NAMES.filter(n => !room.members.some(m => m.name === n))
    this.addMember(room, free[randomInt(free.length)], level)
  }

  private fillWithBots(room: Room, seats: number, level: BotLevel): void {
    while (room.members.length < seats) this.addBot(room, level)
  }

  /** A seat for someone joining: a bot's once there are enough players, so the table keeps its size. */
  private seatGuest(room: Room, name: string): Member | null {
    const game = gameOf(room.gameId)
    const bot = room.members.length >= game.minSeats ? room.members.findLastIndex(m => m.bot) : -1
    if (bot < 0) return room.members.length < game.maxSeats ? this.addMember(room, name, null) : null
    room.members.splice(bot, 1)
    const member = this.addMember(room, name, null)
    room.members.splice(bot, 0, room.members.pop()!)
    return member
  }

  private start(room: Room): void {
    // Random seating.
    for (let i = room.members.length - 1; i > 0; i--) {
      const j = randomInt(i + 1)
      ;[room.members[i], room.members[j]] = [room.members[j], room.members[i]]
    }
    const game = gameOf(room.gameId)
    const seats = room.members.length
    room.options = game.normalizeOptions(room.options, seats)
    room.state = game.create(seats, room.options, randomInt(2 ** 31))
  }

  private attach(room: Room, member: Member, socket: WebSocket, conn: Connection, tabId: unknown): void {
    member.tabId = cleanTabId(tabId)
    if (member.socket && member.socket !== socket) {
      // The same seat opened again in the same tab (a reload): the newer connection wins.
      send(member.socket, { type: 'left' })
      member.socket.close()
    }
    member.socket = socket
    conn.roomId = room.id
    conn.memberId = member.id
    send(socket, { type: 'joined', roomId: room.id, token: member.token, seatId: member.id, lanHost: lanHost() })
  }

  handle(socket: WebSocket, conn: Connection, msg: ClientMessage): void {
    const fail = (code: ServerError) => send(socket, { type: 'error', code })

    if (msg.type === 'create' || msg.type === 'join' || msg.type === 'rejoin') {
      if (conn.roomId) this.detach(socket, conn, true)
    }

    switch (msg.type) {
      case 'create': {
        if (this.rooms.size >= this.options.maxRooms) return fail('SERVER_FULL')
        if (!this.limiter.allow(conn.address)) return fail('TOO_MANY_ROOMS')
        const room: Room = {
          id: this.newRoomId(),
          hostId: '',
          members: [],
          gameId: msg.game,
          options: gameOf(msg.game).normalizeOptions(msg.options ?? {}),
          state: null,
          botTimer: null,
          lastActivity: Date.now(),
        }
        this.rooms.set(room.id, room)
        const member = this.addMember(room, cleanName(msg.name), null)
        room.hostId = member.id
        if (msg.bots) {
          const game = gameOf(msg.game)
          this.fillWithBots(room, Math.min(game.maxSeats, Math.max(game.minSeats, msg.bots.seats)), msg.bots.level)
          room.options = game.normalizeOptions(msg.options ?? {}, room.members.length)
        }
        this.attach(room, member, socket, conn, msg.tabId)
        return this.broadcast(room)
      }
      case 'join': {
        const room = this.rooms.get(msg.roomId.toUpperCase().trim())
        if (!room) return fail('NO_SUCH_ROOM')
        if (room.state) return fail('GAME_STARTED')
        const member = this.seatGuest(room, cleanName(msg.name))
        if (!member) return fail('ROOM_FULL')
        this.attach(room, member, socket, conn, msg.tabId)
        room.lastActivity = Date.now()
        return this.broadcast(room)
      }
      case 'rejoin': {
        const room = this.rooms.get(msg.roomId)
        if (!room) return fail('NO_SUCH_ROOM')
        const member = room.members.find(m => !m.bot && m.token === msg.token)
        if (!member) return fail('BAD_TOKEN')
        // Another tab of the same browser knows the token too; it must not push the player out.
        if (member.socket && member.socket !== socket && member.tabId !== cleanTabId(msg.tabId)) return fail('SEAT_IN_USE')
        this.attach(room, member, socket, conn, msg.tabId)
        room.lastActivity = Date.now()
        this.broadcast(room)
        // The game stood still while nobody was here.
        if (!room.botTimer) this.scheduleBots(room)
        return
      }
    }

    const room = conn.roomId ? this.rooms.get(conn.roomId) : undefined
    const me = room?.members.find(m => m.id === conn.memberId)
    if (!room || !me || me.socket !== socket) return fail('NOT_IN_ROOM')
    room.lastActivity = Date.now()
    const isHost = room.hostId === me.id

    switch (msg.type) {
      case 'setGame': {
        if (!isHost) return fail('HOST_ONLY')
        if (room.state) return fail('GAME_STARTED')
        const game = gameOf(msg.game)
        // Bots make room first; people are never thrown out by a change of game.
        while (room.members.length > game.maxSeats) {
          const bot = room.members.findLastIndex(m => m.bot)
          if (bot < 0) return fail('ROOM_FULL')
          room.members.splice(bot, 1)
        }
        room.gameId = msg.game
        const bots = room.members.filter(m => m.bot)
        if (bots.length) this.fillWithBots(room, game.minSeats, bots[bots.length - 1].bot!)
        room.options = game.normalizeOptions(msg.options ?? {}, room.members.length)
        return this.broadcast(room)
      }
      case 'setOptions': {
        if (!isHost) return fail('HOST_ONLY')
        if (room.state) return fail('GAME_STARTED')
        room.options = gameOf(room.gameId).normalizeOptions(msg.options, room.members.length)
        return this.broadcast(room)
      }
      case 'addBot': {
        if (!isHost) return fail('HOST_ONLY')
        if (room.state) return fail('GAME_STARTED')
        if (room.members.length >= gameOf(room.gameId).maxSeats) return fail('ROOM_FULL')
        this.addBot(room, msg.level)
        return this.broadcast(room)
      }
      case 'setBotLevel': {
        if (!isHost) return fail('HOST_ONLY')
        const target = room.members.find(m => m.id === msg.seatId)
        if (!target?.bot) return fail('NO_SUCH_SEAT')
        target.bot = msg.level
        return this.broadcast(room)
      }
      case 'removeSeat': {
        if (!isHost) return fail('HOST_ONLY')
        if (room.state) return fail('GAME_STARTED')
        const target = room.members.find(m => m.id === msg.seatId)
        if (!target || target.id === me.id) return fail('NO_SUCH_SEAT')
        room.members = room.members.filter(m => m !== target)
        if (target.socket) send(target.socket, { type: 'left' })
        return this.broadcast(room)
      }
      case 'start': {
        if (!isHost) return fail('HOST_ONLY')
        if (room.state) return fail('NOT_NOW')
        if (room.members.length < gameOf(room.gameId).minSeats) return fail('NEED_MORE_PLAYERS')
        this.start(room)
        this.broadcast(room)
        return this.scheduleBots(room)
      }
      case 'newGame': {
        if (!isHost) return fail('HOST_ONLY')
        if (room.state?.phase !== 'gameOver') return fail('NOT_NOW')
        room.state = null
        // Seats that lost their player mid-game stay as bots; empty human seats are freed.
        room.members = room.members.filter(m => m.bot || m.socket)
        return this.broadcast(room)
      }
      case 'replaceWithBot': {
        if (!isHost) return fail('HOST_ONLY')
        const target = room.members.find(m => m.id === msg.seatId)
        if (!room.state || !target || target.bot || target.id === me.id) return fail('NO_SUCH_SEAT')
        if (target.socket) return fail('STILL_CONNECTED')
        target.bot = 'sharp'
        target.token = ''
        this.broadcast(room)
        return this.scheduleBots(room)
      }
      case 'action': {
        if (!room.state) return fail('NOT_NOW')
        const result = gameOf(room.gameId).apply(room.state, room.members.indexOf(me), msg.action)
        if (!result.ok) return fail(result.error as ServerError)
        room.state = result.state
        this.broadcast(room)
        return this.scheduleBots(room)
      }
      case 'leave':
        return this.detach(socket, conn, true)
      default:
        return fail('MALFORMED_MESSAGE')
    }
  }

  /** A socket went away. `explicit`: the player chose to leave (rather than losing the connection). */
  detach(socket: WebSocket, conn: Connection, explicit = false): void {
    const room = conn.roomId ? this.rooms.get(conn.roomId) : undefined
    conn.roomId = null
    conn.memberId = null
    if (!room) return
    // Late close of a socket a reconnect already replaced: nothing to do.
    const member = room.members.find(m => m.socket === socket)
    if (!member) return
    member.socket = null
    if (explicit) {
      send(socket, { type: 'left' })
      // Leaving the lobby frees the seat; leaving a running game hands it to a bot.
      if (!room.state) room.members = room.members.filter(m => m !== member)
      else {
        member.bot = 'sharp'
        member.token = ''
      }
      if (!room.members.some(m => !m.bot)) return this.deleteRoom(room)
    }
    if (room.hostId === member.id) {
      // Keep the table manageable while the host is away.
      const people = room.members.filter(m => !m.bot && m !== member)
      const next = people.find(m => m.socket) ?? (explicit ? people[0] : undefined)
      if (next) room.hostId = next.id
    }
    this.broadcast(room)
    this.scheduleBots(room)
  }

  private scheduleBots(room: Room): void {
    if (room.botTimer) clearTimeout(room.botTimer)
    room.botTimer = null
    if (!room.state) return
    // Nobody is watching: the game waits until someone is back.
    if (!room.members.some(m => m.socket)) return
    const game = gameOf(room.gameId)
    const bot = nextBot(game, room.state, room.members.map(m => m.bot), this.options)
    if (!bot) return
    const { state } = room
    const start = performance.now()
    // Every change of the state comes back here and cancels the timer, so the move still fits when its time comes.
    const move = (action: { type: string } | null) => {
      room.botTimer = null
      if (room.state !== state || !this.rooms.has(room.id)) return
      const result = action ? game.apply(state, bot.seat, action) : null
      if (!result?.ok) {
        console.error(`${room.gameId} bot move rejected`, action, result)
        return
      }
      room.state = result.state
      this.broadcast(room)
      this.scheduleBots(room)
    }
    // Thinking happens during the pause, after everyone was sent the last move.
    room.botTimer = setTimeout(() => {
      const action = game.chooseBotAction(game.viewFor(state, bot.seat), bot.level, Math.random)
      room.botTimer = setTimeout(move, Math.max(0, bot.delay - (performance.now() - start)), action)
    }, 0)
  }
}
