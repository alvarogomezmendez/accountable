import type { FunnelFigures } from '../api-types'
import { shortMoney } from '../lib/format'
import { stageOf } from '../lib/stages'

const TALLEST = 180

/** The value that reached each stage, as five columns in their stage colors. */
export function Funnel({ stages }: { stages: FunnelFigures[] }) {
  const most = Math.max(1, ...stages.map(stage => stage.value))
  return (
    <ul className="grid h-[236px] grid-cols-5 gap-[3px]">
      {stages.map(({ stage, value }) => {
        const { name, chart } = stageOf(stage)
        return (
          <li key={stage} className="flex min-w-0 flex-col justify-end text-[12px]">
            <span className="num text-[14px] font-bold">{shortMoney(value)}</span>
            <span
              className="mt-[5px] mb-2 rounded-t-md"
              style={{ height: Math.max(3, (value / most) * TALLEST), background: chart }}
            />
            {name}
          </li>
        )
      })}
    </ul>
  )
}
