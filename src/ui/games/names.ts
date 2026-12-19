import type { TFunction } from 'i18next'
import { isSolo } from '../../games/doppelkopf/rules'
import type { DokoGame } from '../../games/doppelkopf/types'
import type { Declaration } from '../../games/skat/types'

export const dokoGameName = (t: TFunction, kind: DokoGame, silent = false): string =>
  isSolo(kind) ? t(`doko.solos.${kind}`) : t(`doko.kinds.${silent && kind === 'normal' ? 'silent' : kind}`)

export function skatGameName(t: TFunction, d: Declaration): string {
  const extra = d.ouvert ? 'ouvert' : d.schwarz ? 'schwarz' : d.schneider ? 'schneider' : null
  return [t(`skat.contracts.${d.contract}`), d.hand && t('skat.handMark'), extra && t(`skat.${extra}`)].filter(Boolean).join(' ')
}
