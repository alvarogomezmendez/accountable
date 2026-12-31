import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import { openApp } from '../testing/app'
import { anOrganization } from '../testing/records'

const panel = async (title: string) => within(await screen.findByRole('dialog', { name: title }))

test('adding an organization needs only a name, then closes the panel and says so', async () => {
  const { sent } = openApp('/organizations', { '/organizations': [anOrganization()] })
  await userEvent.click(await screen.findByRole('button', { name: 'Add organization' }))
  const add = await panel('Add organization')
  const submit = () => userEvent.click(add.getByRole('button', { name: 'Add organization' }))
  await submit()
  await waitFor(() => expect(add.getByLabelText('Name')).toHaveAccessibleDescription('Enter a name.'))
  expect(sent).toEqual([])

  await userEvent.type(add.getByLabelText('Name'), 'Zebra')
  await userEvent.type(add.getByLabelText(/^Notes/), 'Met at the fair')
  await submit()
  expect(await screen.findByText('Organization added')).toBeInTheDocument()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(sent).toEqual([
    {
      method: 'POST',
      path: '/organizations',
      body: { name: 'Zebra', website: '', industry: '', notes: 'Met at the fair' },
    },
  ])
})

test('a refused website shows why beside it, and can be corrected', async () => {
  const problem = 'Enter a web address like www.example.com.'
  const { sent } = openApp('/organizations', { '/organizations': [] }, ({ body }) =>
    (body as { website: string }).website.startsWith('ftp')
      ? { status: 422, body: { message: 'Some fields need fixing.', fields: { website: problem } } }
      : { status: 201, body: anOrganization() },
  )
  await userEvent.click((await screen.findAllByRole('button', { name: 'Add organization' }))[0]!)
  const add = await panel('Add organization')
  const submit = () => userEvent.click(add.getByRole('button', { name: 'Add organization' }))
  const website = add.getByLabelText(/^Website/)
  await userEvent.type(add.getByLabelText('Name'), 'Acme')
  await userEvent.type(website, 'ftp://acme.example')
  await submit()
  await waitFor(() => expect(website).toHaveAccessibleDescription(problem))
  expect(website).toBeInvalid()
  expect(website).toHaveFocus()
  expect(website).toHaveValue('ftp://acme.example')

  await userEvent.clear(website)
  await userEvent.type(website, 'acme.example')
  await submit()
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  expect(sent[1]!.body).toMatchObject({ name: 'Acme', website: 'acme.example' })
})

test('saving an edit keeps changes made elsewhere while the form was open', async () => {
  const before = anOrganization({ website: 'https://acme.example', industry: 'Retail', notes: 'Old notes' })
  const records = { '/organizations/1': before }
  const { sent } = openApp('/organizations/1', records)
  await userEvent.click(await screen.findByRole('button', { name: 'Edit' }))
  const edit = await panel('Edit organization')
  const industry = await edit.findByLabelText(/^Industry/)
  expect(industry).toHaveValue('Retail')
  expect(edit.getByLabelText(/^Website/)).toHaveValue('https://acme.example')

  // Coming back to the window loads the record again.
  records['/organizations/1'] = { ...before, name: 'Acme Group' }
  window.dispatchEvent(new Event('visibilitychange'))
  expect(await screen.findByText('Acme Group')).toBeInTheDocument()

  await userEvent.clear(edit.getByLabelText(/^Notes/))
  await userEvent.click(edit.getByRole('button', { name: 'Save organization' }))
  expect(await screen.findByText('Organization saved')).toBeInTheDocument()
  expect(sent).toEqual([{ method: 'PATCH', path: '/organizations/1', body: { notes: '' } }])
})
