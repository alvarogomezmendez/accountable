import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { openApp } from '../testing/app'
import { aContact, aDeal, anActivity } from '../testing/records'

beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-17T09:42') }))
afterEach(() => void vi.useRealTimers())

const form = async (name: string) => within(await screen.findByRole('form', { name }))
const retype = async (field: HTMLElement, text: string) => {
  await userEvent.clear(field)
  await userEvent.type(field, text)
}

test('logging a call with a follow-up on a contact, then the form is ready for the next one', async () => {
  const { sent } = openApp('/contacts/1', { '/contacts/1': aContact(), '/contacts/1/timeline': [] })
  const log = await form('Log activity')
  expect(log.getByRole('radio', { name: 'Note' })).toBeChecked()
  await userEvent.click(log.getByRole('radio', { name: 'Call' }))
  await userEvent.type(log.getByLabelText('Description'), 'Talked about prices')
  await userEvent.type(log.getByLabelText(/^Follow-up date/), '2026-06-20')
  await userEvent.click(log.getByRole('button', { name: 'Log activity' }))

  expect(await screen.findByText('Activity logged')).toBeInTheDocument()
  // Without a time, the backend uses the moment it's saved.
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/activities',
      body: {
        type: 'call',
        description: 'Talked about prices',
        occurred_at: null,
        follow_up_date: '2026-06-20',
        contact_id: 1,
      },
    },
  ])
  expect(log.getByLabelText('Description')).toHaveValue('')
  expect(log.getByLabelText(/^Follow-up date/)).toHaveValue('')
  expect(log.getByRole('radio', { name: 'Note' })).toBeChecked()
})

test('an activity on a deal starts as now, and can be given an earlier time', async () => {
  const { sent } = openApp('/deals/1', { '/deals/1': aDeal(), '/deals/1/timeline': [] })
  const log = await form('Log activity')
  expect(log.getByLabelText('When')).toHaveValue('2026-06-17T09:42')
  await userEvent.type(log.getByLabelText('Description'), 'Sent the proposal')
  await retype(log.getByLabelText('When'), '2026-06-16T15:00')
  await userEvent.click(log.getByRole('button', { name: 'Log activity' }))

  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]!.body).toEqual({
    type: 'note',
    description: 'Sent the proposal',
    occurred_at: new Date('2026-06-16T15:00').toISOString(),
    follow_up_date: null,
    deal_id: 1,
  })
})

test('a description and a time that has passed are needed before anything is sent', async () => {
  const { sent } = openApp('/contacts/1', { '/contacts/1': aContact(), '/contacts/1/timeline': [] })
  const log = await form('Log activity')
  const submit = () => userEvent.click(log.getByRole('button', { name: 'Log activity' }))
  await userEvent.type(log.getByLabelText('Description'), '   ')
  await retype(log.getByLabelText('When'), '2026-06-17T09:43')
  await submit()
  expect(await log.findByText('Enter a description.')).toBeInTheDocument()
  expect(log.getByLabelText('When')).toHaveAccessibleDescription(/can't be in the future/)

  await userEvent.clear(log.getByLabelText('When'))
  await submit()
  await waitFor(() => expect(log.getByLabelText('When')).toHaveAccessibleDescription('Enter a date and time.'))
  expect(sent).toEqual([])
})

test('editing an activity sends only what changed, and an emptied follow-up date is cleared', async () => {
  const activity = anActivity({ type: 'email', occurred_at: '2026-06-10T12:00:30Z', follow_up_date: '2026-06-18' })
  const { sent } = openApp('/contacts/1', { '/contacts/1': aContact(), '/contacts/1/timeline': [activity] })
  const openEdit = async () => {
    await userEvent.click(await screen.findByRole('button', { name: 'Edit activity' }))
    return form('Edit activity')
  }
  let edit = await openEdit()
  expect(edit.getByRole('radio', { name: 'Email' })).toBeChecked()
  expect(edit.getByLabelText('Description')).toHaveValue('Asked for a quote')
  await userEvent.clear(edit.getByLabelText(/^Follow-up date/))
  await userEvent.click(edit.getByRole('button', { name: 'Save activity' }))
  expect(await screen.findByText('Activity saved')).toBeInTheDocument()
  expect(screen.queryByRole('form', { name: 'Edit activity' })).not.toBeInTheDocument()

  edit = await openEdit()
  await retype(edit.getByLabelText('When'), '2026-06-09T08:00')
  await userEvent.click(edit.getByRole('button', { name: 'Save activity' }))
  await waitFor(() => expect(sent).toHaveLength(2))
  expect(sent).toEqual([
    { method: 'PATCH', path: '/activities/1', body: { follow_up_date: null } },
    { method: 'PATCH', path: '/activities/1', body: { occurred_at: new Date('2026-06-09T08:00').toISOString() } },
  ])
})

test('canceling an edit leaves the activity as it was', async () => {
  const { sent } = openApp('/contacts/1', { '/contacts/1': aContact(), '/contacts/1/timeline': [anActivity()] })
  await userEvent.click(await screen.findByRole('button', { name: 'Edit activity' }))
  const edit = await form('Edit activity')
  await retype(edit.getByLabelText('Description'), 'Something else')
  await userEvent.click(edit.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('form', { name: 'Edit activity' })).not.toBeInTheDocument()
  expect(screen.getByText('Asked for a quote')).toBeInTheDocument()
  expect(sent).toEqual([])
})

test("an activity that can't be saved says why, and what was typed stays", async () => {
  let refusal: { message: string; fields: Record<string, string> } = {
    message: 'Some fields need fixing.',
    fields: { description: 'Use 5,000 characters or fewer.' },
  }
  openApp('/contacts/1', { '/contacts/1': aContact(), '/contacts/1/timeline': [] }, () => ({
    status: 422,
    body: refusal,
  }))
  const log = await form('Log activity')
  await userEvent.type(log.getByLabelText('Description'), 'A long story')
  await userEvent.click(log.getByRole('button', { name: 'Log activity' }))
  expect(await log.findByText('Use 5,000 characters or fewer.')).toBeInTheDocument()

  // About something that isn't a field of the form.
  refusal = { message: "This contact doesn't exist.", fields: { contact_id: 'Choose another contact.' } }
  await userEvent.click(log.getByRole('button', { name: 'Log activity' }))
  expect(await log.findByRole('alert')).toHaveTextContent("Couldn't save the activity. This contact doesn't exist.")
  expect(log.getByLabelText('Description')).toHaveValue('A long story')
  expect(screen.queryByText('Activity logged')).not.toBeInTheDocument()
})
