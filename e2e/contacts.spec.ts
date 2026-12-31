import { expect, test } from './fixtures'
import { alphabetically, confirmDelete, isSorted, message, names, panel, pick, row, search } from './steps'

test('a contact can be added, found, edited and deleted from the table', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('button', { name: 'Add contact' }).click()
  await panel(page).getByLabel('Name').fill('Zelda Quist')
  await pick(page, 'Organization', 'Quillstack')
  await panel(page).getByLabel('Email').fill('zelda@example.com')
  await expect(panel(page).getByLabel('Status')).toHaveValue('lead')
  await panel(page).getByRole('button', { name: 'Add contact' }).click()
  await expect(message(page, 'Contact added')).toBeVisible()

  for (const words of ['zelda', 'QUIST', 'zelda@']) {
    await search(page, words)
    await expect.poll(() => names(page)).toEqual(['Zelda Quist'])
  }
  await expect(row(page, 'Zelda Quist')).toContainText('Quillstack')
  await expect(row(page, 'Zelda Quist')).toContainText('Lead')

  await page.getByRole('button', { name: 'Edit Zelda Quist' }).click()
  await panel(page).getByLabel('Job title').fill('Printer')
  await panel(page).getByLabel('Status').selectOption('Qualified')
  await panel(page).getByRole('button', { name: 'Save contact' }).click()
  await expect(message(page, 'Contact saved')).toBeVisible()
  await page.reload()
  await expect(row(page, 'Zelda Quist')).toContainText('Printer')
  await expect(row(page, 'Zelda Quist')).toContainText('Qualified')

  await page.getByRole('button', { name: 'Delete Zelda Quist' }).click()
  await confirmDelete(page, 'Zelda Quist', 'No deals or activities are linked to them.')
  await page.reload()
  await expect(row(page, 'Marcus Bell')).toBeVisible()
  await expect(row(page, 'Zelda Quist')).toHaveCount(0)
})

test('columns sort both ways', async ({ page }) => {
  await page.goto('/contacts')
  await expect(page.getByRole('row')).toHaveCount(61)
  expect(isSorted(await names(page), alphabetically)).toBe(true)
  await page.getByRole('button', { name: 'Status' }).click()
  const statuses = async () => [...new Set(await page.locator('tbody tr td:nth-child(6)').allInnerTexts())]
  expect(await statuses()).toEqual(['Lead', 'Qualified', 'Customer'])
  await page.getByRole('button', { name: 'Status' }).click()
  expect(await statuses()).toEqual(['Customer', 'Qualified', 'Lead'])
})

test('the status filter works with search, and stays after a refresh', async ({ page }) => {
  await page.goto('/contacts')
  const filter = page.getByRole('navigation', { name: 'Filter by status' })
  await filter.getByRole('link', { name: 'Customer' }).click()
  await expect(page).toHaveURL(/\/contacts\?status=customer$/)
  const statuses = async () => [...new Set(await page.locator('tbody tr td:nth-child(6)').allInnerTexts())]
  await expect.poll(statuses).toEqual(['Customer'])
  await search(page, 'tidewater')
  await expect.poll(() => names(page)).toEqual(['Ines Duarte', 'Marcus Bell'])
  await page.reload()
  await expect.poll(statuses).toEqual(['Customer'])
  await filter.getByRole('link', { name: 'All' }).click()
  await search(page, 'tidewater')
  await expect.poll(() => names(page)).toEqual(['Ines Duarte', 'Marcus Bell', 'Paul Renner'])
})

test('their page opens their organization and deals, and deleting them keeps both', async ({ page, api }) => {
  await page.goto('/contacts')
  await row(page, 'Marcus Bell').getByRole('link', { name: 'Marcus Bell' }).click()
  await page.getByRole('link', { name: 'Tidewater Logistics' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tidewater Logistics' })).toBeVisible()
  await page.goBack()
  await page
    .getByRole('region', { name: 'Deals' })
    .getByRole('link', { name: /Driver handbook/ })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Driver handbook' })).toBeVisible()
  await page.goBack()

  const { deals, activity_count, open_follow_up_count } = await (
    await api.get(new URL(page.url()).pathname.replace('/contacts', '/api/contacts'))
  ).json()
  expect([deals.length, open_follow_up_count]).toEqual([3, 0])
  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  const activities = activity_count === 1 ? 'activity will be' : 'activities will all be'
  await confirmDelete(
    page,
    'Marcus Bell',
    `Their 3 deals will be kept, without a main contact. Their own ${activity_count} ${activities} deleted.`,
  )
  await expect(page).toHaveURL('/contacts')
  await expect(row(page, 'Ines Duarte')).toBeVisible()
  await expect(row(page, 'Marcus Bell')).toHaveCount(0)
  await page.goto('/deals')
  await expect(row(page, 'Driver handbook')).toContainText('Tidewater Logistics')
  await expect(row(page, 'Driver handbook')).not.toContainText('Marcus Bell')
})
