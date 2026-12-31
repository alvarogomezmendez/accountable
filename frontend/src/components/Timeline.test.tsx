import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Activity } from '../api-types'
import { openApp } from '../testing/app'
import { aContact, aDeal, anActivity } from '../testing/records'

// Noon on June 17, 2026, on this computer.
beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 5, 17, 12) }))
afterEach(() => void vi.useRealTimers())

const website = { id: 7, name: 'Website' }
const onDeal = (fields: Partial<Activity>) => anActivity({ contact: null, deal: website, ...fields })
const stageChange = onDeal({
  id: 2,
  type: 'stage_change',
  description: '',
  from_stage: 'proposal',
  to_stage: 'negotiation',
  occurred_at: new Date(2026, 5, 16, 9, 42).toISOString(),
})

/** Opens a contact's page, or a deal's, with these activities. */
function openTimeline(page: '/contacts/1' | '/deals/7', timeline: Activity[], change?: Parameters<typeof openApp>[2]) {
  const records: Record<string, unknown> = {
    '/contacts/1': aContact(),
    '/deals/7': aDeal(website),
    [`${page}/timeline`]: timeline,
  }
  const store = (activities: Activity[]) => (records[`${page}/timeline`] = activities)
  return { ...openApp(page, records, change), store }
}

const entry = async (text: string) => {
  const timeline = await screen.findByRole('region', { name: 'Timeline' })
  const entries = await within(timeline).findAllByRole('listitem')
  return entries.find(item => item.textContent.includes(text))!
}
const message = (text: string) => within(screen.getByRole('region', { name: 'Messages' })).findByText(text)

test("a contact's timeline labels each entry, and links those from a deal to it", async () => {
  const call = anActivity({
    type: 'call',
    description: 'Agreed the price',
    occurred_at: new Date(2026, 5, 17, 8, 5).toISOString(),
  })
  openTimeline('/contacts/1', [call, stageChange])

  const own = await entry('Agreed the price')
  expect(own).toHaveTextContent('Call')
  expect(own).toHaveTextContent('Today, 8:05 AM')
  expect(within(own).queryByRole('link')).not.toBeInTheDocument()

  const moved = await entry('Moved from Proposal to Negotiation')
  expect(moved).toHaveTextContent('Stage change')
  expect(moved).toHaveTextContent('Yesterday, 9:42 AM on Website')
  expect(within(moved).getByRole('link', { name: 'Website' })).toHaveAttribute('href', '/deals/7')
})

test("on the deal's own page a stage change has no link, and can't be edited or deleted", async () => {
  openTimeline('/deals/7', [onDeal({ description: 'Sent the offer' }), stageChange])
  const note = await entry('Sent the offer')
  expect(within(note).getByRole('button', { name: 'Edit activity' })).toBeInTheDocument()
  expect(within(note).getByRole('button', { name: 'Delete activity' })).toBeInTheDocument()
  const moved = await entry('Moved from')
  expect(within(moved).queryByRole('link')).not.toBeInTheDocument()
  expect(within(moved).queryByRole('button')).not.toBeInTheDocument()
})

test.each([
  ['/contacts/1', { contact_id: 1 }],
  ['/deals/7', { deal_id: 7 }],
] as const)('what is logged on %s shows in its timeline', async (page, parent) => {
  const { sent, store } = openTimeline(page, [], () => {
    store([anActivity({ description: 'Left a message' })])
    return { status: 201, body: {} }
  })
  expect(await screen.findByText('Nothing has happened yet')).toBeInTheDocument()
  await userEvent.type(screen.getByLabelText('Description'), 'Left a message')
  await userEvent.click(screen.getByRole('button', { name: 'Log activity' }))
  expect(await entry('Left a message')).toBeInTheDocument()
  expect(sent).toMatchObject([
    { method: 'POST', path: '/activities', body: { type: 'note', description: 'Left a message', ...parent } },
  ])
})

