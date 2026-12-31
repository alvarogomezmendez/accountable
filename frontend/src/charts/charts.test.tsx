import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ReactNode } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { aDashboard } from '../testing/records'
import { DealsWonBars } from './DealsWonBars'
import { Funnel } from './Funnel'
import { RevenueLine } from './RevenueLine'
import { StageBlocks } from './StageBlocks'

const WIDTH = 900

beforeEach(() => {
  // jsdom has no layout, and charts draw nothing without a size.
  vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(WIDTH)
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(236)
  // Less motion, so they're drawn at once.
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const { months: quiet, stages: noStages } = aDashboard()
const [won, wonThisMonth] = [
  { revenue: 104_500, deals: 1 },
  { revenue: 38_250, deals: 4 },
]
const months = quiet.map((month, index) => ({ ...month, ...(index === 0 && won), ...(index === 11 && wonThisMonth) }))

const rows = (table: string) =>
  within(screen.getByRole('table', { name: table }))
    .getAllByRole('row')
    .map(row => row.textContent)
const drawn = (text: string) => screen.queryAllByText(text, { selector: 'svg *' })
const pointAt = (chart: ReactNode, x: number) => {
  const { container } = render(chart)
  return userEvent.pointer({ target: container.querySelector('svg')!, coords: { clientX: x, clientY: 100 } })
}

test('revenue won is in a table too, with zero for months without any', () => {
  render(<RevenueLine months={months} />)
  const table = rows('Revenue won in each of the last 12 months')
  expect(table).toHaveLength(13)
  expect(table.slice(0, 3)).toEqual(['MonthRevenue won', 'July 2025$104,500', 'August 2025$0'])
  expect(table.at(-1)).toBe('June 2026$38,250')
})

test("the revenue line has round figures on its axis, and only this month's figure on the line", () => {
  render(<RevenueLine months={months} />)
  for (const text of ['$0', '$40K', '$80K', '$120K', 'Jul', 'Jun', '$38,250']) expect(drawn(text)).not.toHaveLength(0)
  expect(drawn('$104,500')).toHaveLength(0)
  const across = (text: string) => Number(drawn(text)[0]!.closest('text')!.getAttribute('x'))
  expect(across('$38,250')).toBeGreaterThan(across('May'))
})

test('without any revenue, the chart shows only zeros', () => {
  render(<RevenueLine months={quiet} />)
  // One on the axis, and one for this month.
  expect(screen.getAllByText(/^\$/, { selector: 'svg *' }).map(text => text.textContent)).toEqual(['$0', '$0'])
})

test('deals won are in a table too, and each bar has its number', () => {
  render(<DealsWonBars months={months} />)
  const table = rows('Deals won in each of the last 12 months')
  expect(table.slice(0, 3)).toEqual(['MonthDeals won', 'July 20251 deal', 'August 20250 deals'])
  expect(table.at(-1)).toBe('June 20264 deals')
  expect([drawn('1'), drawn('4'), drawn('0')].map(({ length }) => length)).toEqual([1, 1, 10])
})

test('pointing at a month shows its exact figure', async () => {
  await pointAt(<RevenueLine months={months} />, 60)
  expect((await screen.findByText('July 2025', { selector: 'p' })).parentElement).toHaveTextContent('July 2025$104,500')
  await pointAt(<DealsWonBars months={months} />, WIDTH - 10)
  expect((await screen.findByText('June 2026', { selector: 'p' })).parentElement).toHaveTextContent('June 20264 deals')
})

test('the funnel shows the value that reached each stage, from New to Won', () => {
  render(
    <Funnel
      stages={[
        { stage: 'new', value: 1_200_000 },
        { stage: 'qualified', value: 640_000 },
        { stage: 'proposal', value: 98_500 },
        { stage: 'negotiation', value: 900 },
        { stage: 'won', value: 0 },
      ]}
    />,
  )
  expect(screen.getAllByRole('listitem').map(item => item.textContent)).toEqual([
    '$1.2MNew',
    '$640KQualified',
    '$98.5KProposal',
    '$900Negotiation',
    '$0Won',
  ])
})

const blocks = () => within(screen.getByRole('region', { name: 'Open pipeline by stage' })).getAllByRole('link')
const shares = () => {
  const widths = blocks().map(block => Number(block.style.flexGrow))
  const total = widths.reduce((sum, width) => sum + width, 0)
  return widths.map(width => width / total)
}

test('each open stage is a block that opens the pipeline, as wide as its share of the value', () => {
  const figures = [
    { count: 1, value: 10_000, expected: 1_000 },
    { count: 2, value: 20_000, expected: 5_000 },
    { count: 0, value: 0, expected: 0 },
    { count: 3, value: 70_000, expected: 52_500 },
  ]
  render(<StageBlocks stages={noStages.map((stage, index) => ({ ...stage, ...figures[index] }))} />, {
    wrapper: MemoryRouter,
  })
  expect(blocks().map(block => block.textContent)).toEqual([
    'New1 deal$10K$1K expected',
    'Qualified2 deals$20K$5K expected',
    'Proposal0 deals$0$0 expected',
    'Negotiation3 deals$70K$52.5K expected',
  ])
  for (const block of blocks()) expect(block).toHaveAttribute('href', '/pipeline')
  expect(shares()).toEqual([0.1, 0.2, 0, 0.7])
})

test('with nothing open, the blocks are equally wide', () => {
  render(<StageBlocks stages={noStages} />, { wrapper: MemoryRouter })
  expect(shares()).toEqual([0.25, 0.25, 0.25, 0.25])
})
