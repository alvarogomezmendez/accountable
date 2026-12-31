import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const LIMIT = 200

/** Milliseconds from doing something in the page until the table has changed and been drawn. */
const timed = (page: Page, action: { type: string } | { click: string }) =>
  page.evaluate(async action => {
    const look = () =>
      [...document.querySelectorAll('table:not([hidden]) tbody tr:not([hidden]) td:first-child')]
        .map(cell => cell.textContent)
        .join()
    const before = look()
    const start = performance.now()
    if ('type' in action) {
      const box = document.querySelector<HTMLInputElement>('input[type=search]')!
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(box, action.type)
      box.dispatchEvent(new Event('input', { bubbles: true }))
    } else {
      ;[...document.querySelectorAll<HTMLButtonElement>('thead button')]
        .find(button => button.textContent === action.click)!
        .click()
    }
    do await new Promise(requestAnimationFrame)
    while (look() === before && performance.now() - start < 5000)
    // Once more, so it's on the screen.
    await new Promise(requestAnimationFrame)
    return Math.round(performance.now() - start)
  }, action)

test('search and sorting are quick with 500 contacts and 500 deals', async ({ page, api }) => {
  for (let number = 61; number <= 500; number++) {
    await api.post('/api/contacts', {
      data: { name: `Person ${number}`, email: `person${number}@example.com`, organization_id: (number % 25) + 1 },
    })
  }
  for (let number = 71; number <= 500; number++) {
    await api.post('/api/deals', {
      data: {
        name: `Deal ${number}`,
        value: number * 100,
        stage: 'qualified',
        organization_id: (number % 25) + 1,
        contact_id: number,
      },
    })
  }
  const times: Record<string, number> = {}
  for (const [path, count, words, headings] of [
    ['/contacts', '500 contacts', 'person 4', ['Name', 'Organization', 'Status']],
    ['/deals', '500 deals', 'deal 4', ['Name', 'Value', 'Close date']],
  ] as const) {
    await page.goto(path)
    await expect(page.getByText(count, { exact: true })).toBeVisible()
    await page.waitForLoadState('networkidle')
    times[`${path} search`] = await timed(page, { type: words })
    times[`${path} search cleared`] = await timed(page, { type: '' })
    times[`${path} search without a match`] = await timed(page, { type: 'zzz' })
    times[`${path} that search cleared`] = await timed(page, { type: '' })
    for (const heading of headings) times[`${path} by ${heading}`] = await timed(page, { click: heading })
  }
  console.log(times)
  for (const [what, time] of Object.entries(times)) expect(time, what).toBeLessThan(LIMIT)
})
