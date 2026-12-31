import { expect, test } from 'vitest'
import type { DealRow } from '../api-types'
import { columnsOf, moveCard } from './board'
import type { Stage } from './stages'

const TODAY = '2026-06-17'

const card = (name: string, stage: Stage, position: number, more: Partial<DealRow> = {}): DealRow => ({
  id: name.charCodeAt(0),
  name,
  stage,
  position,
  value: 100,
  probability: 33,
  close_date: '2026-08-01',
  late: false,
  organization: null,
  contact: null,
  ...more,
})

// Listed out of order on purpose.
const deals = [
  card('C', 'new', 2),
  card('A', 'new', 0),
  card('X', 'proposal', 0),
  card('B', 'new', 1),
  card('Y', 'proposal', 1),
]
const id = (name: string) => name.charCodeAt(0)

function drop(name: string, stage: Stage, place: number, from = deals) {
  const { deals: after, before } = moveCard(from, id(name), stage, place, TODAY)
  const columns = columnsOf(after)
  for (const column of Object.values(columns))
    expect(column.map(deal => deal.position)).toEqual(column.map((_, i) => i))
  const names = (stage: Stage) => columns[stage].map(deal => deal.name).join('')
  return { names, before: before && String.fromCharCode(before), card: after.find(deal => deal.id === id(name))! }
}

test('columns are in order from the top', () => {
  const columns = columnsOf(deals)
  expect(columns.new.map(deal => deal.name)).toEqual(['A', 'B', 'C'])
  expect(columns.lost).toEqual([])
  expect(Object.keys(columns)).toEqual(['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'])
})

test.each([
  ['C', 0, 'CAB', 'A'],
  ['A', 1, 'BAC', 'C'],
  ['A', 2, 'BCA', null],
  ['B', 1, 'ABC', 'C'],
] as const)('%s dropped at place %i of its own column', (name, place, order, before) => {
  const result = drop(name, 'new', place)
  expect(result.names('new')).toBe(order)
  expect(result.before).toBe(before)
  expect(result.card).toMatchObject({ probability: 33, close_date: '2026-08-01' })
})

test.each([
  [0, 'BXY', 'X'],
  [1, 'XBY', 'Y'],
  [2, 'XYB', null],
] as const)('a card dropped at place %i of another column', (place, order, before) => {
  const result = drop('B', 'proposal', place)
  expect(result.names('proposal')).toBe(order)
  expect(result.names('new')).toBe('AC')
  expect(result.before).toBe(before)
  expect(result.card).toMatchObject({ stage: 'proposal', probability: 50, close_date: '2026-08-01' })
})

test('a card dropped in an empty column', () => {
  const result = drop('A', 'qualified', 0)
  expect(result.names('qualified')).toBe('A')
  expect(result.before).toBeNull()
})

test('the card shows what the backend will save', () => {
  expect(drop('A', 'won', 0).card).toMatchObject({ probability: 100, close_date: TODAY, late: false })
  expect(drop('A', 'lost', 0).card).toMatchObject({ probability: 0, close_date: TODAY })
  const late = [card('L', 'new', 0, { close_date: '2026-06-01', late: true })]
  expect(drop('L', 'negotiation', 0, late).card).toMatchObject({ close_date: '2026-06-01', late: true })
  const won = [card('W', 'won', 0, { close_date: '2026-06-01', probability: 100 })]
  expect(drop('W', 'new', 0, won).card).toMatchObject({ probability: 10, close_date: null, late: false })
  expect(drop('W', 'lost', 0, won).card).toMatchObject({ close_date: TODAY })
})
