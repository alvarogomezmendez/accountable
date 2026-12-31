import { screen, waitFor, within, type BoundFunctions, type queries } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { openApp } from '../testing/app'
import { aDashboard, aFollowUp, anActivity } from '../testing/records'

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

const region = async (name: string) => within(await screen.findByRole('region', { name }))
const items = (part: BoundFunctions<typeof queries>) => part.getAllByRole('listitem').map(item => item.textContent)

const overdue = aFollowUp({ id: 1, description: 'Send the quote', follow_up_date: '2026-06-10', state: 'overdue' })
const overdueToo = { ...overdue, id: 4, description: 'Chase the invoice', follow_up_date: '2026-06-12' }
const today = aFollowUp({
  id: 2,
  description: 'Call about the logo',
  follow_up_date: '2026-06-17',
  state: 'today',
  contact: null,
  deal: { id: 6, name: 'Rebrand' },
})
const upcoming = aFollowUp({ id: 3, description: 'Plan the workshop', follow_up_date: '2026-07-01' })

test('the headline figures show this month beside last month, and what is open', async () => {
  openApp('/', {
    '/dashboard': aDashboard({
      this_month: { revenue: 42500, deals: 3 },
      last_month: { revenue: 18000, deals: 2 },
      open: { count: 1, value: 90000, expected: 31250 },
    }),
  })
  const figures = await region('Headline figures')
  const figure = (label: string) => figures.getByText(label).parentElement
  expect(figure('Revenue won this month')).toHaveTextContent('$42,500$18,000 last month')
  expect(figure('Deals won this month')).toHaveTextContent('32 last month')
  expect(figure('Open pipeline')).toHaveTextContent('$90,0001 open deal')
  expect(figure('Expected revenue')).toHaveTextContent('$31,250')
  expect(screen.queryByText('No open deals yet')).not.toBeInTheDocument()
  expect(document.title).toBe('Dashboard | Accountable')
})

test('an empty dashboard shows zeros and says what to do next', async () => {
  openApp('/', { '/dashboard': aDashboard(), '/contacts': [], '/organizations': [] })
  expect((await region('Headline figures')).getAllByText('$0')).toHaveLength(3)
  expect(screen.getByText('Nothing to follow up')).toBeInTheDocument()
  expect(screen.getByText('No activity yet')).toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /overdue|due today/ })).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Add your first deal' }))
  expect(screen.getByRole('dialog', { name: 'Add deal' })).toBeInTheDocument()
})

test('with only won deals, it does not ask for a first one', async () => {
  const months = aDashboard().months.map((month, index) => (index === 3 ? { ...month, revenue: 500, deals: 1 } : month))
  openApp('/', { '/dashboard': aDashboard({ months }) })
  await region('Headline figures')
  expect(screen.queryByText('No open deals yet')).not.toBeInTheDocument()
})

