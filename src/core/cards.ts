export const SUITS = ['clubs', 'spades', 'hearts', 'diamonds'] as const
export type Suit = (typeof SUITS)[number]

/** Low to high in the plain (Durak) order. */
export const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'] as const
export type Rank = (typeof RANKS)[number]

export interface Card {
  /** Unique within a deck: suit, rank and, for double decks, which of the two copies. */
  id: string
  suit: Suit
  rank: Rank
}

const LETTER: Record<Suit, string> = { clubs: 'C', spades: 'S', hearts: 'H', diamonds: 'D' }

/** Makes one card; `copy` tells the two equal cards of a Doppelkopf deck apart. */
export function makeCard(suit: Suit, rank: Rank, copy?: 1 | 2): Card {
  return { id: `${LETTER[suit]}${rank}${copy ? `-${copy}` : ''}`, suit, rank }
}

/** Every card of a deck in a fixed order: the given ranks in all four suits, once or twice. */
export function buildDeck(ranks: readonly Rank[], copies: 1 | 2 = 1): Card[] {
  const deck: Card[] = []
  for (const suit of SUITS) {
    for (const rank of ranks) {
      if (copies === 1) deck.push(makeCard(suit, rank))
      else deck.push(makeCard(suit, rank, 1), makeCard(suit, rank, 2))
    }
  }
  return deck
}

/** "CQ", "H10", …: reads a card from its short code (tests and fixtures). */
export function cardOf(code: string): Card {
  const m = /^([CSHD])(10|[2-9JQKA])(?:-([12]))?$/.exec(code)
  if (!m) throw new Error(`not a card: ${code}`)
  const suit = SUITS.find(s => LETTER[s] === m[1])!
  return makeCard(suit, m[2] as Rank, m[3] ? (Number(m[3]) as 1 | 2) : undefined)
}

/** Card points ("Augen") in Skat and Doppelkopf. */
export function cardPoints(card: Card): number {
  switch (card.rank) {
    case 'A':
      return 11
    case '10':
      return 10
    case 'K':
      return 4
    case 'Q':
      return 3
    case 'J':
      return 2
    default:
      return 0
  }
}

export function sumPoints(cards: readonly Card[]): number {
  return cards.reduce((sum, c) => sum + cardPoints(c), 0)
}

export const same = (a: Card, b: Card): boolean => a.suit === b.suit && a.rank === b.rank
