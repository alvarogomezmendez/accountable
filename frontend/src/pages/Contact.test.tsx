import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openApp } from '../testing/app'
import { aContact, aDeal, anOrganization } from '../testing/records'

const panel = (name: string) => within(screen.getByRole('region', { name }))
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })

const ana = aContact({
  id: 3,
  name: 'Ana Silva',
  email: 'ana@example.com',
  phone: '+1 (555) 555-0100',
  job_title: 'Director',
  status: 'qualified',
  organization: { id: 2, name: 'Acme' },
})

test('shows their status, details and the deals they are the main contact for', async () => {
  openApp('/contacts/3', {
    '/contacts/3': { ...ana, deals: [aDeal({ id: 7, name: 'Website', value: 8000, stage: 'proposal' })] },
    '/contacts/3/timeline': [],
  })
  await heading('Ana Silva')
  expect(screen.getByText('Qualified')).toBeInTheDocument()
  const details = panel('Details')
  expect(details.getByText('Director')).toBeInTheDocument()
  expect(details.getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/organizations/2')
  expect(details.getByRole('link', { name: 'ana@example.com' })).toHaveAttribute('href', 'mailto:ana@example.com')
  expect(details.getByRole('link', { name: '+1 (555) 555-0100' })).toHaveAttribute('href', 'tel:+15555550100')
  const deal = panel('Deals').getByRole('link')
  expect(deal).toHaveAttribute('href', '/deals/7')
  expect(deal).toHaveTextContent(/Website.*No date.*\$8,000.*Proposal/)
})

test('empty fields say so', async () => {
  openApp('/contacts/1', { '/contacts/1': aContact(), '/contacts/1/timeline': [] })
  await heading('Ana Silva')
  expect(panel('Details').getAllByText('None')).toHaveLength(4)
  expect(panel('Deals').getByText('No deals yet')).toBeInTheDocument()
})

test('a deal added from here starts with them and their organization', async () => {
  const { sent } = openApp('/contacts/3', {
    '/contacts/3': ana,
    '/contacts/3/timeline': [],
    '/contacts': [ana],
    '/organizations': [anOrganization({ id: 2 })],
  })
  await heading('Ana Silva')
  await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
  const form = within(await screen.findByRole('dialog', { name: 'Add deal' }))
  await waitFor(() => expect(form.getByRole('combobox', { name: /^Main contact/ })).toHaveTextContent('Ana Silva'))
  await waitFor(() => expect(form.getByRole('combobox', { name: /^Organization/ })).toHaveTextContent('Acme'))
  await userEvent.type(form.getByLabelText('Name'), 'Website')
  await userEvent.type(form.getByLabelText('Value'), '500')
  await userEvent.click(form.getByRole('button', { name: 'Add deal' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(sent).toMatchObject([{ method: 'POST', path: '/deals', body: { contact_id: 3, organization_id: 2 } }])
})

test('the edit form opens on what is stored now, and the page shows what was saved', async () => {
  const records: Record<string, unknown> = {
    '/contacts/3': ana,
    '/contacts/3/timeline': [],
    '/organizations': [anOrganization({ id: 2 })],
  }
  const { sent } = openApp('/contacts/3', records, () => {
    records['/contacts/3'] = { ...ana, job_title: 'Owner', status: 'customer' }
    return { status: 200, body: records['/contacts/3'] }
  })
  await heading('Ana Silva')
  // Changed since the page was opened, such as in another tab.
  records['/contacts/3'] = { ...ana, job_title: 'Owner' }
  await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit contact' }))
  expect(await form.findByLabelText(/^Job title/)).toHaveValue('Owner')
  await userEvent.selectOptions(form.getByLabelText('Status'), 'Customer')
  await userEvent.click(form.getByRole('button', { name: 'Save contact' }))
  expect(await screen.findByText('Customer')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'PATCH', path: '/contacts/3', body: { status: 'customer' } }])
})

test('deleting says what happens to their deals and activities, then goes back to the list', async () => {
  const { sent, router } = openApp(
    '/contacts/3',
    {
      '/contacts/3': { ...ana, deals: [aDeal(), aDeal({ id: 2 })], activity_count: 4, open_follow_up_count: 1 },
      '/contacts/3/timeline': [],
      '/contacts': [],
    },
    () => ({ status: 204 }),
  )
  await heading('Ana Silva')
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete Ana Silva?' })
  await waitFor(() =>
    expect(dialog).toHaveTextContent(
      'Their 2 deals will be kept, without a main contact. Their own 4 activities, including 1 open follow-up, will all be deleted.',
    ),
  )
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete contact' }))
  await heading('Contacts')
  expect(router.state.location.pathname).toBe('/contacts')
  expect(panel('Messages').getByText('Contact deleted')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'DELETE', path: '/contacts/3' }])
})

test('an unknown contact links back to the list', async () => {
  openApp('/contacts/99', {})
  await heading('Not found')
  expect(screen.getByRole('link', { name: 'Back to contacts' })).toHaveAttribute('href', '/contacts')
})
