import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import { stageOf, stageOrder, type Stage } from '../lib/stages'
import { byNumber, byText, columnsFor, DataTable } from './DataTable'

type Deal = {
  id: number
  name: string
  organization: string | null
  stage: Stage
  value: number
  close_date: string | null
}

const deals: Deal[] = [
  { id: 1, name: 'beta', organization: 'Zed Ltd', stage: 'won', value: 900, close_date: '2026-03-01' },
  { id: 2, name: 'Alpha', organization: null, stage: 'new', value: 1000, close_date: null },
  { id: 3, name: 'Gamma', organization: 'acme', stage: 'lost', value: 50, close_date: '2025-12-31' },
  { id: 4, name: 'delta 10', organization: 'Mid', stage: 'proposal', value: 50, close_date: '2026-11-05' },
  { id: 5, name: 'delta 9', organization: null, stage: 'negotiation', value: 7, close_date: '2026-02-01' },
]

const column = columnsFor<Deal>()
const columns = column.columns([
  column.accessor('name', { header: 'Name', sortFn: byText, meta: { search: true } }),
  column.accessor(deal => deal.organization ?? undefined, {
    id: 'organization',
    header: 'Organization',
    sortFn: byText,
    meta: { search: true },
  }),
  column.accessor(deal => stageOf(deal.stage).name, {
    id: 'stage',
    header: 'Stage',
    sortFn: (a, b) => stageOrder(a.original.stage) - stageOrder(b.original.stage),
    meta: { search: true },
  }),
  column.accessor('value', { header: 'Value', sortFn: byNumber }),
  column.accessor(deal => deal.close_date ?? undefined, { id: 'close_date', header: 'Close date', sortFn: byText }),
])

function show(data = deals) {
  const onEdit = vi.fn(),
    onDelete = vi.fn()
  render(
    <DataTable
      label="Deals"
      data={data}
      columns={columns}
      sortedBy="name"
      searchHint="Search"
      empty={<p>No deals yet</p>}
      onEdit={onEdit}
      onDelete={onDelete}
    />,
  )
  return { onEdit, onDelete }
}

const names = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map(row => within(row).getAllByRole('cell')[0]!.textContent)
const heading = (name: string) => screen.getByRole('button', { name })

test('it starts sorted by the column it was given, ignoring case', () => {
  show()
  expect(names()).toEqual(['Alpha', 'beta', 'delta 9', 'delta 10', 'Gamma'])
  expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'ascending')
})

test('a heading sorts by its column, and the other way when clicked again', async () => {
  show()
  await userEvent.click(heading('Value'))
  expect(names().slice(0, 1)).toEqual(['delta 9'])
  expect(names().slice(-2)).toEqual(['beta', 'Alpha'])
  expect(screen.getByRole('columnheader', { name: 'Value' })).toHaveAttribute('aria-sort', 'ascending')
  expect(screen.getByRole('columnheader', { name: 'Name' })).toHaveAttribute('aria-sort', 'none')
  await userEvent.click(heading('Value'))
  expect(names().slice(0, 2)).toEqual(['Alpha', 'beta'])
  await userEvent.click(heading('Value'))
  expect(names().slice(0, 1)).toEqual(['delta 9'])
})

test('stages sort in pipeline order', async () => {
  show()
  await userEvent.click(heading('Stage'))
  expect(names()).toEqual(['Alpha', 'delta 10', 'delta 9', 'beta', 'Gamma'])
  await userEvent.click(heading('Stage'))
  expect(names()).toEqual(['Gamma', 'beta', 'delta 9', 'delta 10', 'Alpha'])
})

test('empty values come last in both directions', async () => {
  show()
  await userEvent.click(heading('Close date'))
  expect(names()).toEqual(['Gamma', 'delta 9', 'beta', 'delta 10', 'Alpha'])
  await userEvent.click(heading('Close date'))
  expect(names()).toEqual(['delta 10', 'beta', 'delta 9', 'Gamma', 'Alpha'])
  await userEvent.click(heading('Organization'))
  await userEvent.click(heading('Organization'))
  expect(names().slice(0, 3)).toEqual(['beta', 'delta 10', 'Gamma'])
})

test('search ignores case, covers the columns it should, and says how many match', async () => {
  show()
  const search = screen.getByRole('searchbox', { name: 'Search deals' })
  await userEvent.type(search, 'ACME')
  expect(names()).toEqual(['Gamma'])
  expect(screen.getByRole('status')).toHaveTextContent('1 of 5')
  await userEvent.clear(search)
  await userEvent.type(search, ' DELTA ')
  expect(names()).toEqual(['delta 9', 'delta 10'])
  await userEvent.clear(search)
  await userEvent.type(search, 'propos')
  expect(names()).toEqual(['delta 10'])
  // Values aren't part of the search.
  await userEvent.clear(search)
  await userEvent.type(search, '900')
  expect(screen.getByText('Nothing matches')).toBeInTheDocument()
})

test('search works when the first record has empty fields', async () => {
  show([deals[1]!, deals[0]!])
  await userEvent.type(screen.getByRole('searchbox'), 'zed')
  expect(names()).toEqual(['beta'])
})

test('each row has edit and delete, and an empty table says so', async () => {
  const { onEdit, onDelete } = show()
  await userEvent.click(screen.getByRole('button', { name: 'Edit beta' }))
  await userEvent.click(screen.getByRole('button', { name: 'Delete Gamma' }))
  expect(onEdit).toHaveBeenCalledWith(deals[0])
  expect(onDelete).toHaveBeenCalledWith(deals[2])
  show([])
  expect(screen.getByText('No deals yet')).toBeInTheDocument()
})
