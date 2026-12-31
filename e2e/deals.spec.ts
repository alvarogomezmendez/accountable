import { expect, test } from './fixtures'
import { confirmDelete, day, isSorted, message, names, panel, pick, row, search } from './steps'

test('a deal can be added, found, edited and deleted from the table', async ({ page }) => {
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  await panel(page).getByLabel('Name').fill('Zeppelin tour')
  await panel(page).getByLabel('Value').fill('$12,500')
  await pick(page, 'Main contact', 'Marcus Bell')
  await expect(panel(page).getByRole('combobox', { name: 'Organization' })).toHaveText('Tidewater Logistics')
  await panel(page).getByLabel('Stage').selectOption('Proposal')
  await expect(panel(page).getByLabel('Probability')).toHaveValue('50')
  await panel(page).getByLabel('Probability').fill('65')
  await panel(page).getByLabel('Expected close date').fill(day(-3))
  await panel(page).getByRole('button', { name: 'Add deal' }).click()
  await expect(message(page, 'Deal added')).toBeVisible()

  await search(page, 'zeppelin')
  const deal = row(page, 'Zeppelin tour')
  for (const text of ['Tidewater Logistics', 'Marcus Bell', 'Proposal', '$12,500', '65%', 'Late'])
    await expect(deal).toContainText(text)

  await page.getByRole('button', { name: 'Edit Zeppelin tour' }).click()
  await panel(page).getByLabel('Expected close date').fill('')
  await panel(page).getByLabel('Value').fill('0')
  await panel(page).getByRole('button', { name: 'Save deal' }).click()
  await expect(message(page, 'Deal saved')).toBeVisible()
  await page.reload()
  await search(page, 'zeppelin')
  await expect(deal).toContainText('$0')
  await expect(deal).toContainText('No date')
  await expect(deal).toContainText('65%')
  await expect(deal.getByText('Late')).toHaveCount(0)

  await page.getByRole('button', { name: 'Delete Zeppelin tour' }).click()
  await expect(page.getByRole('alertdialog')).not.toContainText('revenue')
  await confirmDelete(page, 'Zeppelin tour', 'Its organization and contact will be kept.')
  await page.reload()
  await expect(row(page, 'Patient portal')).toBeVisible()
  await expect(row(page, 'Zeppelin tour')).toHaveCount(0)
})

test('columns sort both ways, with stages in order and no date last', async ({ page }) => {
  await page.goto('/deals')
  await expect(page.getByRole('row')).toHaveCount(71)
  await expect(page.getByRole('columnheader', { name: 'Close date' })).toHaveAttribute('aria-sort', 'ascending')
  const dates = async () =>
    (await page.locator('tbody tr td:nth-child(7)').allInnerTexts()).map(text => text.replace(/\s*Late/, ''))
  const inOrder = (texts: string[], sign: number) =>
    isSorted(
      texts.filter(text => text !== 'No date'),
      (a, b) => sign * (Date.parse(a) - Date.parse(b)),
    )
  const oldest = await dates()
  expect(oldest.slice(-2)).toEqual(['No date', 'No date'])
  expect(inOrder(oldest, 1)).toBe(true)
  await page.getByRole('button', { name: 'Close date' }).click()
  const newest = await dates()
  expect(newest.slice(-2)).toEqual(['No date', 'No date'])
  expect(inOrder(newest, -1)).toBe(true)
  await page.getByRole('button', { name: 'Stage' }).click()
  const stages = async () => [
    ...new Set((await page.locator('tbody tr td:nth-child(4)').allInnerTexts()).map(text => text.trim())),
  ]
  expect(await stages()).toEqual(['New', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'])
})

test('deleting a won deal warns that its revenue will leave the dashboard', async ({ page }) => {
  await page.goto('/deals')
  await search(page, 'warehouse signage')
  await page.getByRole('button', { name: 'Delete Warehouse signage' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(dialog).toContainText('This deal is won, so its $34,000 will leave the revenue on the dashboard.')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect.poll(() => names(page)).toEqual(['Warehouse signage'])
})

test('a failed save keeps what was typed', async ({ page, allowed }) => {
  allowed.errors.push(/status of 500/)
  await page.goto('/deals')
  await page.getByRole('button', { name: 'Add deal' }).click()
  await panel(page).getByLabel('Name').fill('Unlucky')
  await panel(page).getByLabel('Value').fill('700')
  await page.route('**/api/deals', route =>
    route.request().method() === 'POST' ? route.fulfill({ status: 500, body: '' }) : route.continue(),
  )
  await panel(page).getByRole('button', { name: 'Add deal' }).click()
  await expect(panel(page).getByRole('alert')).toHaveText(
    "Couldn't save the deal. Check that Accountable is still running, then try again.",
  )
  await expect(panel(page).getByLabel('Name')).toHaveValue('Unlucky')
  await expect(panel(page).getByLabel('Value')).toHaveValue('700')
  await expect(message(page, 'Deal added')).toHaveCount(0)
})

test('its page shows it is late, links to its records, and can delete it', async ({ page }) => {
  await page.goto('/deals')
  await row(page, 'Operations review').getByRole('link', { name: 'Operations review' }).click()
  await expect(page.getByText('Late', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Figures' })).toContainText('$38,000')
  await expect(page.getByRole('link', { name: 'Tidewater Logistics' })).toHaveAttribute('href', '/organizations/4')
  await expect(page.getByRole('link', { name: 'Marcus Bell' })).toBeVisible()
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await confirmDelete(page, 'Operations review', 'including 1 open follow-up, will all be deleted.')
  await expect(page).toHaveURL('/deals')
  await expect(row(page, 'Patient portal')).toBeVisible()
  await expect(row(page, 'Operations review')).toHaveCount(0)
})
