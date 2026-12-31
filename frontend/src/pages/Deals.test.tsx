import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openApp } from '../testing/app'
import { aDeal } from '../testing/records'

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map(row => within(row).getAllByRole('cell')[0]!.textContent)
const row = (deal: string) => within(screen.getByRole('link', { name: deal }).closest('tr')!)

const audit = aDeal({ id: 1, name: 'Audit', stage: 'won', probability: 100, close_date: '2026-06-02' })
const brand = aDeal({ id: 2, name: 'Brand', stage: 'proposal', close_date: '2026-05-01', late: true })
const course = aDeal({ id: 3, name: 'Course', stage: 'new' })

test('deals start sorted by close date, with no date last', async () => {
  openApp('/deals', { '/deals': [course, audit, brand] })
  await screen.findByRole('table')
  expect(names()).toEqual(['Brand', 'Audit', 'Course'])
  expect(row('Audit').getByRole('cell', { name: 'Jun 2, 2026' })).toBeInTheDocument()
  expect(row('Course').getByRole('cell', { name: 'No date' })).toBeInTheDocument()
})

test('only a late deal has the Late label', async () => {
  openApp('/deals', { '/deals': [course, audit, brand] })
  await screen.findByRole('table')
  expect(row('Brand').getByText('Late')).toBeInTheDocument()
  expect(screen.getAllByText('Late')).toHaveLength(1)
})

test('a row shows the value and probability, and links to the linked records', async () => {
  const deal = aDeal({
    id: 9,
    value: 12500,
    probability: 60,
    organization: { id: 7, name: 'Acme' },
    contact: { id: 5, name: 'Ana Silva' },
  })
  openApp('/deals', { '/deals': [deal] })
  expect(await screen.findByRole('link', { name: 'Website' })).toHaveAttribute('href', '/deals/9')
  expect(screen.getByRole('link', { name: 'Acme' })).toHaveAttribute('href', '/organizations/7')
  expect(screen.getByRole('link', { name: 'Ana Silva' })).toHaveAttribute('href', '/contacts/5')
  expect(screen.getByRole('cell', { name: '$12,500' })).toBeInTheDocument()
  expect(screen.getByRole('cell', { name: '60%' })).toBeInTheDocument()
})

test('search covers organization, main contact and stage, and stages sort in pipeline order', async () => {
  openApp('/deals', {
    '/deals': [
      { ...audit, organization: { id: 7, name: 'Acme' } },
      { ...brand, contact: { id: 5, name: 'Ana Silva' } },
      course,
    ],
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Stage' }))
  expect(names()).toEqual(['Course', 'Brand', 'Audit'])
  const search = screen.getByRole('searchbox', { name: 'Search deals' })
  for (const [typed, found] of [
    ['acme', 'Audit'],
    ['silva', 'Brand'],
    ['new', 'Course'],
  ] as const) {
    await userEvent.clear(search)
    await userEvent.type(search, typed)
    expect(names()).toEqual([found])
  }
})

test('the first deal is added from the empty screen, then listed', async () => {
  const records: Record<string, unknown> = { '/deals': [], '/contacts': [], '/organizations': [] }
  const { sent } = openApp('/deals', records, () => {
    records['/deals'] = [course]
    return { status: 201, body: course }
  })
  expect(await screen.findByText('No deals yet')).toBeInTheDocument()
  // One beside the title, and one in the empty state.
  await userEvent.click(screen.getAllByRole('button', { name: 'Add deal' })[1]!)
  const form = within(screen.getByRole('dialog', { name: 'Add deal' }))
  await userEvent.type(form.getByLabelText('Name'), 'Course')
  await userEvent.type(form.getByLabelText('Value'), '1,000')
  await userEvent.click(form.getByRole('button', { name: 'Add deal' }))
  expect(await screen.findByRole('link', { name: 'Course' })).toBeInTheDocument()
  expect(screen.getByText('Deal added')).toBeInTheDocument()
  expect(sent).toMatchObject([
    { method: 'POST', path: '/deals', body: { name: 'Course', value: 1000, stage: 'new', probability: 10 } },
  ])
})

test('editing a row sends only what changed, and the row shows it', async () => {
  const records = { '/deals': [brand, course], '/deals/3': course, '/contacts': [], '/organizations': [] }
  const { sent } = openApp('/deals', records, () => {
    const saved = aDeal({ ...course, value: 4500 })
    records['/deals'] = [brand, saved]
    return { status: 200, body: saved }
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit Course' }))
  const value = await screen.findByLabelText('Value')
  await userEvent.clear(value)
  await userEvent.type(value, '4500')
  await userEvent.click(screen.getByRole('button', { name: 'Save deal' }))
  expect(await screen.findByRole('cell', { name: '$4,500' })).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'PATCH', path: '/deals/3', body: { value: 4500 } }])
})

test('deleting a won deal warns about its revenue, then removes it', async () => {
  const records = { '/deals': [audit, brand], '/deals/1': audit }
  const { sent } = openApp('/deals', records, () => {
    records['/deals'] = [brand]
    return { status: 204 }
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Delete Audit' }))
  const question = within(screen.getByRole('alertdialog', { name: 'Delete Audit?' }))
  expect(
    await question.findByText('This deal is won, so its $1,000 will leave the revenue on the dashboard.'),
  ).toBeInTheDocument()
  expect(sent).toEqual([])
  await userEvent.click(question.getByRole('button', { name: 'Delete deal' }))
  expect(await screen.findByText('Deal deleted')).toBeInTheDocument()
  await waitFor(() => expect(names()).toEqual(['Brand']))
  expect(sent).toEqual([{ method: 'DELETE', path: '/deals/1' }])
})
