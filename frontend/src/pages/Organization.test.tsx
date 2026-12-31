import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openApp } from '../testing/app'
import { aContact, aDeal, anOrganization } from '../testing/records'

const panel = (name: string) => within(screen.getByRole('region', { name }))
const heading = (name: string) => screen.findByRole('heading', { level: 1, name })

const contacts = [
  aContact({ id: 3, name: 'Ana Silva', job_title: 'Director', status: 'customer' }),
  aContact({ id: 4, name: 'Ben Okoro' }),
]
const deals = [
  aDeal({ id: 5, name: 'Finished', stage: 'won', value: 9000, close_date: '2026-01-05' }),
  aDeal({ id: 6, name: 'Second', stage: 'proposal', position: 1 }),
  aDeal({ id: 7, name: 'First', stage: 'proposal', position: 0, late: true }),
  aDeal({ id: 8, name: 'Just in', stage: 'new', position: 4 }),
]

test('shows its figures and details, and links to its contacts and deals', async () => {
  const acme = anOrganization({
    website: 'https://www.acme.example.com/',
    industry: 'Retail',
    open_value: 12500,
    open_deal_count: 3,
    contacts,
    deals,
  })
  openApp('/organizations/1', { '/organizations/1': acme })
  await heading('Acme')
  expect(document.title).toBe('Acme | Accountable')

  expect(panel('Figures').getByText('$12,500')).toBeInTheDocument()
  expect(panel('Figures').getByText('3')).toBeInTheDocument()
  expect(panel('Figures').getByText('2')).toBeInTheDocument()
  expect(panel('Details').getByText('Retail')).toBeInTheDocument()
  expect(panel('Details').getByRole('link', { name: 'www.acme.example.com' })).toHaveAttribute(
    'href',
    'https://www.acme.example.com/',
  )

  const [ana, ben] = panel('Contacts').getAllByRole('link')
  expect(ana).toHaveAttribute('href', '/contacts/3')
  expect(ana).toHaveTextContent(/Ana Silva.*Director.*Customer/)
  expect(ben).toHaveTextContent(/Ben Okoro.*No job title.*Lead/)

  // Open deals first, in the board's order.
  const links = panel('Deals').getAllByRole('link')
  expect(links.map(link => link.getAttribute('href'))).toEqual(['/deals/8', '/deals/7', '/deals/6', '/deals/5'])
  expect(links[1]).toHaveTextContent('Late')
  expect(links[2]).not.toHaveTextContent('Late')
  expect(links[3]).toHaveTextContent(/Finished.*Jan 5, 2026.*\$9,000.*Won/)
})

test('a contact or deal added from here starts with this organization', async () => {
  const acme = anOrganization({ id: 2 })
  const { sent } = openApp('/organizations/2', {
    '/organizations/2': acme,
    '/organizations': [anOrganization({ id: 1, name: 'Other' }), acme],
    '/contacts': [],
  })
  await heading('Acme')
  expect(screen.getByText('No contacts yet')).toBeInTheDocument()
  expect(screen.getByText('No deals yet')).toBeInTheDocument()

  await userEvent.click(screen.getByRole('button', { name: 'Add contact' }))
  const contact = within(await screen.findByRole('dialog', { name: 'Add contact' }))
  await waitFor(() => expect(contact.getByRole('combobox', { name: /^Organization/ })).toHaveTextContent('Acme'))
  await userEvent.type(contact.getByLabelText('Name'), 'Cara')
  await userEvent.click(contact.getByRole('button', { name: 'Add contact' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  await userEvent.click(screen.getByRole('button', { name: 'Add deal' }))
  const deal = within(await screen.findByRole('dialog', { name: 'Add deal' }))
  expect(deal.getByRole('combobox', { name: /^Organization/ })).toHaveTextContent('Acme')
  await userEvent.type(deal.getByLabelText('Name'), 'Website')
  await userEvent.type(deal.getByLabelText('Value'), '500')
  await userEvent.click(deal.getByRole('button', { name: 'Add deal' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

  expect(sent).toMatchObject([
    { method: 'POST', path: '/contacts', body: { name: 'Cara', organization_id: 2 } },
    { method: 'POST', path: '/deals', body: { name: 'Website', organization_id: 2 } },
  ])
})

test('an edit shows on the page once it is saved', async () => {
  const records = { '/organizations/1': anOrganization() }
  const { sent } = openApp('/organizations/1', records, () => {
    records['/organizations/1'] = anOrganization({ name: 'Acme Group' })
    return { status: 200, body: records['/organizations/1'] }
  })
  await heading('Acme')
  await userEvent.click(screen.getByRole('button', { name: 'Edit' }))
  const form = within(await screen.findByRole('dialog', { name: 'Edit organization' }))
  await userEvent.type(await form.findByLabelText('Name'), ' Group')
  await userEvent.click(form.getByRole('button', { name: 'Save organization' }))
  expect(await heading('Acme Group')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'PATCH', path: '/organizations/1', body: { name: 'Acme Group' } }])
})

test('deleting gives the numbers as they are now, then goes back to the list', async () => {
  const records: Record<string, unknown> = { '/organizations/1': anOrganization(), '/organizations': [] }
  const { sent, router } = openApp('/organizations/1', records, () => {
    delete records['/organizations/1']
    return { status: 204 }
  })
  await heading('Acme')
  // Linked since the page was opened, such as in another tab.
  records['/organizations/1'] = anOrganization({ contacts, deals: deals.slice(0, 1) })
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog', { name: 'Delete Acme?' })
  await waitFor(() =>
    expect(dialog).toHaveTextContent('Its 2 contacts and 1 deal will be kept, without an organization.'),
  )
  expect(sent).toEqual([])
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete organization' }))

  await heading('Organizations')
  expect(router.state.location.pathname).toBe('/organizations')
  expect(panel('Messages').getByText('Organization deleted')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'DELETE', path: '/organizations/1' }])
})

test('it can only be deleted once what is linked to it is known', async () => {
  const records: Record<string, unknown> = { '/organizations/1': anOrganization() }
  const { sent } = openApp('/organizations/1', records)
  await heading('Acme')
  delete records['/organizations/1']
  await userEvent.click(screen.getByRole('button', { name: 'Delete' }))
  const dialog = await screen.findByRole('alertdialog')
  await waitFor(() => expect(dialog).toHaveTextContent("Couldn't check what's linked to it."))
  expect(within(dialog).getByRole('button', { name: 'Delete organization' })).toBeDisabled()
  await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(sent).toEqual([])
})

test.each(['/organizations/99', '/organizations/1.0'])('nothing at %s', async address => {
  openApp(address, { '/organizations/1': anOrganization() })
  await heading('Not found')
  expect(screen.getByText("This organization doesn't exist. It may have been deleted.")).toBeInTheDocument()
  expect(screen.getByRole('link', { name: 'Back to organizations' })).toHaveAttribute('href', '/organizations')
})
