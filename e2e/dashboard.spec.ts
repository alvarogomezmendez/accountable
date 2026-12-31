import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'
import { day, panel, row, search } from './steps'

const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true })
const headline = (page: Page, label: string) =>
  region(page, 'Headline figures').locator('> div').filter({ hasText: label })
const inMonth = (page: Page, chart: string, date: string) => {
  const month = new Date(`${date}T12:00`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  return page.getByRole('table', { name: chart }).getByRole('row').filter({ hasText: month }).getByRole('cell')
}

test('every part shows the sample data, and matches the pipeline', async ({ page, api }) => {
  await page.goto('/')
  const { open, this_month, months, stages } = await (await api.get('/api/dashboard')).json()
  await expect(headline(page, 'Revenue won this month')).toContainText(`$${this_month.revenue.toLocaleString('en-US')}`)
  await expect(headline(page, 'Open pipeline')).toContainText('$886,500')
  await expect(headline(page, 'Expected revenue')).toContainText(`$${open.expected.toLocaleString('en-US')}`)
  await expect(region(page, 'Open pipeline by stage').getByRole('link')).toHaveText([
    /New.*\$131K/,
    /Qualified.*\$213K/,
    /Proposal.*\$244K/,
    /Negotiation.*\$298\.5K/,
  ])
  await expect(region(page, 'Sales funnel').getByRole('listitem')).toHaveText([
    /New/,
    /Qualified/,
    /Proposal/,
    /Negotiation/,
    /\$724\.5KWon/,
  ])
  expect(months).toHaveLength(12)
  await expect(
    page.getByRole('table', { name: 'Deals won in each of the last 12 months' }).getByRole('row'),
  ).toHaveCount(13)

  await region(page, 'Open pipeline by stage')
    .getByRole('link', { name: /Proposal/ })
    .click()
  await expect(page).toHaveURL('/pipeline')
  await expect(page.getByRole('group', { name: 'Open pipeline' })).toContainText('$886,500')
  await expect(page.getByRole('group', { name: 'Expected revenue' })).toContainText(
    `$${open.expected.toLocaleString('en-US')}`,
  )
  for (const [name, { value }] of ['New', 'Qualified', 'Proposal', 'Negotiation'].map(
    (name, i) => [name, stages[i]] as const,
  )) {
    await expect(region(page, name)).toContainText(`$${value.toLocaleString('en-US')}`)
  }
})

test("winning a deal changes the figures, its month and the contact's status", async ({ page, api }) => {
  const contact = await (await api.post('/api/contacts', { data: { name: 'Winning contact' } })).json()
  await api.post('/api/deals', {
    data: { name: 'Winning deal', value: 11_111, stage: 'negotiation', contact_id: contact.id },
  })
  const before = await (await api.get('/api/dashboard')).json()
  const dollars = (value: number) => `$${value.toLocaleString('en-US')}`

  await page.goto('/')
  await expect(headline(page, 'Revenue won this month')).toContainText(dollars(before.this_month.revenue))
  await page.getByRole('navigation').getByRole('link', { name: 'Deals' }).click()
  await search(page, 'winning deal')
  await page.getByRole('button', { name: 'Edit Winning deal' }).click()
  await panel(page).getByLabel('Stage').selectOption('Won')
  await expect(panel(page).getByLabel('Close date')).toHaveValue(day(0))
  await panel(page).getByRole('button', { name: 'Save deal' }).click()
  await expect(panel(page)).toBeHidden()

  await page.getByRole('navigation').getByRole('link', { name: 'Dashboard' }).click()
  await expect(headline(page, 'Revenue won this month')).toContainText(dollars(before.this_month.revenue + 11_111))
  await expect(headline(page, 'Deals won this month')).toContainText(String(before.this_month.deals + 1))
  await expect(headline(page, 'Open pipeline')).toContainText(dollars(before.open.value - 11_111))
  await expect(inMonth(page, 'Revenue won in each of the last 12 months', day(0))).toHaveText(
    dollars(before.this_month.revenue + 11_111),
  )
  await expect(region(page, 'Recent activity').getByRole('listitem').first()).toContainText(
    'Moved from Negotiation to Won',
  )

  // A close date corrected by hand moves the revenue to that month.
  const lastYear = before.months[2].month.slice(0, 8) + '15'
  await page.goto('/deals')
  await search(page, 'winning deal')
  await page.getByRole('button', { name: 'Edit Winning deal' }).click()
  await panel(page).getByLabel('Close date').fill(lastYear)
  await panel(page).getByRole('button', { name: 'Save deal' }).click()
  await expect(panel(page)).toBeHidden()
  await page.goto('/')
  await expect(headline(page, 'Revenue won this month')).toContainText(dollars(before.this_month.revenue))
  await expect(inMonth(page, 'Revenue won in each of the last 12 months', lastYear)).toHaveText(
    dollars(before.months[2].revenue + 11_111),
  )

  await page.goto('/contacts')
  await expect(row(page, 'Winning contact')).toContainText('Customer')
})

test('a new follow-up appears, moves the counts, and leaves when marked done', async ({ page, api }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: '3 overdue, 2 due today' })).toBeVisible()
  await api.post('/api/activities', {
    data: { type: 'call', description: 'Ring the printer', contact_id: 1, follow_up_date: day(-30) },
  })
  await page.reload()
  await expect(page.getByRole('link', { name: '4 overdue, 2 due today' })).toBeVisible()
  const followUps = region(page, 'Follow-ups')
  await expect(followUps).toContainText('13 open, 4 overdue')
  await expect(followUps.getByRole('listitem')).toHaveCount(13)
  await expect(followUps.getByRole('listitem').first()).toContainText('Ring the printer')
  await expect(followUps.getByRole('listitem').first()).toContainText('Overdue')

  await followUps.getByRole('button', { name: 'Mark done: Ring the printer' }).click()
  await expect(followUps.getByText('Ring the printer')).toHaveCount(0)
  await expect(page.getByRole('link', { name: '3 overdue, 2 due today' })).toBeVisible()
  await followUps.getByRole('link', { name: /Chase the signed retainer/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Support retainer' })).toBeVisible()
})

test('the follow-ups link brings the list into view', async ({ page }) => {
  await page.goto('/')
  const heading = region(page, 'Follow-ups').getByRole('heading')
  await expect(heading).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 700 })
  await expect(heading).not.toBeInViewport()
  await page.getByRole('link', { name: /overdue/ }).click()
  await expect(heading).toBeInViewport()
  await expect(page).toHaveURL('/')
})

test('recent activity shows 10 entries, and each opens its contact or deal', async ({ page }) => {
  await page.goto('/')
  const entries = region(page, 'Recent activity').getByRole('listitem')
  await expect(entries).toHaveCount(10)
  for (let index = 0; index < 10; index++) {
    // Such as "Patient portal, Yesterday, 4:25 PM".
    const name = (await entries.nth(index).innerText()).split('\n').at(-1)!.split(', ')[0]!
    await entries.nth(index).getByRole('link').click()
    await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
    await page.goBack()
    await expect(entries).toHaveCount(10)
  }
})
