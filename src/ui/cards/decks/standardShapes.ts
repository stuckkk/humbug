import type { Rank, Suit } from '../../../core/cards'

/** Signs and letters of Adrian Kennard's playing cards (CC0, https://www.me.uk/cards/), 1000 units high. */
export const STANDARD_SIGN: Record<Suit, string> = {
  clubs: 'M30 150C35 385 85 400 130 500L-130 500C-85 400 -35 385 -30 150A10 10 0 0 0 -50 150A210 210 0 1 1 -124 -51A10 10 0 0 0 -110 -65A230 230 0 1 1 110 -65A10 10 0 0 0 124 -51A210 210 0 1 1 50 150A10 10 0 0 0 30 150Z',
  spades: 'M0 -500C100 -250 355 -100 355 185A150 150 0 0 1 55 185A10 10 0 0 0 35 185C35 385 85 400 130 500L-130 500C-85 400 -35 385 -35 185A10 10 0 0 0 -55 185A150 150 0 0 1 -355 185C-355 -100 -100 -250 0 -500Z',
  hearts: 'M0 -300C0 -400 100 -500 200 -500C300 -500 400 -400 400 -250C400 0 0 400 0 500C0 400 -400 0 -400 -250C-400 -400 -300 -500 -200 -500C-100 -500 0 -400 -0 -300Z',
  diamonds: 'M-400 0C-350 0 0 -450 0 -500C0 -450 350 0 400 0C350 0 0 450 0 500C0 450 -350 0 -400 0Z',
}

/** Drawn with a square pen; B and D for German cards are made to match. */
export const STANDARD_LETTER: Record<string, string> = {
  '2': 'M-225 -225C-245 -265 -200 -460 0 -460C 200 -460 225 -325 225 -225C225 -25 -225 160 -225 460L225 460L225 300',
  '3': 'M-250 -320L-250 -460L200 -460L-110 -80C-100 -90 -50 -120 0 -120C200 -120 250 0 250 150C250 350 170 460 -30 460C-230 460 -260 300 -260 300',
  '4': 'M50 460L250 460M150 460L150 -460L-300 175L-300 200L270 200',
  '5': 'M170 -460L-175 -460L-210 -115C-210 -115 -200 -200 0 -200C100 -200 255 -80 255 120C255 320 180 460 -20 460C-220 460 -255 285 -255 285',
  '6': 'M-250 100A250 250 0 0 1 250 100L250 210A250 250 0 0 1 -250 210L-250 -210A250 250 0 0 1 0 -460C150 -460 180 -400 200 -375',
  '7': 'M-265 -320L-265 -460L265 -460C135 -200 -90 100 -90 460',
  '8': 'M-1 -50A205 205 0 1 1 1 -50L-1 -50A255 255 0 1 0 1 -50Z',
  '9': 'M250 -100A250 250 0 0 1 -250 -100L-250 -210A250 250 0 0 1 250 -210L250 210A250 250 0 0 1 0 460C-150 460 -180 400 -200 375',
  '10': 'M-260 430L-260 -430M-50 0L-50 -310A150 150 0 0 1 250 -310L250 310A150 150 0 0 1 -50 310Z',
  J: 'M50 -460L250 -460M150 -460L150 250A100 100 0 0 1 -250 250L-250 220',
  Q: 'M-260 100C40 100 -40 460 260 460M-175 0L-175 -285A175 175 0 0 1 175 -285L175 285A175 175 0 0 1 -175 285Z',
  K: 'M-285 -460L-85 -460M-185 -460L-185 460M-285 460L-85 460M85 -460L285 -460M185 -440L-170 155M85 460L285 460M185 440L-10 -70',
  A: 'M-270 460L-110 460M-200 450L0 -460L200 450M110 460L270 460M-120 130L120 130',
  B: 'M-265 -460L40 -460A205 205 0 0 1 40 -50L-165 -50M40 -50A255 255 0 0 1 40 460L-265 460M-165 -460L-165 460',
  D: 'M-265 -460L-20 -460C180 -460 255 -290 255 0C255 290 180 460 -20 460L-265 460M-165 -460L-165 460',
}

/** Pips stand further out than in the other decks, as on printed cards. */
const [L, M, R] = [29.4, 50, 70.6]
const [TOP, HIGH, MID, LOW, END] = [27.7, 59.2, 75, 90.8, 122.3]
const corners: [number, number][] = [[L, TOP], [R, TOP], [L, END], [R, END]]
const sides: [number, number][] = [[L, HIGH], [R, HIGH], [L, LOW], [R, LOW]]
const waist: [number, number][] = [[L, MID], [R, MID]]
export const STANDARD_LAYOUT: Partial<Record<Rank, [number, number][]>> = {
  A: [[M, MID]],
  '2': [[M, TOP], [M, END]],
  '3': [[M, TOP], [M, MID], [M, END]],
  '4': corners,
  '5': [...corners, [M, MID]],
  '6': [...corners, ...waist],
  '7': [...corners, ...waist, [M, 51.4]],
  '8': [...corners, ...waist, [M, 51.4], [M, 98.6]],
  '9': [...corners, ...sides, [M, MID]],
  '10': [...corners, ...sides, [M, 43.5], [M, 106.5]],
}

/** Where a court picture sits on the card; cardPictures.tsx cuts it out of the printed one. */
export const COURT_BOX = { x: 18, y: 16, width: 64, height: 118 }