test('a deal added from the dashboard changes its figures', async () => {
  const records = { '/dashboard': aDashboard(), '/contacts': [], '/organizations': [] }
  const { sent } = openApp('/', records, () => {
    records['/dashboard'] = aDashboard({ open: { count: 1, value: 8000, expected: 800 } })
    return { status: 201, body: {} }
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Add deal' }))
  const form = within(screen.getByRole('dialog', { name: 'Add deal' }))
  await userEvent.type(form.getByLabelText('Name'), 'Website')
  await userEvent.type(form.getByLabelText('Value'), '8000')
  await userEvent.click(form.getByRole('button', { name: 'Add deal' }))
  expect(await (await region('Headline figures')).findByText('$8,000')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(sent).toMatchObject([{ method: 'POST', path: '/deals', body: { name: 'Website', value: 8000 } }])
})

test('follow-ups keep their order, and say whose they are, when, and how urgent', async () => {
  openApp('/', { '/dashboard': aDashboard({ follow_ups: [overdue, overdueToo, today, upcoming] }) })
  const list = await region('Follow-ups')
  expect(items(list)).toEqual([
    'Send the quoteAna Silva, Jun 10Overdue',
    'Chase the invoiceAna Silva, Jun 12Overdue',
    'Call about the logoRebrand, Jun 17Due today',
    'Plan the workshopAna Silva, Jul 1Upcoming',
  ])
  expect(list.getByText('4 open, 2 overdue')).toBeInTheDocument()
  expect(list.getByRole('link', { name: /Send the quote/ })).toHaveAttribute('href', '/contacts/1')
  expect(list.getByRole('link', { name: /Call about the logo/ })).toHaveAttribute('href', '/deals/6')
})

test('a follow-up marked done is saved, and leaves the list and the counts', async () => {
  const records = { '/dashboard': aDashboard({ follow_ups: [overdue, today] }) }
  const { sent } = openApp('/', records, () => {
    records['/dashboard'] = aDashboard({ follow_ups: [today] })
    return { status: 200, body: { ...overdue, done: true } }
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Mark done: Send the quote' }))
  expect(await screen.findByText('Follow-up done')).toBeInTheDocument()
  expect(items(await region('Follow-ups'))).toEqual(['Call about the logoRebrand, Jun 17Due today'])
  expect(screen.getByRole('link', { name: '1 due today' })).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'PATCH', path: '/activities/1', body: { done: true } }])
})

test('a follow-up that could not be saved stays, with a message', async () => {
  openApp('/', { '/dashboard': aDashboard({ follow_ups: [overdue] }) }, () => ({
    status: 404,
    body: { message: 'This activity no longer exists.', fields: {} },
  }))
  await userEvent.click(await screen.findByRole('button', { name: 'Mark done: Send the quote' }))
  expect(await screen.findByText("Couldn't update the follow-up. This activity no longer exists.")).toBeInTheDocument()
  await waitFor(() => expect(screen.getByRole('button', { name: 'Mark done: Send the quote' })).toBeEnabled())
})

test.each([
  ['smoothly', false, 'smooth'],
  ['at once for people who ask for less motion', true, 'auto'],
])('the follow-ups link jumps to the list, %s', async (_, reduced, behavior) => {
  vi.stubGlobal('matchMedia', () => ({ matches: reduced, addEventListener() {}, removeEventListener() {} }))
  const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
  openApp('/', { '/dashboard': aDashboard({ follow_ups: [overdue, today] }) })
  await userEvent.click(await screen.findByRole('link', { name: '1 overdue, 1 due today' }))
  expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ behavior }))
  expect(scroll.mock.contexts).toEqual([screen.getByRole('region', { name: 'Follow-ups' })])
})

test('recent activity says what happened and when, and links to its contact or deal', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 5, 17, 15) })
  const at = (day: number) => new Date(2026, 5, day, 9, 42).toISOString()
  openApp('/', {
    '/dashboard': aDashboard({
      recent: [
        anActivity({
          id: 1,
          type: 'stage_change',
          description: '',
          from_stage: 'proposal',
          to_stage: 'negotiation',
          occurred_at: at(17),
          contact: null,
          deal: { id: 6, name: 'Rebrand' },
        }),
        anActivity({ id: 2, type: 'call', occurred_at: at(16) }),
      ],
    }),
  })
  const recent = await region('Recent activity')
  expect(items(recent)).toEqual([
    'Stage changeMoved from Proposal to NegotiationRebrand, Today, 9:42 AM',
    'CallAsked for a quoteAna Silva, Yesterday, 9:42 AM',
  ])
  const links = recent.getAllByRole('link').map(link => link.getAttribute('href'))
  expect(links).toEqual(['/deals/6', '/contacts/1'])
})

test('the stage blocks, funnel and charts show the figures they were given', async () => {
  const empty = aDashboard()
  openApp('/', {
    '/dashboard': aDashboard({
      open: { count: 2, value: 20000, expected: 5000 },
      stages: empty.stages.map(item =>
        item.stage === 'qualified' ? { ...item, count: 2, value: 20000, expected: 5000 } : item,
      ),
      funnel: empty.funnel.map(item => (item.stage === 'won' ? { ...item, value: 7000 } : item)),
      months: empty.months.map((month, index) => (index === 11 ? { ...month, revenue: 7000, deals: 2 } : month)),
    }),
  })
  const blocks = await region('Open pipeline by stage')
  expect(blocks.getByRole('link', { name: /Qualified/ })).toHaveTextContent('Qualified2 deals$20K$5K expected')
  expect(items(await region('Sales funnel')).at(-1)).toBe('$7KWon')
  expect((await region('Revenue won')).getByRole('row', { name: 'June 2026 $7,000' })).toBeInTheDocument()
  expect((await region('Deals won')).getByRole('row', { name: 'June 2026 2 deals' })).toBeInTheDocument()
})
