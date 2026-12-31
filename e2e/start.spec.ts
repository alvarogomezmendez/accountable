import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { expect, root, test } from './fixtures'
import { message, panel, row } from './steps'

test('the start command opens on the dashboard, with sample data in every section', async ({ page, app }) => {
  expect(app.output).toContain(`Accountable is running at ${app.url}`)
  await page.goto(app.url)
  await expect(page.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Headline figures' })).toContainText('28 open deals')
  for (const [name, count] of [
    ['Organizations', '25 organizations'],
    ['Contacts', '60 contacts'],
    ['Deals', '70 deals'],
  ] as const) {
    await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name }).click()
    await expect(page.getByText(count, { exact: true })).toBeVisible()
  }
  await page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Pipeline' }).click()
  await expect(page.getByRole('listitem')).toHaveCount(70)
})

test('changes survive a refresh and a full restart', async ({ page, app }) => {
  await page.goto('/organizations')
  await page.getByRole('button', { name: 'Add organization' }).click()
  await panel(page).getByLabel('Name').fill('Still here')
  await panel(page).getByRole('button', { name: 'Add organization' }).click()
  await expect(message(page, 'Organization added')).toBeVisible()
  await page.reload()
  await expect(row(page, 'Still here')).toBeVisible()
  await page.goto('about:blank')
  await app.restart()
  await page.goto('/organizations')
  await expect(row(page, 'Still here')).toBeVisible()
  await expect(page.getByText('26 organizations')).toBeVisible()
})

test('a taken port gives a clear message', async ({ app }) => {
  const start = (env: NodeJS.ProcessEnv) =>
    spawnSync(process.execPath, [join(root, 'scripts', 'dev.mjs')], { env: { ...app.env, ...env }, encoding: 'utf8' })
  const frontend = start({})
  expect(frontend.status).toBe(1)
  expect(frontend.stderr).toContain(`Port ${app.port} is already in use, so Accountable can't start.`)
  const backend = start({ ACCOUNTABLE_PORT: String(app.port + 50) })
  expect(backend.status).toBe(1)
  expect(backend.stderr).toContain(`Port ${app.apiPort} is already in use, so Accountable can't start.`)
})
