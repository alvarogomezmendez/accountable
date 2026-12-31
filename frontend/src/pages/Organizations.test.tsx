import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openApp } from '../testing/app'
import { aContact, anOrganization } from '../testing/records'

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map(row => within(row).getAllByRole('cell')[0]!.textContent)

test('lists every organization, with a link to its page', async () => {
  openApp('/organizations', { '/organizations': [anOrganization({ id: 4, name: 'Zebra' })] })
  expect(await screen.findByRole('link', { name: 'Zebra' })).toHaveAttribute('href', '/organizations/4')
})

test('a row shows the website without its beginning, and what is open', async () => {
  const website = 'https://www.zebra.example.com/'
  openApp('/organizations', {
    '/organizations': [
      anOrganization({ industry: 'Design', website, contact_count: 3, open_deal_count: 2, open_value: 12500 }),
    ],
  })
  const cells = within(await screen.findByRole('table')).getAllByRole('cell')
  expect(cells.slice(0, 6).map(cell => cell.textContent)).toEqual([
    'Acme',
    'Design',
    'www.zebra.example.com',
    '3',
    '2',
    '$12,500',
  ])
  expect(screen.getByRole('link', { name: 'www.zebra.example.com' })).toHaveAttribute('href', website)
})

test('search covers name, industry and website', async () => {
  openApp('/organizations', {
    '/organizations': [
      anOrganization({ id: 1, name: 'Acme', industry: 'Retail' }),
      anOrganization({ id: 2, name: 'Birch', website: 'https://timber.example.com' }),
      anOrganization({ id: 3, name: 'Cedar' }),
    ],
  })
  await screen.findByRole('table')
  const search = screen.getByRole('searchbox', { name: 'Search organizations' })
  for (const [typed, found] of [
    ['retail', 'Acme'],
    ['TIMBER', 'Birch'],
    ['ced', 'Cedar'],
  ] as const) {
    await userEvent.clear(search)
    await userEvent.type(search, typed)
    expect(names()).toEqual([found])
  }
})

test('an organization added from the empty screen is saved, then listed', async () => {
  const records: Record<string, unknown> = { '/organizations': [] }
  const { sent } = openApp('/organizations', records, () => {
    const added = anOrganization({ id: 8, name: 'Birch' })
    records['/organizations'] = [added]
    return { status: 201, body: added }
  })
  expect(await screen.findByText('No organizations yet')).toBeInTheDocument()
  // One beside the title, and one in the empty state.
  await userEvent.click(screen.getAllByRole('button', { name: 'Add organization' })[1]!)
  const form = within(screen.getByRole('dialog', { name: 'Add organization' }))
  await userEvent.type(form.getByLabelText('Name'), 'Birch')
  await userEvent.type(form.getByLabelText(/^Website/), 'birch.example.com')
  await userEvent.click(form.getByRole('button', { name: 'Add organization' }))

  expect(await screen.findByRole('link', { name: 'Birch' })).toBeInTheDocument()
  expect(screen.getByText('Organization added')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/organizations',
      body: { name: 'Birch', website: 'birch.example.com', industry: '', notes: '' },
    },
  ])
})

test('editing a row opens what is stored, and sends only what changed', async () => {
  const stored = anOrganization({ id: 4, name: 'Zebra', notes: 'Met in Paris' })
  const records = { '/organizations': [stored], '/organizations/4': stored }
  const { sent } = openApp('/organizations', records, () => {
    const saved = { ...stored, industry: 'Design' }
    records['/organizations'] = [saved]
    return { status: 200, body: saved }
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit Zebra' }))
  expect(await screen.findByLabelText(/^Notes/)).toHaveValue('Met in Paris')
  await userEvent.type(screen.getByLabelText(/^Industry/), 'Design')
  await userEvent.click(screen.getByRole('button', { name: 'Save organization' }))

  expect(await screen.findByRole('cell', { name: 'Design' })).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'PATCH', path: '/organizations/4', body: { industry: 'Design' } }])
})

test('deleting says what will be kept, and only happens once confirmed', async () => {
  const zebra = anOrganization({ id: 4, name: 'Zebra', contacts: [aContact()] })
  const records = { '/organizations': [anOrganization(), zebra], '/organizations/4': zebra }
  const { sent } = openApp('/organizations', records, () => {
    records['/organizations'] = [anOrganization()]
    return { status: 204 }
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Zebra' }))
  const question = screen.getByRole('alertdialog', { name: 'Delete Zebra?' })
  expect(await within(question).findByText('Its 1 contact will be kept, without an organization.')).toBeInTheDocument()
  await userEvent.click(within(question).getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
  expect(sent).toEqual([])

  await userEvent.click(screen.getByRole('button', { name: 'Delete Zebra' }))
  await screen.findByText(/Its 1 contact/)
  await userEvent.click(screen.getByRole('button', { name: 'Delete organization' }))
  expect(await screen.findByText('Organization deleted')).toBeInTheDocument()
  await waitFor(() => expect(names()).toEqual(['Acme']))
  expect(sent).toEqual([{ method: 'DELETE', path: '/organizations/4' }])
})
