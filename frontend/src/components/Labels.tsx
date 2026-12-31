import { stageOf, statusName, type Stage, type Status } from '../lib/stages'
import { Icon } from './icons'

const LABEL =
  'inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] leading-[1.4] font-semibold whitespace-nowrap'

export function StageLabel({ stage }: { stage: Stage }) {
  const { name, solid } = stageOf(stage)
  return (
    <span className={`${LABEL} ${solid}`}>
      {name}
      {stage === 'won' && <Icon name="check" size={13} />}
    </span>
  )
}

/** Quiet on purpose, so a status isn't mistaken for a stage. */
export function StatusLabel({ status }: { status: Status }) {
  return <span className={`${LABEL} bg-line`}>{statusName(status)}</span>
}

export function LateLabel() {
  return (
    <span className="rounded-[5px] bg-raspberry-dark px-[7px] py-0.5 text-[11px] font-semibold text-white">Late</span>
  )
}

const FOLLOW_UP = {
  overdue: { name: 'Overdue', color: 'bg-raspberry-dark text-white' },
  today: { name: 'Due today', color: 'bg-marigold' },
  upcoming: { name: 'Upcoming', color: 'bg-line' },
}

export function FollowUpLabel({ state }: { state: keyof typeof FOLLOW_UP }) {
  return <span className={`${LABEL} ${FOLLOW_UP[state].color}`}>{FOLLOW_UP[state].name}</span>
}