test('a follow-up says when it is due, and can be marked done and reopened', async () => {
  const activity = anActivity({ id: 5, description: 'Send prices', follow_up_date: '2026-06-16' })
  const { sent, store } = openTimeline('/contacts/1', [activity], ({ body }) => {
    store([{ ...activity, ...(body as Partial<Activity>) }])
    return { status: 200, body: {} }
  })
  expect(await entry('Send prices')).toHaveTextContent('Follow up Jun 16Overdue')

  await userEvent.click(screen.getByRole('button', { name: 'Mark done' }))
  expect(await message('Follow-up done')).toBeInTheDocument()
  expect(await entry('Send prices')).toHaveTextContent('Followed up Jun 16Done')

  await userEvent.click(screen.getByRole('button', { name: 'Reopen' }))
  expect(await message('Follow-up reopened')).toBeInTheDocument()
  expect(await entry('Send prices')).toHaveTextContent('Overdue')
  expect(sent).toEqual([
    { method: 'PATCH', path: '/activities/5', body: { done: true } },
    { method: 'PATCH', path: '/activities/5', body: { done: false } },
  ])
})

test('a follow-up that could not be marked done stays open, and says why', async () => {
  openTimeline('/contacts/1', [anActivity({ follow_up_date: '2026-06-17' })], () => {
    throw new TypeError('Failed to fetch')
  })
  expect(await entry('Asked for a quote')).toHaveTextContent('Due today')
  await userEvent.click(screen.getByRole('button', { name: 'Mark done' }))
  const problem = "Couldn't update the follow-up. Check that Accountable is still running, then try again."
  expect(await message(problem)).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Mark done' })).toBeEnabled()
})

test('an activity is edited in its place', async () => {
  const activity = anActivity({ id: 5, occurred_at: new Date(2026, 5, 16, 9).toISOString() })
  const { sent, store } = openTimeline('/contacts/1', [activity], () => {
    store([{ ...activity, description: 'Asked for two quotes' }])
    return { status: 200, body: {} }
  })
  await userEvent.click(within(await entry('Asked for a quote')).getByRole('button', { name: 'Edit activity' }))
  const description = within(screen.getByRole('form', { name: 'Edit activity' })).getByLabelText('Description')
  await userEvent.clear(description)
  await userEvent.type(description, 'Asked for two quotes')
  await userEvent.click(screen.getByRole('button', { name: 'Save activity' }))
  await waitFor(() => expect(screen.queryByRole('form', { name: 'Edit activity' })).not.toBeInTheDocument())
  expect(await entry('Asked for two quotes')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'PATCH', path: '/activities/5', body: { description: 'Asked for two quotes' } }])
})

test('deleting quotes the activity and says its follow-up goes too', async () => {
  const { sent, store } = openTimeline(
    '/contacts/1',
    [anActivity({ id: 5, type: 'call', follow_up_date: '2026-06-20' })],
    () => {
      store([])
      return { status: 204 }
    },
  )
  await userEvent.click(within(await entry('Asked for a quote')).getByRole('button', { name: 'Delete activity' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete this call?' })
  expect(dialog).toHaveTextContent('“Asked for a quote” Its follow-up on Jun 20 will be deleted with it.')
  expect(sent).toEqual([])
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete activity' }))
  expect(await message('Activity deleted')).toBeInTheDocument()
  expect(await screen.findByText('Nothing has happened yet')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'DELETE', path: '/activities/5' }])
})

test('without an open follow-up, deleting says that the contact or deal is kept', async () => {
  const done = anActivity({ id: 5, description: 'Signed', follow_up_date: '2026-06-10', done: true })
  const long = onDeal({ id: 6, description: 'x'.repeat(121) })
  openTimeline('/contacts/1', [done, long])
  await userEvent.click(within(await entry('Signed')).getByRole('button', { name: 'Delete activity' }))
  expect(await screen.findByRole('alertdialog')).toHaveTextContent('“Signed” The contact will be kept.')
  await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await userEvent.click(within(await entry('xxx')).getByRole('button', { name: 'Delete activity' }))
  expect(await screen.findByRole('alertdialog')).toHaveTextContent(`“${'x'.repeat(120)}…” The deal will be kept.`)
})
