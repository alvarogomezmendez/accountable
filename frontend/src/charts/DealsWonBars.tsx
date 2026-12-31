import { Bar, BarChart, LabelList, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthFigures } from '../api-types'
import { monthName, plural } from '../lib/format'
import { AXIS, ChartFrame, ChartTip } from './ChartFrame'

const won = (month: MonthFigures) => plural(month.deals, 'deal')

/** The number of deals won in each of the last 12 months. */
export function DealsWonBars({ months }: { months: MonthFigures[] }) {
  const most = Math.max(1, ...months.map(month => month.deals))
  return (
    <ChartFrame label="Deals won in each of the last 12 months" heading="Deals won" months={months} figure={won}>
      <BarChart
        responsive
        data={months}
        margin={{ top: 24, right: 0, bottom: 0, left: 0 }}
        style={{ width: '100%', height: 398 }}
        accessibilityLayer={false}
      >
        <XAxis
          dataKey="month"
          tickFormatter={month => monthName(month)[0]!}
          interval={0}
          axisLine={false}
          tickLine={false}
          tickMargin={6}
          height={26}
          tick={AXIS}
        />
        <YAxis hide domain={[0, most]} />
        <Tooltip content={<ChartTip figure={won} />} cursor={{ fill: 'var(--color-page)' }} />
        {/* A month with none still gets a sliver, so its zero shows. */}
        <Bar
          dataKey="deals"
          minPointSize={2}
          fill="var(--color-ink)"
          radius={[4, 4, 0, 0]}
          maxBarSize={20}
          animationDuration={600}
        >
          <LabelList
            dataKey="deals"
            position="top"
            offset={7}
            fontFamily="var(--font-mono)"
            fontSize={12}
            fontWeight={600}
            fill="var(--color-ink)"
            stroke="none"
          />
        </Bar>
      </BarChart>
    </ChartFrame>
  )
}
