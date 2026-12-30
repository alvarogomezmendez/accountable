import type { DealRow } from '../api-types'
import { isoDate } from './format'
import { stageOf, STAGES, type Stage } from './stages'

/** Each stage's cards, from top to bottom. */
export function columnsOf(deals: DealRow[]) {
  const columns = Object.fromEntries(STAGES.map(({ id }) => [id, [] as DealRow[]])) as Record<Stage, DealRow[]>
  for (const deal of deals.toSorted((a, b) => a.position - b.position)) columns[deal.stage].push(deal)
  return columns
}

/** What a deal looks like at another stage, by the backend's rules, so the board can show it before it's saved. */
function atStage(deal: DealRow, stage: Stage, today: string): DealRow {
  if (stage === deal.stage) return deal
  const { open, probability } = stageOf(stage)
  const close_date = open ? (stageOf(deal.stage).open ? deal.close_date : null) : today
  return { ...deal, stage, probability, close_date, late: open && close_date !== null && close_date < today }
}

/**
 * Drops a card at a place in a column, counted without the card itself. Returns the deals as they'll be,
 * and the card it now comes before, or null at the end of the column.
 */
export function moveCard(deals: DealRow[], id: number, stage: Stage, place: number, today = isoDate()) {
  const columns = columnsOf(deals)
  const card = deals.find(deal => deal.id === id)!
  const left = columns[card.stage].filter(deal => deal.id !== id)
  const column = card.stage === stage ? left : columns[stage]
  const before = column[place]?.id ?? null
  const joined = column.toSpliced(place, 0, atStage(card, stage, today))
  const places = new Map([...left, ...joined].map(deal => [deal.id, deal]))
  for (const list of card.stage === stage ? [joined] : [left, joined]) {
    list.forEach((deal, position) => places.set(deal.id, { ...deal, position }))
  }
  return { deals: deals.map(deal => places.get(deal.id) ?? deal), before }
}
