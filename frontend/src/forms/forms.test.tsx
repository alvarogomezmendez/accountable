import { QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { ContactPage, DealPage } from '../api-types'
import { isoDate } from '../lib/format'
import { createQueryClient } from '../queries'
import { ContactForm } from './ContactForm'
import { DealForm, readDollars, readProbability } from './DealForm'

type Sent = { method: string; path: string; body: unknown }
let sent: Sent[]
let answer: () => { status: number; body: unknown }

const organizations = [
  { id: 1, name: 'Acme' },
  { id: 2, name: 'Zebra' },
]
const contacts = [
  { id: 10, name: 'Ana', organization: { id: 1, name: 'Acme' } },
  { id: 11, name: 'Ben', organization: null },
]

beforeEach(() => {
  // jsdom draws nothing, so the picker needs these.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  )
  Element.prototype.scrollIntoView = () => {}
  Element.prototype.scrollTo = () => {}
  sent = []
  answer = () => ({ status: 200, body: { id: 1 } })
  vi.stubGlobal('fetch', async (path: string, { method, body }: { method: string; body?: string }) => {
    if (method === 'GET') return Response.json(path.endsWith('organizations') ? organizations : contacts)
    sent.push({ method, path, body: JSON.parse(body!) })
    const { status, body: reply } = answer()
    return Response.json(reply, { status })
  })
})
afterEach(() => vi.unstubAllGlobals())

const deal: DealPage = {
  id: 7,
  name: 'Website',
  value: 12500,
  stage: 'proposal',
  probability: 60,
  close_date: '2026-08-01',
  late: false,
  position: 0,
  organization: null,
  contact: null,
  activity_count: 0,
  open_follow_up_count: 0,
}

function show(form: React.ReactNode) {
  render(<QueryClientProvider client={createQueryClient()}>{form}</QueryClientProvider>)
}

const field = (name: string | RegExp) => screen.getByLabelText<HTMLInputElement>(name)
const save = () => userEvent.click(screen.getByRole('button', { name: /^(Add|Save) / }))
const choose = async (picker: string, option: string) => {
  await userEvent.click(screen.getByRole('combobox', { name: new RegExp(picker) }))
  await userEvent.click(await screen.findByRole('option', { name: new RegExp(option) }))
}

test('dollars and percentages as people type them', () => {
  expect(['12500', '$12,500', ' 12 500 ', '0'].map(readDollars)).toEqual([12500, 12500, 12500, 0])
  expect(['', '-5', '12.5', 'ten', '1e5'].map(readDollars)).toEqual(Array(5).fill(undefined))
  expect(['0', '55%', '100'].map(readProbability)).toEqual([0, 55, 100])
  expect(['101', '-1', '5.5', ''].map(readProbability)).toEqual(Array(4).fill(undefined))
})

test('required fields are checked before anything is sent', async () => {
  const onClose = vi.fn()
  show(<DealForm onClose={onClose} />)
  await save()
  expect(await screen.findByText('Enter a name.')).toBeInTheDocument()
  expect(screen.getByText('Enter a value in whole dollars, zero or more.')).toBeInTheDocument()
  expect(field('Name')).toHaveAttribute('aria-invalid', 'true')
  expect(sent).toEqual([])
  expect(onClose).not.toHaveBeenCalled()
})

test('adding sends every field, with empty ones left empty', async () => {
  const onClose = vi.fn()
  show(<DealForm start={{ stage: 'qualified' }} onClose={onClose} />)
  await userEvent.type(field('Name'), 'Website')
  await userEvent.type(field('Value'), '$8,000')
  await save()
  await waitFor(() => expect(onClose).toHaveBeenCalled())
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/api/deals',
      body: {
        name: 'Website',
        value: 8000,
        stage: 'qualified',
        probability: 25,
        close_date: null,
        contact_id: null,
        organization_id: null,
      },
    },
  ])
})

test('editing sends only the fields that changed, and an emptied field is cleared', async () => {
  show(<DealForm record={deal} onClose={() => {}} />)
  await userEvent.clear(field(/^Expected close date/))
  await userEvent.clear(field('Value'))
  await userEvent.type(field('Value'), '9000')
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]).toEqual({ method: 'PATCH', path: '/api/deals/7', body: { value: 9000, close_date: null } })
})

test('a contact form sends only what changed too', async () => {
  const contact: ContactPage = {
    id: 10,
    name: 'Ana',
    email: 'ana@example.com',
    phone: '555-0100',
    job_title: null,
    status: 'lead',
    organization: { id: 1, name: 'Acme' },
    deals: [],
    activity_count: 0,
    open_follow_up_count: 0,
  }
  show(<ContactForm record={contact} onClose={() => {}} />)
  await userEvent.selectOptions(field('Status'), 'Qualified')
  await userEvent.clear(field(/^Phone/))
  await choose('Organization', 'No organization')
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]!.body).toEqual({ status: 'qualified', phone: '', organization_id: null })
})

