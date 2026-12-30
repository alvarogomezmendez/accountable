import type { FollowUp } from '../api-types'

const LABEL = 'rounded-md px-2.5 py-[5px] text-[13px] leading-[1.4] font-semibold'

/** Beside the dashboard's title, so overdue work shows on the first screen. Leaves out a count of zero. */
export function FollowUpsLink({ followUps }: { followUps: Pick<FollowUp, 'state'>[] }) {
  const count = (state: FollowUp['state']) => followUps.filter(item => item.state === state).length
  const overdue = count('overdue')
  const today = count('today')
  if (!overdue && !today) return null
  const words = [overdue && `${overdue} overdue`, today && `${today} due today`].filter(Boolean).join(', ')
  return (
    <a
      href="#follow-ups"
      aria-label={words}
      className="flex gap-1.5 rounded-lg p-1"
      onClick={event => {
        event.preventDefault()
        const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
        document.getElementById('follow-ups')?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' })
      }}
    >
      {overdue > 0 && <span className={`${LABEL} bg-raspberry-dark text-white`}>{overdue} overdue</span>}
      {today > 0 && <span className={`${LABEL} bg-marigold`}>{today} due today</span>}
    </a>
  )
}
