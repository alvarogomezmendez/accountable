import { expect, test } from './fixtures'
import { alphabetically, confirmDelete, isSorted, message, names, panel, row, search } from './steps'

test('an organization can be added, found, edited and deleted from the table', async ({ page, allowed }) => {
  allowed.errors.push(/status of 422/)
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  const form = panel(page)
  await expect(form.getByLabel('Name')).toBeFocused()

  await form.getByRole('button', { name: 'Add organization' }).click()
  await expect(form.getByText('Enter a name.')).toBeVisible()

  await form.getByLabel('Name').fill('Zebra Printing')
  await form.getByLabel('Website').fill('ftp://zebra')
  await form.getByLabel('Industry').fill('Print')
  await form.getByRole('button', { name: 'Add organization' }).click()
  await expect(form.getByText('Enter a website address like www.example.com.')).toBeVisible()
  await expect(form.getByLabel('Name')).toHaveValue('Zebra Printing')
  await form.getByLabel('Website').fill('zebra.example.com')
  await form.getByRole('button', { name: 'Add organization' }).click()
  await expect(message(page, 'Organization added')).toBeVisible()
  await expect(form).toBeHidden()

  await search(page, 'ZEBRA')
  await expect.poll(() => names(page)).toEqual(['Zebra Printing'])
  await expect(row(page, 'Zebra Printing').getByRole('link', { name: 'zebra.example.com' })).toHaveAttribute(
    'href',
    'https://zebra.example.com',
  )

  await page.getByRole('button', { name: 'Edit Zebra Printing' }).click()
  await panel(page).getByLabel('Name').fill('Zebra Press')
  await panel(page).getByLabel('Notes').fill('Ring before noon')
  await panel(page).getByRole('button', { name: 'Save organization' }).click()
  await expect(message(page, 'Organization saved')).toBeVisible()

  await page.reload()
  await search(page, 'press')
  await expect(row(page, 'Zebra Press')).toContainText('Print')
  await page.getByRole('button', { name: 'Delete Zebra Press' }).click()
  await confirmDelete(page, 'Zebra Press', 'No contacts or deals are linked to it.')
  await expect(page.getByText('Nothing matches')).toBeVisible()
  await page.reload()
  await expect(row(page, 'Zebra Press')).toHaveCount(0)
})

test('columns sort both ways', async ({ page }) => {
  await page.goto('/organizations')
  await expect(page.getByRole('row')).toHaveCount(26)
  expect(isSorted(await names(page), alphabetically)).toBe(true)
  await page.getByRole('button', { name: 'Name', exact: true }).click()
  expect(isSorted((await names(page)).reverse(), alphabetically)).toBe(true)
  await page.getByRole('button', { name: 'Open value' }).click()
  const values = async () =>
    (await page.locator('tbody tr td:nth-child(6)').allInnerTexts()).map(text => Number(text.replace(/\D/g, '')))
  expect(await values()).toEqual((await values()).toSorted((a, b) => a - b))
  await page.getByRole('button', { name: 'Open value' }).click()
  expect(await values()).toEqual((await values()).toSorted((a, b) => b - a))
  await page.getByRole('button', { name: 'Website' }).click()
  expect((await names(page)).at(-1)).toBe('Thistle and Thread')
})

test('its page opens its contacts and deals, and deleting it keeps them', async ({ page }) => {
  await page.goto('/organizations')
  await row(page, 'Kestrel Hotels').getByRole('link', { name: 'Kestrel Hotels' }).click()
  await expect(page.getByRole('link', { name: 'kestrelhotels.example.com' })).toBeVisible()
  await page
    .getByRole('region', { name: 'Contacts' })
    .getByRole('link', { name: /Amelia Stone/ })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Amelia Stone' })).toBeVisible()
  await page.goBack()
  await page
    .getByRole('region', { name: 'Deals' })
    .getByRole('link', { name: /Booking site redesign/ })
    .click()
  await expect(page.getByRole('heading', { level: 1, name: 'Booking site redesign' })).toBeVisible()
  await page.goBack()

  // A deal added from here starts with this organization.
  await page.getByRole('button', { name: 'Add deal' }).click()
  await expect(panel(page).getByRole('combobox', { name: 'Organization' })).toHaveText('Kestrel Hotels')
  await panel(page).getByRole('button', { name: 'Cancel' }).click()

  await page.getByRole('button', { name: 'Delete', exact: true }).click()
  await confirmDelete(page, 'Kestrel Hotels', 'Its 3 contacts and 5 deals will be kept, without an organization.')
  await expect(page).toHaveURL('/organizations')
  await expect(row(page, 'Harbor Street Clinics')).toBeVisible()
  await expect(row(page, 'Kestrel Hotels')).toHaveCount(0)
  await page.goto('/contacts')
  await expect(row(page, 'Amelia Stone')).not.toContainText('Kestrel Hotels')
  await page.goto('/deals')
  await expect(row(page, 'Booking site redesign')).toBeVisible()
})
