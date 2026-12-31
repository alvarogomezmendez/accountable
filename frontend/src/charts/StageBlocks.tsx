import { Link } from 'react-router'
import type { StageFigures } from '../api-types'
import { plural, shortMoney } from '../lib/format'
import { stageOf } from '../lib/stages'

/** The open pipeline: one block per stage, as wide as its share of the value, and never too narrow for its text. */
export function StageBlocks({ stages }: { stages: StageFigures[] }) {
  const none = stages.every(stage => stage.value === 0)
  return (
    <section aria-label="Open pipeline by stage" className="mb-3.5 flex gap-1">
      {stages.map(({ stage, count, value, expected }) => {
        const { name, solid } = stageOf(stage)
        return (
          <Link
            key={stage}
            to="/pipeline"
            style={{ flexGrow: none ? 1 : value }}
            className={`flex h-[216px] min-w-[156px] shrink-0 basis-0 flex-col justify-between rounded-[10px] p-[18px] transition hover:brightness-95 ${solid}`}
          >
            <span>
              <span className="block text-[17px] font-semibold">{name}</span>
              <span className="block text-[13px] font-medium">{plural(count, 'deal')}</span>
            </span>
            <span>
              <span className="num block text-[32px] leading-[1.2] font-bold tracking-[-.07em]">
                {shortMoney(value)}
              </span>
              <span className="block text-[13px] font-medium">{shortMoney(expected)} expected</span>
            </span>
          </Link>
        )
      })}
    </section>
  )
}
