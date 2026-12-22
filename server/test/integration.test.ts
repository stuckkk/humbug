import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { WebSocket } from 'ws'
import type { GameId } from '../../src/core/ids'
import { gameOf, type AnyView } from '../../src/games/registry'
import type { ClientMessage, RoomInfo, ServerMessage } from '../../src/network/protocol'
import { createGameServer, type GameServer } from '../src/server'

class Client {
  socket: WebSocket
  room: RoomInfo | null = null
  view: AnyView | null = null
  token = ''
  seatId = ''
  roomId = ''
  errors: string[] = []
  left = false
  private waiters: (() => void)[] = []

  constructor(url: string) {
    this.socket = new WebSocket(url)
    this.socket.on('message', raw => {
      const msg = JSON.parse(raw.toString()) as ServerMessage
      if (msg.type === 'joined') {
        this.token = msg.token
        this.seatId = msg.seatId
        this.roomId = msg.roomId
      } else if (msg.type === 'room') this.room = msg.room
      else if (msg.type === 'game') this.view = msg.view
      else if (msg.type === 'error') this.errors.push(msg.code)
      else if (msg.type === 'left') this.left = true
      this.waiters.splice(0).forEach(w => w())
    })
  }

  open(): Promise<void> {
    return new Promise(resolve => this.socket.once('open', () => resolve()))
  }

  send(msg: ClientMessage | Record<string, unknown>): void {
    this.socket.send(JSON.stringify(msg))
  }

  async until(cond: () => boolean, what = 'condition', ms = 20_000): Promise<void> {
    const deadline = Date.now() + ms
    while (!cond()) {
      if (Date.now() > deadline) throw new Error(`timed out waiting for ${what} (errors: ${this.errors.join()})`)
      await new Promise<void>(resolve => {
        const t = setTimeout(resolve, 100)
        this.waiters.push(() => {
          clearTimeout(t)
          resolve()
        })
      })
    }
  }

  /** Answers every view the way a bot would, until `stop`. */
  async playUntil(stop: () => boolean, what: string): Promise<void> {
    let answered: AnyView | null = null
    await this.until(() => {
      if (stop()) return true
      if (this.view && this.view !== answered) {
        answered = this.view
        const action = gameOf(this.view.game).chooseBotAction(this.view, 'relaxed', Math.random)
        if (action) this.send({ type: 'action', action })
      }
      return false
    }, what)
  }
}

