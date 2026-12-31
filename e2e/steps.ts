import type { Page } from '@playwright/test'
import { expect } from './fixtures'

/** The names in a table's first column, from top to bottom. Rows that don't match a search are hidden. */
export const names = (page: Page) => page.locator('tbody tr:visible td:first-child').allInnerTexts()

export const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ has: page.getByRole('link', { name, exact: true }) })

export const search = (page: Page, words: string) => page.getByRole('searchbox').fill(words)

export const panel = (page: Page) => page.getByRole('dialog')

/** A message at the bottom of the screen. */
export const message = (page: Page, text: string | RegExp) =>
  page.getByRole('region', { name: 'Messages' }).getByText(text)

/** Picks a record in a form by typing part of its name. */
export async function pick(page: Page, field: string, name: string) {
  await panel(page).getByRole('combobox', { name: field }).click()
  await page.getByPlaceholder('Search', { exact: true }).fill(name)
  await page.getByRole('option', { name }).first().click()
}

/** Checks a deletion's warning, confirms it, and waits until it's been saved. */
export async function confirmDelete(page: Page, name: string, warning: string) {
  const dialog = page.getByRole('alertdialog', { name: `Delete ${name}?` })
  await expect(dialog).toContainText(warning)
  await dialog.getByRole('button', { name: /^Delete/ }).click()
  await expect(dialog).toBeHidden()
}

export const isSorted = (texts: string[], compare: (a: string, b: string) => number) =>
  texts.every((text, i) => i === 0 || compare(texts[i - 1]!, text) <= 0)

export const alphabetically = new Intl.Collator('en', { sensitivity: 'base', numeric: true }).compare

/** A date so many days from today, as a date field holds it. */
export function day(offset: number) {
  const date = new Date()
  date.setDate(date.getDate() + offset)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}
