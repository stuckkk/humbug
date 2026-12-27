import type { ComponentType } from 'react'
import type { CardStyle } from '../../../settings/clientSettings'
import { ClubBack, ClubFace } from './Club'
import { InkBack, InkFace } from './Ink'
import { INK_PAPER } from './inkColors'
import type { FaceProps } from './parts'
import { QuietBack, QuietFace } from './Quiet'
import { StitchBack, StitchFace } from './Stitch'
import { WINDOW_LEAD, WindowBack, WindowFace } from './Window'
import { WoodcutBack, WoodcutFace } from './Woodcut'

/** A way to draw all cards. Faces and backs are painted on a sheet of 100 × 150 in the colour `paper`. */
export interface Deck {
  paper: string
  Face: ComponentType<FaceProps>
  Back: ComponentType
}

export const DECKS: Record<CardStyle, Deck> = {
  woodcut: { paper: 'var(--paper)', Face: WoodcutFace, Back: WoodcutBack },
  window: { paper: WINDOW_LEAD, Face: WindowFace, Back: WindowBack },
  ink: { paper: INK_PAPER, Face: InkFace, Back: InkBack },
  quiet: { paper: '#fbfbf8', Face: QuietFace, Back: QuietBack },
  club: { paper: '#fffdf6', Face: ClubFace, Back: ClubBack },
  stitch: { paper: '#f1e8d6', Face: StitchFace, Back: StitchBack },
}
