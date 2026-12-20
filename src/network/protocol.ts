import type { BotLevel } from '../core/game'
import { GAME_IDS, type GameId } from '../core/ids'
import type { AnyAction, AnyView } from '../games/registry'

export interface SeatInfo {
  id: string
  name: string
  /** null for people. */
  bot: BotLevel | null
  connected: boolean
}

export interface RoomInfo {
  id: string
  hostId: string
  game: GameId
  started: boolean
  options: unknown
  /** In play order once the game has started (seat index = position here). */
  seats: SeatInfo[]
}

export type ClientMessage =
  // `bots` fills the table up to that many seats; the host still starts the game.
  // tabId identifies one browser tab, so a second tab of the same browser cannot take over a live seat.
  | { type: 'create'; name: string; game: GameId; options?: unknown; bots?: { level: BotLevel; seats: number }; tabId?: string }
  | { type: 'join'; roomId: string; name: string; tabId?: string }
  | { type: 'rejoin'; roomId: string; token: string; tabId?: string }
  | { type: 'setGame'; game: GameId; options?: unknown }
  | { type: 'setOptions'; options: unknown }
  | { type: 'addBot'; level: BotLevel }
  | { type: 'setBotLevel'; seatId: string; level: BotLevel }
  | { type: 'removeSeat'; seatId: string }
  | { type: 'start' }
  /** After a session: back to the lobby with the same table. */
  | { type: 'newGame' }
  | { type: 'replaceWithBot'; seatId: string }
  | { type: 'action'; action: AnyAction }
  | { type: 'leave' }

export const SERVER_ERRORS = [
  'MALFORMED_MESSAGE',
  'SERVER_FULL',
  'TOO_MANY_ROOMS',
  'NO_SUCH_ROOM',
  'GAME_STARTED',
  'ROOM_FULL',
  'BAD_TOKEN',
  'SEAT_IN_USE',
  'NOT_IN_ROOM',
  'HOST_ONLY',
  'NO_SUCH_SEAT',
  'NOT_NOW',
  'NEED_MORE_PLAYERS',
  'STILL_CONNECTED',
  // From the rules engines:
  'NOT_YOUR_TURN',
  'BAD_ACTION',
  'NO_SUCH_CARD',
  'MUST_FOLLOW_SUIT',
  'ALL_TRUMPS',
  'TOO_LATE',
  'BAD_BID',
  'NO_JACKS',
  'CANNOT_ADD',
  'CANNOT_BEAT',
  'CANNOT_PASS_ON',
  'CANNOT_CALL',
] as const
export type ServerError = (typeof SERVER_ERRORS)[number]

export type ServerMessage =
  /** lanHost: an address of the server on the local network, for invite links made on the server's own machine. */
  | { type: 'joined'; roomId: string; token: string; seatId: string; lanHost: string | null }
  | { type: 'room'; room: RoomInfo }
  | { type: 'game'; view: AnyView | null }
  | { type: 'left' }
  | { type: 'error'; code: ServerError }

const str = (v: unknown, max = 64) => typeof v === 'string' && v.length <= max
const optStr = (v: unknown) => v === undefined || str(v)
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object'
const isLevel = (v: unknown) => v === 'relaxed' || v === 'sharp'
const isGame = (v: unknown) => GAME_IDS.includes(v as GameId)

/** Shape check for anything a client sends; contents are checked again where they are used. */
export function isClientMessage(msg: unknown): msg is ClientMessage {
  if (!isObject(msg)) return false
  switch (msg.type) {
    case 'create':
      return (
        str(msg.name) &&
        isGame(msg.game) &&
        optStr(msg.tabId) &&
        (msg.options === undefined || isObject(msg.options)) &&
        (msg.bots === undefined || (isObject(msg.bots) && isLevel(msg.bots.level) && Number.isInteger(msg.bots.seats)))
      )
    case 'join':
      return str(msg.roomId) && str(msg.name) && optStr(msg.tabId)
    case 'rejoin':
      return str(msg.roomId) && str(msg.token) && optStr(msg.tabId)
    case 'setGame':
      return isGame(msg.game) && (msg.options === undefined || isObject(msg.options))
    case 'setOptions':
      return isObject(msg.options)
    case 'addBot':
      return isLevel(msg.level)
    case 'setBotLevel':
      return str(msg.seatId) && isLevel(msg.level)
    case 'removeSeat':
    case 'replaceWithBot':
      return str(msg.seatId)
    case 'action':
      return isObject(msg.action) && str(msg.action.type)
    case 'start':
    case 'newGame':
    case 'leave':
      return true
    default:
      return false
  }
}
