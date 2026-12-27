# Game logic

The rules as implemented. This file is the source of truth: change it first, then the code in
`src/games/`. Section 5 lists every point where common rules differ and a choice had to be made.

References: DDV Turnier-Spielregeln (TSR, as of 21.02.2026) for Doppelkopf, Internationale
Skatordnung (ISkO) for Skat. There is no official rulebook for Durak.

## 1. Common to all games
- A session has a fixed number of rounds, set by the host. Seating is shuffled at the start.
- The first dealer is random; the deal then moves one seat clockwise, unless noted.
- After each round everyone confirms before the next deal; bots confirm at once.
- Once a round is over all its cards are open: everyone can look at the starting hands and go through
  the tricks (in Durak: the bouts, with the hands at the start of each) until the next deal.
- Highest total wins the session; equal totals share a place.
- For the final sheet every finished round keeps a few counts per player (caught foxes, bids, cards picked
  up). They only repeat what the open cards of that round show; the one exception is in 4.4.

## 2. Doppelkopf (4 seats, `src/games/doppelkopf/`)

### 2.1 Cards
48 cards: 9, 10, J, Q, K, A in four suits, each twice. Without nines: 40 cards. 240 points in all
(A 11, 10 10, K 4, Q 3, J 2, 9 0).

Trumps in the normal game, high to low: ♥10, ♣Q ♠Q ♥Q ♦Q, ♣J ♠J ♥J ♦J, ♦A ♦10 ♦K ♦9.
Plain suits: A 10 K 9 (♥ without the 10). Of two equal cards the first one played wins.

| Solo | Trumps |
|---|---|
| Suit solo | as normal, with that suit in place of diamonds |
| Queens / jacks solo | only the four queens / jacks (♣ ♠ ♥ ♦) |
| Fleischlos | none |

In queens, jacks and fleischlos the plain suits rank A 10 K Q J 9.

### 2.2 Finding the game
Everyone secretly declares "healthy" or one reservation. When all are in, the highest wins: solo,
throwing in (nines), poverty, wedding; at equal rank the seat closest to the dealer's left. Only the
winning reservation is named; of the others one only learns that they had one.

- **Normal game:** the holders of the ♣Q are Re, the others Kontra.
- **Wedding:** both ♣Q in one hand. The first other player to take a trick within the first three
  tricks becomes the partner. If nobody does, it goes on as a solo with normal trumps.
- **Silent solo:** holding both ♣Q and declaring healthy. Scored as a solo.
- **Poverty** (option): with at most three trumps. The player lays down three cards, including all
  trumps. The others, starting on their left, may take them; whoever does gives back any three
  cards and is their partner. These two are Re. Everyone learns how many trumps went back. If
  nobody takes them, the round is dealt again by the same dealer.
- **Throwing in** (option): with five or more nines the round is dealt again by the same dealer.

The seat left of the dealer leads, except in a compulsory solo, where the soloist leads.

### 2.3 Announcements
| Announcement | Minimum cards in hand (48 cards) |
|---|---|
| Re / Kontra | 11 |
| no 90 | 10 |
| no 60 | 9 |
| no 30 | 8 |
| schwarz (no tricks) | 7 |

- With 40 cards every number is two lower.
- Skipped steps are announced along with the higher one; they must still be allowed at that time.
- Re or Kontra as a reply to the other side is allowed with one card fewer than that side's
  announcement needed.
- In a wedding nothing can be announced until the partner is found; if that happens in trick 2 (3),
  all numbers drop by 1 (2).
- Announcing shows which side you are on.

### 2.4 Who wins
Re needs 121 points, Kontra 120. If only Kontra was announced, Re needs 120 and Kontra 121.
A side that announced no 90 / 60 / 30 / schwarz needs 151 / 181 / 211 / every trick instead. A side
that announced none of these wins against such an announcement with 90 / 60 / 30 points / one trick.
If both sides miss their own announced goal, nobody wins.

### 2.5 Points
For the winning side:
- 1 for winning; 1 each if a side stayed under 90, 60, 30, or took no trick
- 2 each for Re and Kontra announced; 1 for each further step announced by either side
- 1 each for reaching 120 against no 90, 90 against no 60, 60 against no 30, 30 against schwarz

If nobody wins, each side gets only the first line's "under" points it achieved and the last line.

Special points, in normal games, weddings with a partner and poverty (not in solos), netted between
the sides: winning as Kontra; a trick worth 40 or more (Doppelkopf); catching an opponent's ♦A
(fox); taking the last trick with a ♣J (Charlie); with `charlieCaught`, taking an opponent's ♣J in the
last trick (Charlie caught, once for each ♣J).

