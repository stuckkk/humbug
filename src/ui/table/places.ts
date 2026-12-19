import { createContext } from 'react'

export interface Place {
  /** Of the table, in percent. */
  left: number
  top: number
  /** Where this player's card lands, in card widths from the middle. */
  x: number
  y: number
}

const ME = { x: 0, y: 0.66 }
const PLACES: Record<number, Place[]> = {
  1: [{ left: 50, top: 0, x: 0, y: -0.66 }],
  2: [
    { left: 14, top: 0, x: -0.95, y: -0.34 },
    { left: 86, top: 0, x: 0.95, y: -0.34 },
  ],
  3: [
    { left: 0, top: 46, x: -1.12, y: 0 },
    { left: 50, top: 0, x: 0, y: -0.66 },
    { left: 100, top: 46, x: 1.12, y: 0 },
  ],
  4: [
    { left: 0, top: 50, x: -1, y: 0 },
    { left: 27, top: 0, x: -0.5, y: -0.6 },
    { left: 73, top: 0, x: 0.5, y: -0.6 },
    { left: 100, top: 50, x: 1, y: 0 },
  ],
  5: [
    { left: 0, top: 54, x: -1, y: 0 },
    { left: 16, top: 0, x: -0.8, y: -0.5 },
    { left: 50, top: 0, x: 0, y: -0.6 },
    { left: 84, top: 0, x: 0.8, y: -0.5 },
    { left: 100, top: 54, x: 1, y: 0 },
  ],
}

/** Places of the opponents, clockwise from the viewer's left. */
export const places = (opponents: number): Place[] => PLACES[opponents]

/** Direction of a seat as seen by the viewer. */
export function direction(seat: number, me: number, seats: number): { x: number; y: number } {
  const k = (seat - me + seats) % seats
  return k === 0 ? ME : PLACES[seats - 1][k - 1]
}

/** Room for the cards in the middle of the table. */
export const SizeContext = createContext({ width: 0, height: 0, narrow: false, low: false })
