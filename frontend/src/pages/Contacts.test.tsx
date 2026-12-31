import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openApp } from '../testing/app'
import { aContact, aDeal } from '../testing/records'

const ana = aContact({ id: 1, name: 'Ana Silva', status: 'customer', job_title: 'Buyer', phone: '555-0101' })
const ben = aContact({ id: 2, name: 'Ben Okoro', status: 'lead', email: 'ben@example.com' })
const cara = aContact({ id: 3, name: 'Cara Lind', status: 'qualified', organization: { id: 7, name: 'Birch' } })
const dan = aContact({ id: 4, name: 'Dan Birch', status: 'lead' })

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map(row => within(row).getAllByRole('cell')[0]!.textContent)
const search = () => screen.getByRole('searchbox', { name: 'Search contacts' })
const filter = (name: string) =>
  within(screen.getByRole('navigation', { name: 'Filter by status' })).getByRole('link', { name })

test('the status filter follows the address, and back undoes it', async () => {
  const { router } = openApp('/contacts?status=lead', { '/contacts': [ana, ben, cara, dan] })
  await screen.findByRole('table')
  expect(names()).toEqual(['Ben Okoro', 'Dan Birch'])
  expect(filter('Lead')).toHaveAttribute('aria-current', 'true')

  await userEvent.click(filter('Customer'))
  expect(names()).toEqual(['Ana Silva'])
  expect(router.state.location.search).toBe('?status=customer')
  expect(filter('Lead')).not.toHaveAttribute('aria-current')

  await router.navigate(-1)
  await waitFor(() => expect(names()).toEqual(['Ben Okoro', 'Dan Birch']))
  await userEvent.click(filter('All'))
  expect(names()).toHaveLength(4)
  expect(router.state.location.search).toBe('')
})

test('the status filter combines with search', async () => {
  openApp('/contacts', { '/contacts': [ana, ben, cara, dan] })
  await screen.findByRole('table')
  await userEvent.type(search(), 'birch')
  expect(names()).toEqual(['Cara Lind', 'Dan Birch'])
  await userEvent.click(filter('Lead'))
  expect(names()).toEqual(['Dan Birch'])
  expect(search()).toHaveValue('birch')
})

test('a status nobody has says so, and an unknown one shows everyone', async () => {
  const { router } = openApp('/contacts?status=customer', { '/contacts': [ben] })
  expect(await screen.findByText('No contacts with the status Customer')).toBeInTheDocument()
  expect(screen.queryByText('No contacts yet')).not.toBeInTheDocument()
  await router.navigate('/contacts?status=friend')
  expect(await screen.findByRole('link', { name: 'Ben Okoro' })).toBeInTheDocument()
})

test('search covers job title, email and phone', async () => {
  openApp('/contacts', { '/contacts': [ana, ben, cara] })
  await screen.findByRole('table')
  for (const [typed, found] of [
    ['buyer', 'Ana Silva'],
    ['ben@', 'Ben Okoro'],
    ['0101', 'Ana Silva'],
  ] as const) {
    await userEvent.clear(search())
    await userEvent.type(search(), typed)
    expect(names()).toEqual([found])
  }
})

test('statuses sort Lead, Qualified, Customer', async () => {
  openApp('/contacts', { '/contacts': [ana, ben, cara] })
  await userEvent.click(await screen.findByRole('button', { name: 'Status' }))
  expect(names()).toEqual(['Ben Okoro', 'Cara Lind', 'Ana Silva'])
})

test('a row links to the contact, their organization and their email', async () => {
  const contact = aContact({ id: 5, email: 'ana@example.com', organization: { id: 7, name: 'Birch' } })
  openApp('/contacts', { '/contacts': [contact] })
  expect(await screen.findByRole('link', { name: 'Ana Silva' })).toHaveAttribute('href', '/contacts/5')
  expect(screen.getByRole('link', { name: 'Birch' })).toHaveAttribute('href', '/organizations/7')
  expect(screen.getByRole('link', { name: 'ana@example.com' })).toHaveAttribute('href', 'mailto:ana@example.com')
})

test('the first contact is added as a lead, then listed', async () => {
  const records: Record<string, unknown> = { '/contacts': [], '/organizations': [] }
  const { sent } = openApp('/contacts', records, () => {
    records['/contacts'] = [ben]
    return { status: 201, body: ben }
  })
  expect(await screen.findByText('No contacts yet')).toBeInTheDocument()
  // One beside the title, and one in the empty state.
  await userEvent.click(screen.getAllByRole('button', { name: 'Add contact' })[1]!)
  const form = within(screen.getByRole('dialog', { name: 'Add contact' }))
  await userEvent.type(form.getByLabelText('Name'), 'Ben Okoro')
  await userEvent.type(form.getByLabelText(/^Email/), 'ben@example.com')
  await userEvent.click(form.getByRole('button', { name: 'Add contact' }))

  expect(await screen.findByRole('link', { name: 'Ben Okoro' })).toBeInTheDocument()
  expect(screen.getByText('Contact added')).toBeInTheDocument()
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/contacts',
      body: {
        name: 'Ben Okoro',
        email: 'ben@example.com',
        phone: '',
        job_title: '',
        organization_id: null,
        status: 'lead',
      },
    },
  ])
})

test('a contact edited out of the current filter leaves the list', async () => {
  const records = { '/contacts': [ben, dan], '/contacts/2': ben, '/organizations': [] }
  const { sent } = openApp('/contacts?status=lead', records, () => {
    const saved = aContact({ ...ben, status: 'qualified' })
    records['/contacts'] = [saved, dan]
    return { status: 200, body: saved }
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit Ben Okoro' }))
  await userEvent.selectOptions(await screen.findByLabelText('Status'), 'Qualified')
  await userEvent.click(screen.getByRole('button', { name: 'Save contact' }))
  expect(await screen.findByText('Contact saved')).toBeInTheDocument()
  await waitFor(() => expect(names()).toEqual(['Dan Birch']))
  expect(sent).toEqual([{ method: 'PATCH', path: '/contacts/2', body: { status: 'qualified' } }])
})

test('a delete that fails says why, and the contact stays', async () => {
  const linked = aContact({ ...ben, deals: [aDeal()] })
  const { sent } = openApp('/contacts', { '/contacts': [ben, dan], '/contacts/2': linked }, () => {
    throw new TypeError('Failed to fetch')
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Ben Okoro' }))
  expect(await screen.findByText('Their 1 deal will be kept, without a main contact.')).toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Delete contact' }))
  expect(
    await screen.findByText("Couldn't delete the contact. Check that Accountable is still running, then try again."),
  ).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'DELETE', path: '/contacts/2' }])
  expect(names()).toEqual(['Ben Okoro', 'Dan Birch'])
})