Every player of the better side gets the result, the others its negative. In a solo the soloist
counts three times, so every round adds up to zero.

### 2.6 Options
| Option | Default | Effect |
|---|---|---|
| `nines` | on | 48 cards; off: 40 |
| `secondTenWins` | on | The second ♥10 in a trick beats the first (only where ♥10 is trump) |
| `lastTrickFirstTen` | off | … except in the last trick |
| `pigs` (Schweinchen) | on | A player holding both ♦A at the first card has the two highest trumps. Only with normal trumps, not in announced solos. Shown when the first is played. They cannot be caught as foxes |
| `superPigs` | off | If there are pigs in play, a player holding both ♦9 ranks them above the pigs (needs nines) |
| `charlieCaught` | on | Taking an opponent's ♣J in the last trick is a special point (see 2.5) |
| `poverty` | on | see 2.2 |
| `throwNines` | off | see 2.2 (needs nines) |
| `bock` | off | After certain rounds the next four count double: a 120:120 result, a lost Re or Kontra announcement, or a trick of four plain hearts. Further triggers add four more rounds, never more than double |
| `mandatorySolo` | off | Everyone must play one solo per session. Their first solo counts as it, has priority and is led by the soloist, and the same dealer deals again. Once only as many rounds are left as solos are owed, the next player left of the dealer who owes one must play it |
| `rounds` | 8 | 1 to 48; at least 4 with `mandatorySolo` |

Preset "Tournament (DDV)": nines and compulsory solos on, everything else off, 24 rounds.

## 3. Skat (3 or 4 seats, `src/games/skat/`)

### 3.1 Cards and deal
32 cards, 7 to A; ten each and two in the skat; 120 points. With four seats the dealer sits out.

- **Suit game:** trumps ♣J ♠J ♥J ♦J, then A 10 K Q 9 8 7 of the suit.
- **Grand:** only the jacks are trumps.
- **Null:** no trumps; suits rank A K Q J 10 9 8 7.

### 3.2 Bidding
Forehand sits left of the dealer, then middlehand, then rearhand. Middlehand bids to forehand until
one passes; rearhand then bids to the survivor. Any higher valid bid may be named. If both others
pass without a bid, forehand may play at 18 or pass. If all pass, the round is dealt again by the
next dealer and does not count (or Ramsch, see options).

### 3.3 The game
The declarer takes the skat and puts two cards away, or plays Hand. Then they name the game.
- Suit and Grand, only with Hand: Schneider, Schwarz (includes Schneider), Ouvert (includes both).
- Null: plain, Hand, Ouvert, Hand Ouvert. Null cannot be chosen if its value is below the bid.

Forehand leads. The declarer needs 61 points including the skat. In Null they must not take a trick;
the round ends as soon as they do.

### 3.4 Value
Base value ♦ 9, ♥ 10, ♠ 11, ♣ 12, Grand 24, times the sum of: matadors (unbroken row of top trumps
from ♣J held or missing, skat included), 1 for the game, and 1 each for Hand, Schneider (loser has
30 or less), Schneider announced, Schwarz (loser has no trick), Schwarz announced, Ouvert.
Null 23, Null Hand 35, Null Ouvert 46, Null Hand Ouvert 59.

- The game is lost with 60 points or less, if an announced level is missed (which then counts as
  reached for the value), or if the value is below the bid (overbid). An overbid game counts as the
  lowest multiple of the base value that covers the bid.
- A won game scores its value for the declarer, a lost one minus twice its value.

### 3.5 Options
| Option | Default | Effect |
|---|---|---|
| `kontra` | off | A defender may say Kontra before playing their first card, the declarer then Re before playing their next card. Each doubles the game |
| `ramsch` | off | If all pass: trumps as in Grand, everyone for themselves, the skat goes to the last trick. Whoever takes the most points loses that many; tied players all do. A player without a trick doubles it. Taking every trick wins 120 instead |
| `passSkat` | off | Ramsch only: in turn everyone may swap with the skat (no jacks may be put away) or pass it on unseen, which doubles the result each time |
| `bock` | off | Doubles the next rounds (one for each seat) after a game lost with exactly 60 points, a game lost after Kontra, or a Grand Hand won |
| `seegerFabian` | off | Declarer +50 for a won and −50 for a lost game; each opponent gets +40 (three seats) or +30 (four seats, the dealer included) for a lost one |
| `rounds` | 9 | 1 to 48 |

Preset "Pub rules": Kontra, Ramsch with skat passing, and Bock on.

## 4. Durak (2 to 6 seats, `src/games/durak/`)

### 4.1 Deal
36 cards (6 to A), six each. The next card is turned up as trump and lies under the stock. If no
card is left, the last card dealt sets the trump and is shown. The holder of the lowest trump
attacks first; the seat to their left defends.

