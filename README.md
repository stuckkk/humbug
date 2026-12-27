# Humbug

Doppelkopf, Skat and Durak in the browser, against bots or with friends on a server you host.
The whole app looks like a print workshop: original woodcut cards, one ink per game, and tricks that
leave their imprint on the table.

| Game | Players | Starts with | Switches |
|---|---|---|---|
| Doppelkopf | 4 | House rules with nines | nines, second ♥10 wins, last-trick exception, catching Charlie, pigs, super pigs, poverty, redeal with five nines, Bock rounds, compulsory solo; preset "Tournament (DDV)" |
| Skat | 3 or 4 | Official rules (ISkO) | Kontra and Re, Ramsch, passing the skat, Bock rounds, Seeger-Fabian scoring; preset "Pub rules" |
| Durak | 2 to 6 | Throw-in (Podkidnoy) | passing on (Perevodnoy), neighbours only, bluffing (attack with cards that do not fit until someone calls "Humbug!"), 24/36/52 cards, first attack of five, the Durak defends first |

Bots come in two levels: *Relaxed* plays by rules of thumb, *Sharp* plays the unseen cards through
many times before it moves. Both see only what a person in their seat would be sent.
After each round you can go through it again card by card, with all hands open.
A session ends with a special edition of the newspaper "The Humbug": the winner in the headline, a title for
everyone and the news of the rounds, to be saved as an image.
German and English can be switched at any time. Background music in six styles (calm, jazz club, bossa nova, gypsy swing, lo-fi, film noir), five pieces each, can be switched on at the
table; the browser makes it up as it plays, so there are no sound files.

The rules in full, including the points where groups differ: [GAME_LOGIC.md](GAME_LOGIC.md).

## Run it

Requires Node.js 22 or newer.

```sh
npm install
npm run build
npm start            # http://localhost:8080
```

On startup the server prints its addresses on your network; friends on the same network open that
address. "Play" opens a table with bots already seated: deal at once, or send the invite link first,
or have friends scan the QR code beside it.
Whoever joins takes over a bot's seat.

After a new build, restart the server: it reads the list of files once at startup.

### Docker

```sh
docker compose up -d --build     # or: podman compose up -d --build
```

The compose file maps port 8080 and saves running games in a volume, so a restart does not end them.

### Playing over the internet

Put the server behind a reverse proxy with HTTPS that forwards WebSocket upgrades on `/ws`.
Caddy does that by itself:

```
cards.example.com {
    reverse_proxy localhost:8080
}
```

Set `TRUST_PROXY=1` so rate limits see the real client address. There are no accounts: whoever has
the link or code of a table can join it until the game starts.

### Settings (environment variables)

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | 8080 | HTTP and WebSocket port |
| `SNAPSHOT_FILE` | none | Save running games here on shutdown, restore them on start |
| `TRUST_PROXY` | 0 | 1: take the client address from `X-Forwarded-For` |
| `BOT_DELAY_MS` | 650 | Time a bot takes for a card, thinking included; bids are quicker |
| `TRICK_PAUSE_MS` | 1250 | Pause after a completed trick |
| `MAX_ROOMS` | 200 | Tables open at the same time |
| `ROOM_IDLE_MS` | 7200000 | Remove a table after this long with nobody connected |

A health check answers on `GET /healthz`.

## Develop

```sh
npm run dev:server   # game server on :8080, restarts on change
npm run dev          # Vite on :5173 with hot reload, proxies /ws to :8080
npm test             # rules, bot simulations, server, translations
npm run lint
npx tsx scripts/arena.ts skat 100    # Sharp against Relaxed
npx tsx scripts/titleStats.ts 100   # How often each title of the final sheet is given
npx tsx --tsconfig tsconfig.node.json scripts/cardPictures.tsx   # Draws the court cards of the Brush deck again
```

- `src/core`: cards, random numbers, trick rules and the `GameModule` interface every game implements
- `src/games/<game>`: rules, engine, view, bots and tests; no UI, no network
- `src/audio`: sound effects and music, all made in the browser: `themes/` holds the written pieces, `arrange.ts` turns
  them into whole arrangements, `compose.ts` makes up the calm music, `instruments.ts` plays the notes, `music.ts` schedules them
- `src/ui`: shared screens and table; what differs per game is in `src/ui/games`, the final sheet and its titles in `src/ui/final`
- `src/ui/cards/decks`: the card styles a player can choose; the pictures of the standard deck are Adrian Kennard's
  playing cards (https://www.me.uk/cards/, CC0)
- `src/network`, `server/src`: protocol, rooms, reconnects and bot timing; contains no game rules
