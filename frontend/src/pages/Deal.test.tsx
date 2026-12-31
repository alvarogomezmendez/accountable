import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openApp } from '../testing/app'
import { aDeal, anActivity } from '../testing/records'

const panel = (name: string) => within(screen.getByRole('region', { name }))
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })

const website = aDeal({
  id: 7,
  value: 12510,
  stage: 'proposal',
  probability: 45,
  close_date: '2026-06-01',
  late: true,
  organization: { id: 2, name: 'Acme' },
  contact: { id: 3, name: 'Ana Silva' },
})
const won = { ...website, stage: 'won' as const, probability: 100, late: false }

test('shows its figures, and links to its organization and main contact', async () => {
  openApp('/deals/7', { '/deals/7': website, '/deals/7/timeline': [] })
  await heading('Website')
  expect(screen.getByText('Late')).toBeInTheDocument()
  const figures = panel('Figures')
  expect(figures.getByText('$12,510')).toBeInTheDocument()
  expect(figures.getByText('45%')).toBeInTheDocument()
  // 5,629.50, with the half rounded up.
  expect(figures.getByText('$5,630')).toBeInTheDocument()
  expect(figures.getByText('Expected close')).toBeInTheDocument()
  expect(figures.getByText('Jun 1')).toBeInTheDocument()
  const details = panel('Details')
  expect(details.getByText('Proposal')).toBeInTheDocument()
  expect(details.getByText('Jun 1, 2026')).toBeInTheDocument()
  expect(details.getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/organizations/2')
  expect(details.getByRole('link', { name: 'Ana Silva' })).toHaveAttribute('href', '/contacts/3')
})

test('a won deal says when it was won', async () => {
  openApp('/deals/7', { '/deals/7': won, '/deals/7/timeline': [] })
  await heading('Website')
  expect(panel('Figures').getByText('Won on')).toBeInTheDocument()
  expect(screen.queryByText('Late')).not.toBeInTheDocument()
})

test('an open deal needs no date, organization or contact', async () => {
  openApp('/deals/1', { '/deals/1': aDeal(), '/deals/1/timeline': [] })
  await heading('Website')
  expect(panel('Figures').getByText('No date')).toBeInTheDocument()
  expect(panel('Details').getAllByText('None')).toHaveLength(3)
})

test('a new stage shows on the page and in the timeline once it is saved', async () => {
  const records: Record<string, unknown> = {
    '/deals/7': website,
    '/deals/7/timeline': [],
    '/contacts': [],
    '/organizations': [],
  }
  const { sent } = openApp('/deals/7', records, () => {
    records['/deals/7'] = { ...website, stage: 'negotiation', probability: 75 }
    records['/deals/7/timeline'] = [
      anActivity({ type: 'stage_change', description: '', from_stage: 'proposal', to_stage: 'negotiation' }),
    ]
    return { status: 200, body: records['/deals/7'] }
  })
  await heading('Website')
  await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit deal' }))
  await userEvent.selectOptions(await form.findByLabelText('Stage'), 'Negotiation')
  await userEvent.click(form.getByRole('button', { name: 'Save deal' }))
  await waitFor(() => expect(panel('Figures').getByText('75%')).toBeInTheDocument())
  expect(panel('Details').getByText('Negotiation')).toBeInTheDocument()
  expect(await panel('Timeline').findByText('Moved from Proposal to Negotiation')).toBeInTheDocument()
  expect(sent).toEqual([
    {
      method: 'PATCH',
      path: '/deals/7',
      body: { stage: 'negotiation', probability: 75, close_date: '2026-06-01' },
    },
  ])
})

test('deleting a won deal warns about its revenue, then goes back to the list', async () => {
  const { sent, router } = openApp(
    '/deals/7',
    { '/deals/7': { ...won, activity_count: 5 }, '/deals/7/timeline': [], '/deals': [] },
    () => ({ status: 204 }),
  )
  await heading('Website')
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete Website?' })
  await waitFor(() =>
    expect(dialog).toHaveTextContent(
      'This deal is won, so its $12,510 will leave the revenue on the dashboard. Its organization and contact will be kept. Its 5 timeline entries will all be deleted.',
    ),
  )
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete deal' }))
  await heading('Deals')
  expect(router.state.location.pathname).toBe('/deals')
  expect(panel('Messages').getByText('Deal deleted')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'DELETE', path: '/deals/7' }])
})

test('a delete that fails says why, and the deal is still there', async () => {
  const { router } = openApp('/deals/7', { '/deals/7': website, '/deals/7/timeline': [] }, () => ({
    status: 500,
    body: { message: 'The database is locked.', fields: {} },
  }))
  await heading('Website')
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  const confirm = await screen.findByRole('button', { name: 'Delete deal' })
  await waitFor(() => expect(confirm).toBeEnabled())
  await userEvent.click(confirm)
  await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument())
  expect(panel('Messages').getByText("Couldn't delete the deal. The database is locked.")).toBeInTheDocument()
  expect(router.state.location.pathname).toBe('/deals/7')
  expect(await heading('Website')).toBeInTheDocument()
})

test('an unknown deal links back to the list', async () => {
  openApp('/deals/99', {})
  await heading('Not found')
  expect(screen.getByRole('link', { name: 'Back to deals' })).toHaveAttribute('href', '/deals')
})
