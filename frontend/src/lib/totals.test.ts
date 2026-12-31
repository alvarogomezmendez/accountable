import { expect, test } from 'vitest'
import { openTotals, totals } from './totals'

const deal = (value: number, probability: number) => ({ value, probability })

test('a column adds up its deals', () => {
  expect(totals([deal(1000, 10), deal(333, 25)])).toEqual({ count: 2, value: 1333, expected: 183 })
  expect(totals([])).toEqual({ count: 0, value: 0, expected: 0 })
  expect(totals([deal(500, 100), deal(70, 100)]).expected).toBe(570)
  expect(totals([deal(500, 0)]).expected).toBe(0)
})

// The same cases as the backend's test_halves_round_up, as a sum of value times probability.
test.each([
  [0, 0],
  [49, 0],
  [50, 1],
  [149, 1],
  [150, 2],
  [250, 3],
  [350, 4],
  [12_345_650, 123_457],
])('%i hundredths round to %i', (hundredths, dollars) => {
  expect(totals([deal(hundredths, 1)]).expected).toBe(dollars)
})

test('rounding happens once, after adding up', () => {
  expect(totals([deal(1, 50), deal(1, 50)]).expected).toBe(1)
})

test("the board's figures leave out won and lost deals", () => {
  const deals = [
    { ...deal(1000, 10), stage: 'new' as const },
    { ...deal(200, 75), stage: 'negotiation' as const },
    { ...deal(5000, 100), stage: 'won' as const },
    { ...deal(7000, 0), stage: 'lost' as const },
  ]
  expect(openTotals(deals)).toEqual({ count: 2, value: 1200, expected: 250 })
})
