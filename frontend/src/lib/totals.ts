import type { DealRow } from '../api-types'
import { stageOf } from './stages'

type Figures = Pick<DealRow, 'value' | 'probability'>

/** Number of deals, value and expected revenue. Rounded once, after adding up, with halves up, as in the backend. */
export function totals(deals: Figures[]) {
  let value = 0
  let weighted = 0
  for (const deal of deals) {
    value += deal.value
    weighted += deal.value * deal.probability
  }
  return { count: deals.length, value, expected: Math.floor((weighted + 50) / 100) }
}

export const openTotals = (deals: (Figures & Pick<DealRow, 'stage'>)[]) =>
  totals(deals.filter(deal => stageOf(deal.stage).open))