test("the backend's messages show beside their fields, and what was typed stays", async () => {
  answer = () => ({
    status: 422,
    body: { message: 'Some fields need fixing.', fields: { email: 'Enter an email address like name@example.com.' } },
  })
  const onClose = vi.fn()
  show(<ContactForm onClose={onClose} />)
  await userEvent.type(field('Name'), 'Cara')
  await userEvent.type(field(/^Email/), 'cara')
  await save()
  expect(await screen.findByText('Enter an email address like name@example.com.')).toBeInTheDocument()
  expect(field(/^Email/)).toHaveAttribute('aria-invalid', 'true')
  expect(field('Name')).toHaveValue('Cara')
  expect(onClose).not.toHaveBeenCalled()
})

test('when the backend is gone the form says so, keeps what was typed, and can be sent again', async () => {
  answer = () => {
    throw new TypeError('Failed to fetch')
  }
  const onClose = vi.fn()
  show(<ContactForm onClose={onClose} />)
  await userEvent.type(field('Name'), 'Cara')
  await save()
  expect(await screen.findByRole('alert')).toHaveTextContent(
    "Couldn't save the contact. Check that Accountable is still running, then try again.",
  )
  expect(field('Name')).toHaveValue('Cara')
  answer = () => ({ status: 201, body: { id: 3 } })
  await save()
  await waitFor(() => expect(onClose).toHaveBeenCalled())
})

test('a main contact fills in the organization only when it is empty', async () => {
  show(<DealForm onClose={() => {}} />)
  const organization = () => screen.getByRole('combobox', { name: /^Organization/ })
  await choose('Main contact', 'Ben')
  expect(organization()).toHaveTextContent('No organization')
  await choose('Main contact', 'Ana')
  expect(organization()).toHaveTextContent('Acme')
  await choose('Organization', 'Zebra')
  await choose('Main contact', 'Ben')
  await choose('Main contact', 'Ana')
  expect(organization()).toHaveTextContent('Zebra')
})

test('the picker can be searched by typing', async () => {
  show(<DealForm onClose={() => {}} />)
  await userEvent.click(screen.getByRole('combobox', { name: /^Organization/ }))
  await screen.findByRole('option', { name: 'Acme' })
  await userEvent.type(screen.getByPlaceholderText('Search'), 'ZEB')
  expect(
    within(screen.getByRole('listbox'))
      .getAllByRole('option')
      .map(option => option.textContent),
  ).toEqual(['Zebra'])
})

test('the form shows what a new stage will do', async () => {
  show(<DealForm record={deal} onClose={() => {}} />)
  await userEvent.selectOptions(field('Stage'), 'Won')
  expect(field(/^Probability/)).toHaveValue('100')
  expect(field(/^Probability/)).toBeDisabled()
  expect(field('Close date')).toHaveValue(isoDate())
  await userEvent.selectOptions(field('Stage'), 'Negotiation')
  expect(field(/^Probability/)).toHaveValue('75')
  expect(field(/^Expected close date/)).toHaveValue('2026-08-01')
  await userEvent.selectOptions(field('Stage'), 'Proposal')
  expect(field(/^Probability/)).toHaveValue('60')
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]!.body).toEqual({})
})

test('a probability typed after changing stage is sent, even if it matches the old one', async () => {
  show(<DealForm record={deal} onClose={() => {}} />)
  await userEvent.selectOptions(field('Stage'), 'Negotiation')
  await userEvent.clear(field(/^Probability/))
  await userEvent.type(field(/^Probability/), '60')
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]!.body).toEqual({ stage: 'negotiation', probability: 60, close_date: '2026-08-01' })
})

test('reopening a closed deal clears its date, and closing needs one', async () => {
  show(<DealForm record={{ ...deal, stage: 'won', probability: 100, close_date: '2026-01-05' }} onClose={() => {}} />)
  await userEvent.clear(field('Close date'))
  await save()
  expect(await screen.findByText('A won or lost deal needs a close date.')).toBeInTheDocument()
  await userEvent.selectOptions(field('Stage'), 'New')
  expect(field(/^Expected close date/)).toHaveValue('')
  await save()
  await waitFor(() => expect(sent).toHaveLength(1))
  expect(sent[0]!.body).toEqual({ stage: 'new', probability: 10, close_date: null })
})
