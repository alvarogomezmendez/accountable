// Money and dates. Plain dates such as a close date stay as text like "2026-12-30", and never pass through a time zone.

const DOLLARS = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

/** $12,500 */
export const money = (dollars: number) => DOLLARS.format(dollars)

/** $12.5K or $1.2M, for charts. */
export function shortMoney(dollars: number) {
  if (dollars < 1000) return money(dollars)
  const thousands = Math.round(dollars / 100) / 10
  if (thousands < 1000) return `$${thousands}K`
  return `$${Math.round(dollars / 10_000) / 100}M`
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${count.toLocaleString('en-US')} ${count === 1 ? one : many}`

const pad = (number: number) => String(number).padStart(2, '0')

/** The date on this computer, as text. */
export const isoDate = (date = new Date()) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

const atMidday = (date: string) => new Date(`${date}T12:00`)

/** Jan 5 */
export const shortDate = (date: string | null) =>
  date ? atMidday(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'No date'

/** Jan 5, 2027 */
export const fullDate = (date: string | null) =>
  date ? atMidday(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'No date'

export const monthName = (month: string) => atMidday(month).toLocaleDateString('en-US', { month: 'short' })

export const monthAndYear = (month: string) =>
  atMidday(month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })

/** Today, 9:42 AM. Times come in UTC and are shown in this computer's own time. */
export function when(moment: string, now = new Date()) {
  const date = new Date(moment)
  // Some versions put a narrow space before AM.
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).replace(/\s/g, ' ')
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (isoDate(date) === isoDate(now)) return `Today, ${time}`
  if (isoDate(date) === isoDate(yesterday)) return `Yesterday, ${time}`
  const day = date.getFullYear() === now.getFullYear() ? shortDate(isoDate(date)) : fullDate(isoDate(date))
  return `${day}, ${time}`
}

/** What a date and time field holds: 2026-12-30T09:42, in this computer's own time. */
export const toTimeField = (date: Date) => `${isoDate(date)}T${pad(date.getHours())}:${pad(date.getMinutes())}`

export const fromTimeField = (text: string) => new Date(text).toISOString()

/** www.example.com, from https://www.example.com/ */
export const shortAddress = (website: string) => website.replace(/^https?:\/\//i, '').replace(/\/$/, '')
