import type { ComponentType } from 'react'
import type { CardStyle } from '../../../settings/clientSettings'
import { BrushBack, BrushFace } from './Brush'
import { ClubBack, ClubFace } from './Club'
import type { FaceProps } from './parts'
import { QuietBack, QuietFace } from './Quiet'
import { StandardBack, StandardFace } from './Standard'
import { StitchBack, StitchFace } from './Stitch'
import { BRUSH_PAPER } from './strokes'
import { WoodcutBack, WoodcutFace } from './Woodcut'

/** A way to draw all cards. Faces and backs are painted on a sheet of 100 × 150 in the colour `paper`. */
export interface Deck {
  paper: string
  Face: ComponentType<FaceProps>
  Back: ComponentType
}

export const DECKS: Record<CardStyle, Deck> = {
  woodcut: { paper: 'var(--paper)', Face: WoodcutFace, Back: WoodcutBack },
  standard: { paper: '#fff', Face: StandardFace, Back: StandardBack },
  brush: { paper: BRUSH_PAPER, Face: BrushFace, Back: BrushBack },
  quiet: { paper: '#fbfbf8', Face: QuietFace, Back: QuietBack },
  club: { paper: '#fffdf6', Face: ClubFace, Back: ClubBack },
  stitch: { paper: '#f1e8d6', Face: StitchFace, Back: StitchBack },
}
