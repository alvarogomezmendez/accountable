import { expect, test } from './fixtures'
import { row } from './steps'

test('the sidebar opens every section, each at its own address', async ({ page }) => {
  await page.goto('/')
  for (const [name, path] of [
    ['Organizations', '/organizations'],
    ['Contacts', '/contacts'],
    ['Deals', '/deals'],
    ['Pipeline', '/pipeline'],
    ['Dashboard', '/'],
  ] as const) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name }).click()
    await expect(page).toHaveURL(path)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page).toHaveTitle(`${name} | Accountable`)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  }
})

test('every record opens from its address', async ({ page }) => {
  for (const [path, name] of [
    ['/organizations/10', 'Kestrel Hotels'],
    ['/contacts/1', 'Priya Nair'],
    ['/deals/16', 'Booking site redesign'],
  ] as const) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await expect(page).toHaveTitle(`${name} | Accountable`)
  }
})

test('back and forward work, with the status filter on', async ({ page }) => {
  await page.goto('/contacts')
  await page.getByRole('link', { name: 'Qualified', exact: true }).click()
  await expect(row(page, 'Kofi Mensah')).toBeVisible()
  await expect(row(page, 'Marcus Bell')).toHaveCount(0)
  await row(page, 'Kofi Mensah').getByRole('link', { name: 'Kofi Mensah' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Kofi Mensah' })).toBeVisible()
  await page.getByRole('link', { name: 'Longhaul Freight' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Longhaul Freight' })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Kofi Mensah' })).toBeVisible()
  await page.goBack()
  await expect(page).toHaveURL('/contacts?status=qualified')
  await expect(row(page, 'Marcus Bell')).toHaveCount(0)
  await page.goBack()
  await expect(row(page, 'Marcus Bell')).toBeVisible()
  await page.goForward()
  await expect(row(page, 'Marcus Bell')).toHaveCount(0)
})

test('an unknown record or address says so, with a link back', async ({ page, allowed }) => {
  allowed.errors.push(/status of 404/)
  for (const [section, name] of [
    ['organizations', 'Organizations'],
    ['contacts', 'Contacts'],
    ['deals', 'Deals'],
  ] as const) {
    for (const id of ['99999', 'words']) {
      await page.goto(`/${section}/${id}`)
      await expect(page.getByRole('heading', { name: 'Not found' })).toBeVisible()
    }
    await page.getByRole('link', { name: `Back to ${section}` }).click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  }
  await page.goto('/nowhere')
  await page.getByRole('link', { name: 'Back to the dashboard' }).click()
  await expect(page).toHaveURL('/')
})
