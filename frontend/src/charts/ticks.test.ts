import { expect, test } from 'vitest'
import { roundTicks } from './ticks'

test.each([
  [104_500, [0, 40_000, 80_000, 120_000]],
  [120_000, [0, 40_000, 80_000, 120_000]],
  [120_001, [0, 50_000, 100_000, 150_000]],
  [15_000, [0, 5_000, 10_000, 15_000]],
  [7_000, [0, 2_500, 5_000, 7_500]],
  [2_900_000, [0, 1_000_000, 2_000_000, 3_000_000]],
  [7, [0, 3, 6, 9]],
  [1, [0, 1, 2, 3]],
  [0, [0]],
])('the axis for a highest value of %i', (highest, ticks) => {
  expect(roundTicks(highest)).toEqual(ticks)
})
