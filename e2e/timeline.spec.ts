import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { day, message, panel } from './steps'

const timeline = (page: Page) => page.getByRole('region', { name: 'Timeline' })
const entries = (page: Page) => timeline(page).getByRole('listitem')
const logForm = (page: Page) => page.getByRole('form', { name: 'Log activity' })

test('notes, calls and emails can be logged, edited and deleted', async ({ page, api }) => {
  const deal = await (
    await api.post('/api/deals', { data: { name: 'Timeline deal', value: 100, stage: 'new' } })
  ).json()
  await page.goto(`/deals/${deal.id}`)
  await expect(timeline(page).getByText('Nothing has happened yet')).toBeVisible()

  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(logForm(page).getByText('Enter a description.')).toBeVisible()

  for (const type of ['Note', 'Call', 'Email']) {
    await logForm(page).getByText(type, { exact: true }).click()
    await logForm(page).getByLabel('Description').fill(`${type} about prices`)
    await logForm(page).getByRole('button', { name: 'Log activity' }).click()
    await expect(entries(page).first()).toContainText(`${type} about prices`)
    await expect(entries(page).first()).toContainText('Today, ')
    await expect(logForm(page).getByLabel('Description')).toHaveValue('')
  }
  await expect(entries(page)).toHaveCount(3)

  // Something from yesterday goes below what happened today.
  await logForm(page).getByLabel('Description').fill('Left a message')
  await logForm(page)
    .getByLabel('When')
    .fill(`${day(1)}T10:00`)
  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(logForm(page).getByText("This can't be in the future.")).toBeVisible()
  await logForm(page)
    .getByLabel('When')
    .fill(`${day(-1)}T10:00`)
  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(entries(page).last()).toContainText('Left a message')
  await expect(entries(page).last()).toContainText('Yesterday, 10:00 AM')

  await entries(page).first().getByRole('button', { name: 'Edit activity' }).click()
  const editing = page.getByRole('form', { name: 'Edit activity' })
  await editing.getByText('Call', { exact: true }).click()
  await editing.getByLabel('Description').fill('Agreed the price')
  await editing.getByRole('button', { name: 'Save activity' }).click()
  await expect(entries(page).first()).toContainText('Agreed the price')

  await entries(page).last().getByRole('button', { name: 'Delete activity' }).click()
  const dialog = page.getByRole('alertdialog', { name: 'Delete this note?' })
  await expect(dialog).toContainText('Left a message')
  await dialog.getByRole('button', { name: 'Delete activity' }).click()
  await expect(entries(page)).toHaveCount(3)

  await page.reload()
  await expect(entries(page)).toHaveCount(3)
  await expect(entries(page).first()).toContainText('Agreed the price')
})

test('a follow-up can be marked done and reopened in the timeline', async ({ page }) => {
  await page.goto('/contacts/1')
  await logForm(page).getByLabel('Description').fill('Ring about the workshop')
  await logForm(page).getByLabel('Follow-up date').fill(day(-2))
  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  const entry = entries(page).filter({ hasText: 'Ring about the workshop' })
  await expect(entry).toContainText('Overdue')
  await entry.getByRole('button', { name: 'Mark done' }).click()
  await expect(entry).toContainText('Done')
  await expect(entry).not.toContainText('Overdue')
  await page.reload()
  await entry.getByRole('button', { name: 'Reopen' }).click()
  await expect(entry).toContainText('Overdue')
})

test("a stage change appears by itself, and a contact shows their deals' activity", async ({ page, api }) => {
  const contact = await (await api.post('/api/contacts', { data: { name: 'Timeline contact' } })).json()
  const deal = await (
    await api.post('/api/deals', {
      data: { name: 'Linked deal', value: 100, stage: 'proposal', contact_id: contact.id },
    })
  ).json()
  await page.goto(`/deals/${deal.id}`)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await panel(page).getByLabel('Stage').selectOption('Negotiation')
  await panel(page).getByRole('button', { name: 'Save deal' }).click()
  await expect(message(page, 'Deal saved')).toBeVisible()
  await expect(entries(page)).toHaveText([/Moved from Proposal to Negotiation/])
  await expect(entries(page).getByRole('button')).toHaveCount(0)
  await logForm(page).getByLabel('Description').fill('Talked about dates')
  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(entries(page)).toHaveCount(2)

  await page.getByRole('link', { name: 'Timeline contact' }).click()
  await expect(entries(page)).toHaveText([/Talked about dates/, /Moved from Proposal to Negotiation/])
  await logForm(page).getByLabel('Description').fill('About them')
  await logForm(page).getByRole('button', { name: 'Log activity' }).click()
  await expect(entries(page).first()).toContainText('About them')
  await expect(entries(page).first().getByRole('link')).toHaveCount(0)
  await entries(page).nth(1).getByRole('link', { name: 'Linked deal' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Linked deal' })).toBeVisible()
})
