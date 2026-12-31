import { Area, AreaChart, CartesianGrid, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthFigures } from '../api-types'
import { money, monthName, shortMoney } from '../lib/format'
import { AXIS, ChartFrame, ChartTip } from './ChartFrame'
import { roundTicks } from './ticks'

const revenue = (month: MonthFigures) => money(month.revenue)

/** Revenue won in each of the last 12 months: a Midnight line over solid Sea Green, with this month's figure on it. */
export function RevenueLine({ months }: { months: MonthFigures[] }) {
  const ticks = roundTicks(Math.max(...months.map(month => month.revenue)))
  const none = ticks.length === 1
  const last = months.length - 1
  return (
    <ChartFrame
      label="Revenue won in each of the last 12 months"
      heading="Revenue won"
      months={months}
      figure={revenue}
    >
      <AreaChart
        responsive
        data={months}
        margin={{ top: 30, right: 26, bottom: 0, left: 0 }}
        style={{ width: '100%', height: 236, marginBottom: 6 }}
        accessibilityLayer={false}
      >
        {!none && <CartesianGrid vertical={false} stroke="var(--color-line)" />}
        <XAxis
          dataKey="month"
          tickFormatter={monthName}
          interval={0}
          axisLine={false}
          tickLine={false}
          tickMargin={6}
          height={26}
          tick={AXIS}
        />
        <YAxis
          width={46}
          axisLine={false}
          tickLine={false}
          tickFormatter={shortMoney}
          tick={AXIS}
          domain={[0, ticks.at(-1) || 1]}
          ticks={ticks}
        />
        <Tooltip
          content={<ChartTip figure={revenue} />}
          cursor={{ stroke: 'var(--color-ink)', strokeDasharray: '3 3' }}
        />
        <Area
          dataKey="revenue"
          type="linear"
          stroke="var(--color-ink)"
          strokeWidth={3}
          strokeLinejoin="round"
          strokeLinecap="round"
          fill="var(--color-sea)"
          fillOpacity={1}
          animationDuration={600}
          activeDot={{ r: 6, fill: 'var(--color-ink)', stroke: '#fff', strokeWidth: 2 }}
          dot={({ cx, cy, index }) => (
            <g key={index}>
              <circle
                cx={cx}
                cy={cy}
                r={index === last ? 5.5 : 3.5}
                fill="var(--color-ink)"
                stroke="#fff"
                strokeWidth={2}
              />
              {index === last && (
                <text
                  x={(cx ?? 0) + 8}
                  y={(cy ?? 0) - 13}
                  textAnchor="end"
                  fontFamily="var(--font-mono)"
                  fontSize={13}
                  fontWeight={600}
                  fill="var(--color-ink)"
                  stroke="#fff"
                  strokeWidth={5}
                  paintOrder="stroke"
                >
                  {money(months[last]!.revenue)}
                </text>
              )}
            </g>
          )}
        />
      </AreaChart>
    </ChartFrame>
  )
}
