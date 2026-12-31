import { existsSync } from 'node:fs'
import { expect, test } from './fixtures'
import { panel } from './steps'

test('clear empties every screen, it stays empty after a restart, and seed brings the sample data back', async ({
  page,
  app,
}) => {
  const backupIn = (printed: string) => /backup of your data: (.+\.db)/.exec(printed)![1]!.trim()
  const first = backupIn(app.command('clear'))
  expect(existsSync(first)).toBe(true)

  await page.goto('/')
  const figures = page.getByRole('region', { name: 'Headline figures' })
  await expect(figures).toContainText('0 open deals')
  await expect(figures.getByText('$0', { exact: true })).toHaveCount(3)
  await expect(page.getByText('No open deals yet')).toBeVisible()
  await expect(page.getByText('Nothing to follow up')).toBeVisible()
  await expect(page.getByText('No activity yet')).toBeVisible()
  await expect(page.getByRole('link', { name: /overdue|due today/ })).toHaveCount(0)
  const widths = await page
    .getByRole('region', { name: 'Open pipeline by stage' })
    .getByRole('link')
    .evaluateAll(blocks => blocks.map(block => Math.round(block.getBoundingClientRect().width)))
  expect(widths).toHaveLength(4)
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(1)

  // Every month shows its zero in the bar chart.
  await expect(
    page.getByRole('region', { name: 'Deals won', exact: true }).locator('svg').getByText('0', { exact: true }),
  ).toHaveCount(12)

  await page.goto('about:blank')
  await app.restart()
  for (const [path, text] of [
    ['/organizations', 'No organizations yet'],
    ['/contacts', 'No contacts yet'],
    ['/deals', 'No deals yet'],
    ['/pipeline', 'No deals yet'],
  ] as const) {
    await page.goto(path)
    await expect(page.getByText(text)).toBeVisible()
  }

  // The first real record can be added straight from the empty dashboard.
  await page.goto('/')
  await page.getByRole('button', { name: 'Add your first deal' }).click()
  await panel(page).getByLabel('Name').fill('The real one')
  await panel(page).getByLabel('Value').fill('100')
  await panel(page).getByRole('button', { name: 'Add deal' }).click()
  await expect(figures).toContainText('1 open deal')

  const second = backupIn(app.command('seed'))
  expect(second).not.toBe(first)
  await page.reload()
  await expect(figures).toContainText('28 open deals')
})
