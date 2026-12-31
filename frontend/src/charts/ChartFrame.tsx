import type { ReactNode } from 'react'
import type { MonthFigures } from '../api-types'
import { monthAndYear } from '../lib/format'

export const AXIS = { fontFamily: 'var(--font-mono)', fontSize: 11, fill: 'var(--color-quiet)' }

/** A chart, with the same figures as a table for screen readers. */
export function ChartFrame({
  label,
  heading,
  months,
  figure,
  children,
}: {
  label: string
  heading: string
  months: MonthFigures[]
  figure: (month: MonthFigures) => string
  children: ReactNode
}) {
  return (
    <div className="relative">
      <div aria-hidden="true">{children}</div>
      {/* A table can't be shrunk out of sight by itself, so its box is. */}
      <div className="sr-only">
        <table>
          <caption>{label}</caption>
          <thead>
            <tr>
              <th>Month</th>
              <th>{heading}</th>
            </tr>
          </thead>
          <tbody>
            {months.map(month => (
              <tr key={month.month}>
                <th>{monthAndYear(month.month)}</th>
                <td>{figure(month)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

type TipProps = {
  active?: boolean
  payload?: readonly { payload?: MonthFigures }[]
  figure: (month: MonthFigures) => string
}

export function ChartTip({ active, payload, figure }: TipProps) {
  const month = payload?.[0]?.payload
  if (!active || !month) return null
  return (
    <div className="rounded-lg bg-ink px-3 py-2 text-[13px] text-white shadow-float">
      <p>{monthAndYear(month.month)}</p>
      <p className="num font-semibold">{figure(month)}</p>
    </div>
  )
}