### 4.2 A bout
- The attacker plays one card. From then on every other player still in the game may add cards whose
  rank already lies on the table, at any time and in any order.
- At most six attack cards, and never more than the defender held at the start of the bout.
- The defender beats each card with a higher one of its suit, or with a trump (a trump only with a
  higher trump).
- When all cards are beaten and nobody adds another, the cards leave the game and the defender
  attacks next.
- The defender may instead take. The others may still add cards up to the limit. The defender then
  picks up everything and misses their attack; the seat after them attacks.
- Refilling to six: first the attacker, then the others clockwise, the defender last.

### 4.3 End
Once the stock is empty, whoever has no cards left is out. The last one holding cards is the Durak
and gets −1. If the last cards go at the same time, nobody is the Durak.

### 4.4 Bluffing (option)
- Whoever may add cards may also add one that is not allowed: its rank is not on the table, or only
  neighbours may add and they are not one. The limit on attack cards still holds. The first card of
  an attack and a card that passes it on are always allowed, so they are never bluffs.
- A card whose rank only lies there because of bluffs nobody has beaten yet is not allowed either: a
  second 9 on a bluffed 9 is a bluff too, whoever plays it. Once a bluff is beaten, its rank counts.
- Everyone else still in the game may call "Humbug!" on an added card while it lies there unbeaten.
  What counts is whether it was allowed at the moment it was played.
- **Caught:** the card goes back to the player's hand, and they cannot bluff again until the next
  deal. Cards that others added because of it stay, but can still be called.
- A card that went back may not be added again in this attack, unless its rank has come to lie there by
  right since. Otherwise a card resting on an open bluff could be played and called without end.
- **Wrong call:** the caller may not call again during this attack.
- Once a card is beaten, or the attack ends, it can no longer be called.
- Nobody is told that a card is a bluff, not even someone about to add another of its rank; so a player
  who was caught may still do that with another card. All calls and how they ended are public, also
  that a card only rested on another bluff. Everyone who could still bluff is asked before an attack
  ends, and a defender who picks up is asked again about each card added after that.
- Bluffs that nobody called stay secret, also after the round. Only when the whole session is over is it told
  how many each player got away with, without the cards.

### 4.5 Options
| Option | Default | Effect |
|---|---|---|
| `passing` (Perevodnoy) | off | While nothing has been beaten yet, the defender may add a card of the same rank and pass the whole attack on to the next player, if that player holds enough cards |
| `neighbours` | off | Only the two players next to the defender may add cards |
| `deck` | 36 | 24 (9 to A, up to four seats), 36 or 52 |
| `firstFive` | off | At most five attack cards until the first bout was beaten |
| `bluffing` | off | see 4.4 |
| `durakDefends` | off | The Durak defends first in the next round; otherwise the lowest trump attacks again |
| `rounds` | 5 | 1 to 30 |

Preset "Humbug (bluffing)": the defaults with bluffing on.

## 5. Choices to confirm
Points where groups differ. They work as described above and are easy to change.

1. **Doppelkopf reservations** are declared at the same time instead of in turn, and losing ones
   stay unnamed. This is faster and reveals slightly less than at a real table.
2. **"Under 90" with a failed announcement:** if Re announces no 60 and Kontra ends with 80 points,
   Kontra wins and the "under 90" point also counts for Kontra. This is the literal reading of TSR 7.2.2.
3. **Poverty:** foxes count as trumps for the limit of three.
4. **Pigs** count automatically and are only revealed when played. After a poverty exchange, what
   counts is who holds both ♦A when play starts.
5. **Bock triggers** differ from group to group; those in 2.6 and 3.5 are one common set.
6. **Ramsch:** the skat goes to the last trick, and tied losers all lose.
7. **Skat redeal:** the deal moves on when everyone passes, and the round is not counted.
8. **Durak throw-ins** are first come, first served; the attacker has no priority.
9. **Bluffing in Durak:** decided are who may call, that only the card goes back, that a card resting
   on an open bluff is a bluff too, and that a card that went back stays in hand for the rest of the attack
   unless its rank comes to fit. Still to confirm:
   the ban on bluffing lasts until the next deal, a wrong caller is out for this attack only, and the
   defender cannot bluff.
10. **Memory:** during a round the app shows only the last trick, but the data sent to a browser includes all cards
   already played face up, because bots use the same data.
11. **Open cards after the round:** everyone sees all hands, also those of a lost Null that ended early.
   Cards that were bluffs in Durak are not marked. Decided: how many bluffs of each player went unnoticed is
   told once, when the session is over (4.4).
