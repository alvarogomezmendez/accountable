import { QueryClientProvider, useQuery } from '@tanstack/react-query'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, test, vi } from 'vitest'
import { api, ApiError } from '../api'
import type { FollowUp } from '../api-types'
import { createQueryClient } from '../queries'
import { contactWarning, dealWarning, organizationWarning } from './DeleteDialog'
import { FollowUpsLink } from './FollowUpsLink'
import { Empty, Loaded, NotFound } from './States'

afterEach(() => vi.unstubAllGlobals())

function Screen({ load }: { load: () => Promise<string[]> }) {
  const query = useQuery({ queryKey: ['things'], queryFn: load })
  return (
    <Loaded query={query} what="your things">
      {things => (things.length ? <p>{things.join()}</p> : <Empty title="No things yet">Add the first one.</Empty>)}
    </Loaded>
  )
}

const show = (load: () => Promise<string[]>) =>
  render(
    <QueryClientProvider client={createQueryClient()}>
      <Screen load={load} />
    </QueryClientProvider>,
  )

test('loading, then what was loaded', async () => {
  let finish!: (things: string[]) => void
  show(() => new Promise(resolve => (finish = resolve)))
  expect(screen.getByRole('status')).toHaveTextContent('Loading')
  finish(['one', 'two'])
  expect(await screen.findByText('one,two')).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

test('an empty screen says what to do next', async () => {
  show(async () => [])
  expect(await screen.findByText('No things yet')).toBeInTheDocument()
  expect(screen.getByText('Add the first one.')).toBeInTheDocument()
})

test('an error says what went wrong, and can be tried again', async () => {
  let working = false
  show(async () => {
    if (!working) throw new ApiError(500, 'Something went wrong in Accountable.')
    return ['back']
  })
  const alert = await screen.findByRole('alert')
  expect(alert).toHaveTextContent("Couldn't load your things")
  expect(alert).toHaveTextContent('Something went wrong in Accountable.')
  working = true
  await userEvent.click(within(alert).getByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('back')).toBeInTheDocument()
})

test('without an answer from the backend, the message says what to check', async () => {
  const message = 'Check that Accountable is still running, then try again.'
  vi.stubGlobal('fetch', () => Promise.reject(new TypeError('Failed to fetch')))
  await expect(api.dashboard()).rejects.toThrow(message)
  // Vite answers for a backend that has stopped, without a message of its own.
  vi.stubGlobal('fetch', async () => new Response('', { status: 500 }))
  await expect(api.dashboard()).rejects.toThrow(message)
})

test('an unknown record has a link back to its section', () => {
  render(<NotFound section="deals" what="deal" />, { wrapper: MemoryRouter })
  expect(screen.getByRole('heading', { name: 'Not found' })).toBeInTheDocument()
  expect(screen.getByText("This deal doesn't exist. It may have been deleted.")).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to deals' })).toHaveAttribute('href', '/deals')
})

test('the follow-ups link leaves out zeros', () => {
  const some = (...states: FollowUp['state'][]) =>
    render(<FollowUpsLink followUps={states.map(state => ({ state }))} />).container
  expect(
    within(some('overdue', 'today', 'overdue', 'upcoming')).getByRole('link', { name: '2 overdue, 1 due today' }),
  ).toHaveTextContent('2 overdue1 due today')
  expect(within(some('overdue')).getByRole('link', { name: '1 overdue' })).toHaveTextContent(/^1 overdue$/)
  expect(within(some('today')).getByRole('link', { name: '1 due today' })).toHaveTextContent(/^1 due today$/)
  expect(some('upcoming')).toBeEmptyDOMElement()
  expect(some()).toBeEmptyDOMElement()
})

test('warnings before deleting use the actual numbers', () => {
  const some = (count: number) => Array(count).fill({})
  expect(organizationWarning({ contacts: some(3), deals: some(2) })).toEqual([
    'Its 3 contacts and 2 deals will be kept, without an organization.',
  ])
  expect(organizationWarning({ contacts: [], deals: some(1) })).toEqual([
    'Its 1 deal will be kept, without an organization.',
  ])
  expect(organizationWarning({ contacts: [], deals: [] })).toEqual(['No contacts or deals are linked to it.'])
  expect(contactWarning({ deals: some(1), activity_count: 4, open_follow_up_count: 1 })).toEqual([
    'Their 1 deal will be kept, without a main contact.',
    'Their own 4 activities, including 1 open follow-up, will all be deleted.',
  ])
  const deal = {
    value: 12500,
    activity_count: 1,
    open_follow_up_count: 0,
    organization: { id: 1, name: 'A' },
    contact: null,
  }
  expect(dealWarning({ ...deal, stage: 'won' })).toEqual([
    'This deal is won, so its $12,500 will leave the revenue on the dashboard.',
    'Its organization will be kept.',
    'Its 1 timeline entry will be deleted.',
  ])
  expect(dealWarning({ ...deal, stage: 'lost' }).join()).not.toContain('revenue')
})