describe('game server', () => {
  let server: GameServer
  let url: string
  const clients: Client[] = []

  async function connect(to = url): Promise<Client> {
    const c = new Client(to)
    clients.push(c)
    await c.open()
    return c
  }
  async function listen(): Promise<void> {
    server = createGameServer({ botDelayMs: 0, trickPauseMs: 0, staticDir: '/nonexistent' })
    await new Promise<void>(resolve => server.http.listen(0, resolve))
    url = `ws://localhost:${(server.http.address() as AddressInfo).port}/ws`
  }
  async function lobby(game: GameId, bots: number, options: object = {}): Promise<Client> {
    const host = await connect()
    host.send({ type: 'create', name: 'Ada', game, options, tabId: 'tab-ada' })
    await host.until(() => !!host.room, 'room')
    for (let i = 0; i < bots; i++) host.send({ type: 'addBot', level: 'relaxed' })
    await host.until(() => host.room!.seats.length === bots + 1, 'bots')
    return host
  }
  async function join(roomId: string, name: string): Promise<Client> {
    const c = await connect()
    c.send({ type: 'join', roomId, name, tabId: `tab-${name}` })
    await c.until(() => !!c.room || c.errors.length > 0, 'join')
    return c
  }

  beforeEach(listen)
  afterEach(async () => {
    clients.splice(0).forEach(c => c.socket.terminate())
    await server.close()
  })

  it.each([
    ['doppelkopf', 4, { rounds: 2 }],
    ['skat', 3, { rounds: 3 }],
    ['skat', 4, { rounds: 4, ramsch: true, passSkat: true, kontra: true }],
    ['durak', 5, { rounds: 2, passing: true }],
    ['durak', 4, { rounds: 2, bluffing: true, neighbours: true }],
  ] as const)('plays a whole %s session alone against %i seats of bots', async (game, seats, options) => {
    const c = await connect()
    c.send({ type: 'create', name: 'Ada', game, options, bots: { level: 'relaxed', seats } })
    await c.until(() => !!c.room, 'table')
    expect(c.room!.started).toBe(false)
    c.send({ type: 'start' })
    await c.until(() => !!c.view, 'game')
    expect(c.room).toMatchObject({ started: true, game })
    expect(c.room!.seats).toHaveLength(seats)
    expect(c.room!.seats[c.view!.seat].id).toBe(c.seatId)
    await c.playUntil(() => c.view?.phase === 'gameOver', 'the end')
    expect(c.view!.history).toHaveLength(options.rounds)
    // Where several may act at once, an answer to a slightly older view can come too late. In Durak
    // it can even name a card whose play was still on its way.
    const races = game === 'durak' ? ['NOT_NOW', 'CANNOT_ADD', 'CANNOT_CALL', 'CANNOT_BEAT', 'NOT_YOUR_TURN', 'NO_SUCH_CARD'] : ['NOT_NOW']
    expect(c.errors.filter(e => !races.includes(e))).toEqual([])
    c.send({ type: 'newGame' })
    await c.until(() => c.view === null, 'lobby')
    expect(c.room!.started).toBe(false)
  })

  it('lets two people and bots play together', async () => {
    const ada = await lobby('doppelkopf', 2, { rounds: 2 })
    const ben = await join(ada.roomId, 'Ben')
    ada.send({ type: 'start' })
    await Promise.all([ada, ben].map(c => c.until(() => !!c.view, 'game')))
    expect(ben.view!.seat).not.toBe(ada.view!.seat)
    const over = (c: Client) => () => c.view?.phase === 'gameOver'
    await Promise.all([ada.playUntil(over(ada), 'the end for Ada'), ben.playUntil(over(ben), 'the end for Ben')])
    expect(ada.view!.scores).toEqual(ben.view!.scores)
  })

  it('changes game, options and bots in the lobby, by the host only', async () => {
    const ada = await lobby('durak', 4)
    ada.send({ type: 'setOptions', options: { deck: 24, passing: true, rounds: 999 } })
    await ada.until(() => (ada.room!.options as { passing: boolean }).passing, 'options')
    // Five seats need more than 24 cards.
    expect(ada.room!.options).toMatchObject({ deck: 36, rounds: 30 })
    ada.send({ type: 'setGame', game: 'skat' })
    await ada.until(() => ada.room!.game === 'skat', 'skat')
    expect(ada.room!.seats).toHaveLength(4)
    const bot = ada.room!.seats.find(s => s.bot)!
    ada.send({ type: 'setBotLevel', seatId: bot.id, level: 'sharp' })
    ada.send({ type: 'removeSeat', seatId: ada.room!.seats.filter(s => s.bot)[1].id })
    await ada.until(() => ada.room!.seats.length === 3, 'fewer bots')
    expect(ada.room!.seats.find(s => s.id === bot.id)!.bot).toBe('sharp')

    const ben = await join(ada.roomId, 'Ada')
    expect(ben.room!.seats.map(s => s.name)).toContain('Ada 2')
    ben.send({ type: 'start' })
    await ben.until(() => ben.errors.length > 0, 'refusal')
    expect(ben.errors).toEqual(['HOST_ONLY'])
  })

  it('gives friends the seats of bots, and is full once only people sit there', async () => {
    const ada = await connect()
    ada.send({ type: 'create', name: 'Ada', game: 'skat', bots: { level: 'sharp', seats: 4 } })
    await ada.until(() => ada.room?.seats.length === 4, 'table')
    for (const name of ['Ben', 'Cem', 'Dua']) {
      const c = await join(ada.roomId, name)
      expect(c.room!.seats).toHaveLength(4)
      expect(c.room!.seats.map(s => s.name)).toContain(name)
    }
    const late = await join(ada.roomId, 'Eva')
    expect(late.errors).toEqual(['ROOM_FULL'])
  })

  it('brings options along and fills up with bots when the game changes', async () => {
    const ada = await lobby('skat', 2)
    ada.send({ type: 'setGame', game: 'doppelkopf', options: { rounds: 4, pigs: false } })
    await ada.until(() => ada.room!.game === 'doppelkopf', 'doppelkopf')
    expect(ada.room!.seats).toHaveLength(4)
    expect(ada.room!.options).toMatchObject({ rounds: 4, pigs: false })
  })

  it('needs enough players to start', async () => {
    const ada = await lobby('doppelkopf', 2)
    ada.send({ type: 'start' })
    await ada.until(() => ada.errors.length > 0, 'refusal')
    expect(ada.errors).toEqual(['NEED_MORE_PLAYERS'])
  })

  it('gives a seat back after a lost connection, but not to a second tab', async () => {
    const ada = await lobby('skat', 2)
    ada.send({ type: 'start' })
    await ada.until(() => !!ada.view, 'game')
    const second = await connect()
    second.send({ type: 'rejoin', roomId: ada.roomId, token: ada.token, tabId: 'other' })
    await second.until(() => second.errors.length > 0, 'refusal')
    expect(second.errors).toEqual(['SEAT_IN_USE'])
    const hand = (ada.view as { hand: unknown }).hand
    ada.socket.terminate()
    const back = await connect()
    back.send({ type: 'rejoin', roomId: ada.roomId, token: ada.token, tabId: 'tab-ada' })
    await back.until(() => !!back.view, 'the game again')
    expect(back.seatId).toBe(ada.seatId)
    expect((back.view as { hand: unknown }).hand).toEqual(hand)
  })

  it('moves the host role and hands seats to bots when people go', async () => {
    const ada = await lobby('skat', 1)
    const ben = await join(ada.roomId, 'Ben')
    ada.send({ type: 'start' })
    await ben.until(() => !!ben.view, 'game')
    ada.socket.terminate()
    await ben.until(() => ben.room!.hostId === ben.seatId, 'host role')
    ben.send({ type: 'replaceWithBot', seatId: ada.seatId })
    await ben.until(() => ben.room!.seats.every(s => s.connected), 'bot')
    await ben.playUntil(() => ben.view!.history.length > 0, 'a finished round')
    ben.send({ type: 'leave' })
    await ben.until(() => ben.left, 'goodbye')
    expect(server.rooms.roomCount).toBe(0)
  })

  it('turns a leaving player into a bot while others stay', async () => {
    const ada = await lobby('durak', 1)
    const ben = await join(ada.roomId, 'Ben')
    ada.send({ type: 'start' })
    await ben.until(() => !!ben.view, 'game')
    ada.send({ type: 'leave' })
    await ben.until(() => ben.room!.seats.find(s => s.id === ada.seatId)!.bot === 'sharp', 'bot')
    expect(ben.room!.hostId).toBe(ben.seatId)
  })

  it('survives a restart with a snapshot', async () => {
    const ada = await lobby('doppelkopf', 3)
    ada.send({ type: 'start' })
    await ada.until(() => !!ada.view, 'game')
    const saved = JSON.parse(JSON.stringify(server.rooms.snapshot()))
    ada.socket.terminate()
    await server.close()
    await listen()
    server.rooms.restore(saved)
    const back = await connect()
    back.send({ type: 'rejoin', roomId: ada.roomId, token: ada.token, tabId: 'tab-ada' })
    await back.playUntil(() => (back.view?.history.length ?? 0) > 0, 'a finished round')
  })

  it('shrugs off nonsense', async () => {
    const c = await connect()
    c.socket.send('not json')
    for (const m of [{ type: 'create', name: 'x', game: 'poker' }, { type: 'create', name: 'x', game: 'skat', bots: { level: 'god', seats: 3 } }, { type: 'action', action: 7 }, { type: 'start' }, []]) c.socket.send(JSON.stringify(m))
    await c.until(() => c.errors.length === 6, 'answers')
    c.send({ type: 'create', name: '', game: 'skat', options: { rounds: 'many', ramsch: 1 }, bots: { level: 'relaxed', seats: 99 } })
    c.send({ type: 'start' })
    await c.until(() => !!c.view, 'game')
    expect(c.room!.seats).toHaveLength(4)
    expect(c.room!.options).toMatchObject({ rounds: 9, ramsch: false })
    c.send({ type: 'action', action: { type: 'play', card: 5 } })
    c.send({ type: 'action', action: { type: 'declare', declaration: 1, discard: {} } })
    c.send({ type: 'action', action: { type: 'constructor' } })
    await c.until(() => c.errors.length === 9, 'refusals')
  })
})

describe('files', () => {
  it('has browsers check the page for a new version, but keep files with a fingerprint', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'humbug-'))
    mkdirSync(path.join(dir, 'assets'))
    writeFileSync(path.join(dir, 'index.html'), '<p>page</p>')
    writeFileSync(path.join(dir, 'assets', 'index-abc.js'), '1')
    const files = createGameServer({ staticDir: dir })
    try {
      await new Promise<void>(resolve => files.http.listen(0, resolve))
      const get = (at: string) => fetch(`http://localhost:${(files.http.address() as AddressInfo).port}${at}`)
      for (const at of ['/', '/?room=ABCDE', '/index.html']) expect((await get(at)).headers.get('cache-control')).toBe('public,max-age=0,must-revalidate')
      expect((await get('/assets/index-abc.js')).headers.get('cache-control')).toContain('immutable')
      expect((await get('/assets/index-old.js')).status).toBe(404)
    } finally {
      await files.close()
      rmSync(dir, { recursive: true })
    }
  })
})
