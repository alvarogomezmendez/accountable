import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { message, panel, row, search } from './steps'

const column = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const cards = (page: Page, name: string) => column(page, name).getByRole('listitem')
const card = (page: Page, name: string) => page.getByRole('listitem').filter({ hasText: name })
const namesIn = async (page: Page, stage: string) =>
  (await cards(page, stage).allInnerTexts()).map(
    text =>
      text
        .split('\n')
        .map(line => line.trim())
        .filter(line => line && line !== 'Late')[1],
  )
const total = (page: Page, name: string) =>
  page
    .getByRole('group', { name })
    .innerText()
    .then(text => text.split('\n').at(-1))

/** Drags a card onto the top half of another, or into a column's empty space. */
async function drag(page: Page, name: string, to: { above: string } | { column: string }) {
  await card(page, name).scrollIntoViewIfNeeded()
  const from = (await card(page, name).boundingBox())!
  const target = 'above' in to ? card(page, to.above) : column(page, to.column).getByRole('list')
  const box = (await target.boundingBox())!
  const y = 'above' in to ? box.y + 12 : box.y + 60
  await page.mouse.move(from.x + 40, from.y + 40)
  await page.mouse.down()
  await page.mouse.move(from.x + 48, from.y + 48, { steps: 4 })
  await page.mouse.move(box.x + 48, y + 20, { steps: 12 })
  await page.mouse.move(box.x + 48, y, { steps: 4 })
  await page.mouse.up()
}

const saved = (page: Page) => page.waitForResponse(response => response.url().endsWith('/move') && response.ok())

test('a card dragged to another column takes its stage, and stays where it was dropped', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(cards(page, 'Negotiation')).toHaveCount(6)
  expect(await total(page, 'Open pipeline')).toBe('$886,500')
  expect(await total(page, 'Expected revenue')).toBe('$425,800')

  const save = saved(page)
  await drag(page, 'Design system', { above: 'Rebrand and launch' })
  await expect
    .poll(() => namesIn(page, 'Negotiation'))
    .toEqual([
      'Patient portal',
      'Support retainer',
      'Design system',
      'Rebrand and launch',
      'Site inspection app',
      'Show home signage',
      'Care team training',
    ])
  await expect(column(page, 'Negotiation')).toContainText('$352,500')
  await expect(column(page, 'Proposal')).toContainText('6 deals')
  await expect(card(page, 'Design system')).toContainText('75%')
  expect(await total(page, 'Open pipeline')).toBe('$886,500')
  // 54,000 at 75% and no longer at 50%.
  expect(await total(page, 'Expected revenue')).toBe('$439,300')
  await save

  await page.reload()
  await expect
    .poll(async () => (await namesIn(page, 'Negotiation')).slice(1, 4))
    .toEqual(['Support retainer', 'Design system', 'Rebrand and launch'])
  await page.goto('/deals')
  await search(page, 'design system')
  await expect(row(page, 'Design system')).toContainText('Negotiation')
  await expect(row(page, 'Design system')).toContainText('75%')
})

test('a card can change place within its column', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(cards(page, 'Qualified')).toHaveCount(8)
  const before = await column(page, 'Qualified').locator('> div').first().innerText()
  const save = saved(page)
  await drag(page, 'Intranet rollout', { above: 'Reporting build' })
  await expect
    .poll(async () => (await namesIn(page, 'Qualified')).slice(0, 3))
    .toEqual(['Intranet rollout', 'Reporting build', 'Manager coaching'])
  await save
  await page.reload()
  await expect
    .poll(async () => (await namesIn(page, 'Qualified')).slice(0, 3))
    .toEqual(['Intranet rollout', 'Reporting build', 'Manager coaching'])
  await expect(card(page, 'Intranet rollout')).toContainText('30%')
  expect(await column(page, 'Qualified').locator('> div').first().innerText()).toBe(before)
})

test('cards can be moved with the keyboard', async ({ page }) => {
  await page.goto('/pipeline')
  await card(page, 'Process mapping').getByRole('link').focus()
  const save = saved(page)
  await page.keyboard.press('Space')
  await expect(page.getByText('Picked up Process mapping')).toBeAttached()
  await page.keyboard.press('ArrowUp')
  await page.waitForTimeout(250)
  await page.keyboard.press('ArrowLeft')
  await page.waitForTimeout(250)
  await page.keyboard.press('Space')
  await save
  await expect.poll(async () => (await namesIn(page, 'Qualified')).includes('Process mapping')).toBe(true)
  const order = await namesIn(page, 'Qualified')
  await page.reload()
  await expect.poll(() => namesIn(page, 'Qualified')).toEqual(order)
})

test('totals change before the save finishes, and quick moves are saved in order', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(cards(page, 'New')).toHaveCount(7)
  const waiting: (() => void)[] = []
  const sent: string[] = []
  await page.route('**/move', async route => {
    sent.push(route.request().postDataJSON().stage)
    await new Promise<void>(resolve => waiting.push(resolve))
    await route.continue()
  })
  await drag(page, 'Website audit', { column: 'Won' })
  await expect(cards(page, 'New')).toHaveCount(6)
  await expect(column(page, 'Won')).toContainText('$730,500')
  await expect(card(page, 'Website audit')).toContainText('100%')
  await drag(page, 'Website audit', { column: 'Lost' })
  await expect(column(page, 'Won')).toContainText('$724,500')
  await expect(card(page, 'Website audit')).toContainText('0%')
  await expect.poll(() => sent).toEqual(['won'])
  waiting.shift()!()
  await expect.poll(() => sent).toEqual(['won', 'lost'])
  const save = saved(page)
  waiting.shift()!()
  await save
  await page.goto('/deals')
  await search(page, 'website audit')
  await expect(row(page, 'Website audit')).toContainText('Lost')
})

test('a move that fails goes back, with a message', async ({ page, allowed }) => {
  allowed.errors.push(/status of 500/)
  await page.goto('/pipeline')
  await expect(cards(page, 'New').first()).toBeVisible()
  const [before, header] = [await namesIn(page, 'New'), await total(page, 'Expected revenue')]
  await page.route('**/move', route => route.fulfill({ status: 500, body: '' }))
  await drag(page, 'Service blueprint', { column: 'Won' })
  await expect(
    message(page, "Couldn't move Service blueprint. Check that Accountable is still running, then try again."),
  ).toBeVisible()
  await expect.poll(() => namesIn(page, 'New')).toEqual(before)
  expect(await total(page, 'Expected revenue')).toBe(header)
})

test('a deal can be added in a column, at the top', async ({ page }) => {
  await page.goto('/pipeline')
  await page.getByRole('button', { name: 'Add deal to Proposal' }).click()
  await expect(panel(page).getByLabel('Stage')).toHaveValue('proposal')
  await panel(page).getByLabel('Name').fill('Fresh idea')
  await panel(page).getByLabel('Value').fill('4000')
  await panel(page).getByRole('button', { name: 'Add deal' }).click()
  await expect.poll(async () => (await namesIn(page, 'Proposal'))[0]).toBe('Fresh idea')
})

test('late deals stand out, and clicking a card opens the deal', async ({ page }) => {
  await page.goto('/pipeline')
  await expect(page.getByRole('listitem').getByText('Late', { exact: true })).toHaveCount(5)
  await expect(card(page, 'Support retainer')).toContainText('Late')
  await card(page, 'Support retainer').click()
  await expect(page.getByRole('heading', { level: 1, name: 'Support retainer' })).toBeVisible()
  await page.goBack()
  await card(page, 'Patient portal').getByRole('link').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Patient portal' })).toBeVisible()
})
