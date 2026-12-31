import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openApp } from '../testing/app'
import { aDeal } from '../testing/records'

const column = (name: string) => screen.findByRole('region', { name })
const cards = (column: HTMLElement) => within(column).queryAllByRole('link')
const total = (name: string) => screen.getByRole('group', { name })

// The drag and drop library reads key codes, which user-event leaves out.
const KEYS = { Space: 32, Escape: 27, ArrowDown: 40 }
const press = (card: HTMLElement, key: keyof typeof KEYS) => fireEvent.keyDown(card, { key, keyCode: KEYS[key] })

const deals = [
  aDeal({ id: 2, name: 'Second', position: 1, value: 333, probability: 25 }),
  aDeal({
    id: 1,
    name: 'First',
    position: 0,
    value: 1000,
    probability: 10,
    close_date: '2026-06-01',
    late: true,
    organization: { id: 4, name: 'Acme' },
  }),
  aDeal({ id: 3, name: 'Signed', stage: 'won', value: 5000, probability: 100, close_date: '2026-05-20' }),
]

test('each column shows its totals and its cards from the top, and the header leaves out closed deals', async () => {
  openApp('/pipeline', { '/deals': deals })
  const added = await column('New')
  expect(added).toHaveTextContent('2 deals')
  expect(added).toHaveTextContent('$1,333')
  expect(added).toHaveTextContent('$183 expected')
  const [first, second] = cards(added)
  expect(first).toHaveAttribute('href', '/deals/1')
  expect(first).toHaveTextContent(/\$1,000.*Late.*First.*Acme.*10%.*Jun 1/)
  expect(second).toHaveTextContent(/\$333.*Second.*No organization.*25%.*No date/)
  expect(second).not.toHaveTextContent('Late')

  const won = await column('Won')
  expect(won).toHaveTextContent('1 deal')
  expect(won).toHaveTextContent('$5,000 expected')
  expect(await column('Lost')).toHaveTextContent('0 deals')

  expect(total('Open pipeline')).toHaveTextContent('$1,333')
  expect(total('Expected revenue')).toHaveTextContent('$183')
})

test('a deal added in a column starts at its stage', async () => {
  const records: Record<string, unknown> = { '/deals': [], '/contacts': [], '/organizations': [] }
  const { sent } = openApp('/pipeline', records, () => {
    const added = aDeal({ id: 9, name: 'Training', stage: 'proposal', value: 700, probability: 50 })
    records['/deals'] = [added]
    return { status: 201, body: added }
  })
  expect(await screen.findByText('No deals yet')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Add deal to Proposal' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add deal' }))
  expect(form.getByLabelText('Stage')).toHaveDisplayValue('Proposal')
  await userEvent.type(form.getByLabelText('Name'), 'Training')
  await userEvent.type(form.getByLabelText('Value'), '700')
  await userEvent.click(form.getByRole('button', { name: 'Add deal' }))

  const proposal = await column('Proposal')
  await waitFor(() => expect(cards(proposal)).toHaveLength(1))
  expect(screen.queryByText('No deals yet')).not.toBeInTheDocument()
  expect(sent).toMatchObject([{ method: 'POST', path: '/deals', body: { stage: 'proposal', probability: 50 } }])

  await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
  expect(await screen.findByLabelText('Stage')).toHaveDisplayValue('New')
})

test('a card moves down its column with the keyboard, and each step is announced', async () => {
  const { sent } = openApp('/pipeline', { '/deals': deals })
  const first = cards(await column('New'))[0]!
  press(first, 'Space')
  const announcer = await screen.findByText(/^Picked up First, place 1 in New/)
  press(first, 'ArrowDown')
  await waitFor(() => expect(announcer).toHaveTextContent('place 2 in New'))
  press(first, 'Space')
  await waitFor(() => expect(announcer).toHaveTextContent('Dropped First at place 2 in New'))
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent).toEqual([{ method: 'POST', path: '/deals/1/move', body: { stage: 'new', before_deal_id: null } }])
})

test('Escape puts a card back without saving anything', async () => {
  const { sent } = openApp('/pipeline', { '/deals': deals })
  const added = await column('New')
  const first = cards(added)[0]!
  press(first, 'Space')
  const announcer = await screen.findByText(/^Picked up First/)
  press(first, 'ArrowDown')
  await waitFor(() => expect(announcer).toHaveTextContent('place 2 in New'))
  press(first, 'Escape')
  await waitFor(() => expect(announcer).toHaveTextContent('First is back at place 1 in New'))
  expect(cards(added)[0]).toHaveTextContent('First')
  expect(sent).toEqual([])
})
