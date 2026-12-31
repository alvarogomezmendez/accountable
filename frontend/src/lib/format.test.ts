import { afterEach, beforeEach, describe, expect, test } from 'vitest'
import {
  fromTimeField,
  fullDate,
  isoDate,
  money,
  monthName,
  plural,
  shortAddress,
  shortDate,
  shortMoney,
  toTimeField,
  when,
} from './format'

test('money is whole dollars', () => {
  expect(money(12500)).toBe('$12,500')
  expect(money(0)).toBe('$0')
  expect(money(1_234_567)).toBe('$1,234,567')
})

test.each([
  [0, '$0'],
  [950, '$950'],
  [1000, '$1K'],
  [12_500, '$12.5K'],
  [10_350, '$10.4K'],
  [999_949, '$999.9K'],
  [999_950, '$1M'],
  [1_200_000, '$1.2M'],
  [1_734_000, '$1.73M'],
])('short money for %i is %s', (dollars, text) => {
  expect(shortMoney(dollars)).toBe(text)
})

test('plurals', () => {
  expect(plural(1, 'deal')).toBe('1 deal')
  expect(plural(0, 'deal')).toBe('0 deals')
  expect(plural(1200, 'deal')).toBe('1,200 deals')
  expect(plural(2, 'activity', 'activities')).toBe('2 activities')
})

test('dates, and no date', () => {
  expect(shortDate('2027-01-05')).toBe('Jan 5')
  expect(fullDate('2027-01-05')).toBe('Jan 5, 2027')
  expect(monthName('2027-01-01')).toBe('Jan')
  expect(shortDate(null)).toBe('No date')
  expect(fullDate(null)).toBe('No date')
})

test('a website without its beginning', () => {
  expect(shortAddress('https://www.example.com/')).toBe('www.example.com')
  expect(shortAddress('http://example.com/shop')).toBe('example.com/shop')
})

describe.each(['America/Los_Angeles', 'UTC', 'Pacific/Auckland'])('in %s', zone => {
  const before = process.env.TZ
  beforeEach(() => void (process.env.TZ = zone))
  afterEach(() => {
    if (before === undefined) delete process.env.TZ
    else process.env.TZ = before
  })

  test('a plain date never moves to the day before or after', () => {
    expect(shortDate('2026-03-01')).toBe('Mar 1')
    expect(shortDate('2026-12-31')).toBe('Dec 31')
  })

  test('today is the date on this computer, late in the evening too', () => {
    expect(isoDate(new Date(2026, 11, 30, 23, 45))).toBe('2026-12-30')
    expect(isoDate(new Date(2026, 11, 30, 0, 5))).toBe('2026-12-30')
  })

  test('a time field holds local time, and comes back as the same moment', () => {
    const moment = new Date(2026, 11, 30, 23, 45)
    expect(toTimeField(moment)).toBe('2026-12-30T23:45')
    expect(fromTimeField('2026-12-30T23:45')).toBe(moment.toISOString())
  })

  test('times are shown in local time', () => {
    const now = new Date(2026, 11, 30, 23, 50)
    expect(when(new Date(2026, 11, 30, 9, 42).toISOString(), now)).toBe('Today, 9:42 AM')
    expect(when(new Date(2026, 11, 29, 16, 25).toISOString(), now)).toBe('Yesterday, 4:25 PM')
    expect(when(new Date(2026, 11, 15, 14, 5).toISOString(), now)).toBe('Dec 15, 2:05 PM')
    expect(when(new Date(2025, 11, 15, 14, 5).toISOString(), now)).toBe('Dec 15, 2025, 2:05 PM')
  })
})
