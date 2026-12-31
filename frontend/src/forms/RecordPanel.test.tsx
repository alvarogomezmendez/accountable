import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, test, vi } from 'vitest'
import { openApp } from '../testing/app'
import { aContact, aDeal, anOrganization } from '../testing/records'

afterEach(() => void vi.useRealTimers())

const acme = { id: 1, name: 'Acme' }
const panel = async (title: string) => within(await screen.findByRole('dialog', { name: title }))
const click = async (name: string) => userEvent.click(await screen.findByRole('button', { name }))

test("a record that can't be loaded for editing says so, and can be tried again", async () => {
  const records: Record<string, unknown> = { '/deals': [aDeal()], '/contacts': [], '/organizations': [] }
  openApp('/deals', records)
  await click('Edit Website')
  const edit = await panel('Edit deal')
  expect(await edit.findByRole('alert')).toHaveTextContent("Couldn't load the deal")
  records['/deals/1'] = aDeal({ value: 12500 })
  await userEvent.click(edit.getByRole('button', { name: 'Try again' }))
  expect(await edit.findByLabelText('Value')).toHaveValue('12,500')
})

test('a deal added as won closes today, and not on a later date', async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-17T09:42') })
  const { sent } = openApp('/pipeline', { '/deals': [aDeal()], '/contacts': [], '/organizations': [] })
  await click('Add deal to Won')
  const add = await panel('Add deal')
  const closed = add.getByLabelText('Close date')
  expect(add.getByLabelText('Stage')).toHaveValue('won')
  expect(add.getByLabelText('Stage')).toHaveAccessibleDescription('The main contact becomes a customer.')
  expect(closed).toHaveValue('2026-06-17')
  await userEvent.type(add.getByLabelText('Name'), 'Training')
  await userEvent.type(add.getByLabelText('Value'), '900')
  await userEvent.clear(closed)
  await userEvent.type(closed, '2026-06-18')
  await userEvent.click(add.getByRole('button', { name: 'Add deal' }))
  await waitFor(() => expect(closed).toHaveAccessibleDescription(/can't have a close date in the future/))
  expect(sent).toEqual([])
})

test('the panel starts in the first field, and only closes when asked to', async () => {
  openApp('/organizations', { '/organizations': [anOrganization()] })
  await click('Add organization')
  const name = (await panel('Add organization')).getByLabelText('Name')
  expect(name).toHaveFocus()
  await userEvent.type(name, 'Zebra')
  // A click beside the panel would lose what was typed.
  fireEvent.pointerDown(document.body)
  fireEvent.click(document.body)
  // Closing waits for the click to be over.
  await new Promise(resolve => setTimeout(resolve))
  expect(screen.getByRole('dialog')).toBeInTheDocument()
  expect(name).toHaveValue('Zebra')

  await click('Close')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  await click('Add organization')
  await userEvent.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

test('a picker points screen readers to its list while it is open', async () => {
  openApp('/contacts', { '/contacts': [aContact()], '/organizations': [acme] })
  await click('Add contact')
  const picker = (await panel('Add contact')).getByRole('combobox', { name: /^Organization/ })
  expect(picker).not.toHaveAttribute('aria-controls')
  await userEvent.click(picker)
  const list = await screen.findByRole('listbox')
  expect(within(list).getByRole('option', { name: 'Acme' })).toBeInTheDocument()
  expect(picker).toHaveAttribute('aria-expanded', 'true')
  expect(picker).toHaveAttribute('aria-controls', list.id)
})
