const STEPS = [1, 2, 2.5, 4, 5, 10]

/** Four round figures for a chart's axis, from 0 to at least the highest value. Only 0 when there's nothing to show. */
export function roundTicks(highest: number) {
  if (highest <= 0) return [0]
  const size = 10 ** Math.floor(Math.log10(highest / 3))
  // Money is in whole dollars, so the steps are too.
  const step = Math.max(1, Math.ceil(STEPS.find(step => step * size * 3 >= highest)! * size))
  return [0, step, step * 2, step * 3]
}
