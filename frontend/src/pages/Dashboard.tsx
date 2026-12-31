import { useState } from 'react'
import { Link } from 'react-router'
import type { Activity, Dashboard as Figures, FollowUp } from '../api-types'
import { DealsWonBars } from '../charts/DealsWonBars'
import { Funnel } from '../charts/Funnel'
import { RevenueLine } from '../charts/RevenueLine'
import { StageBlocks } from '../charts/StageBlocks'
import { Button } from '../components/Button'
import { FollowUpsLink } from '../components/FollowUpsLink'
import { Icon } from '../components/icons'
import { FollowUpLabel } from '../components/Labels'
import { Page } from '../components/Page'
import { Figure, Panel } from '../components/RecordPage'
import { Empty, Loaded } from '../components/States'
import { DealPanel } from '../forms/RecordPanel'
import { parentOf, typeName, whatHappened } from '../lib/activities'
import { money, plural, shortDate, when } from '../lib/format'
import { useDashboard, useMarkDone } from '../queries'

export function Dashboard() {
  const query = useDashboard()
  const [adding, setAdding] = useState(false)
  const add = (
    <Button icon="plus" onClick={() => setAdding(true)}>
      Add deal
    </Button>
  )
  return (
    <Page title="Dashboard" beside={query.data && <FollowUpsLink followUps={query.data.follow_ups} />} action={add}>
      <Loaded query={query} what="the dashboard">
        {figures => <Everything figures={figures} onAdd={() => setAdding(true)} />}
      </Loaded>
      {adding && <DealPanel onClose={() => setAdding(false)} />}
    </Page>
  )
}

function Everything({ figures, onAdd }: { figures: Figures; onAdd: () => void }) {
  const { this_month, last_month, open, stages, months, funnel, follow_ups, recent } = figures
  const overdue = follow_ups.filter(({ state }) => state === 'overdue').length
  const nothing = open.count === 0 && months.every(month => month.deals === 0)
  return (
    <>
      <section aria-label="Headline figures" className="mb-[26px] grid grid-cols-[1.15fr_.8fr_1.15fr_1fr] gap-6">
        <Figure label="Revenue won this month" note={`${money(last_month.revenue)} last month`}>
          {money(this_month.revenue)}
        </Figure>
        <Figure label="Deals won this month" note={`${last_month.deals} last month`}>
          {this_month.deals}
        </Figure>
        <Figure label="Open pipeline" note={plural(open.count, 'open deal')}>
          {money(open.value)}
        </Figure>
        <Figure label="Expected revenue" note="Value times probability">
          {money(open.expected)}
        </Figure>
      </section>
      <StageBlocks stages={stages} />
      {nothing && (
        <div className="mb-3.5 rounded-panel bg-white shadow-panel">
          <Empty
            small
            title="No open deals yet"
            action={
              <Button size="small" icon="plus" onClick={onAdd}>
                Add your first deal
              </Button>
            }
          >
            Add a sale you're working on, and the figures here will start to fill in.
          </Empty>
        </div>
      )}
      <div className="mb-3.5 grid grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] gap-3.5">
        <Panel title="Revenue won" note="Last 12 months">
          <RevenueLine months={months} />
        </Panel>
        <Panel title="Sales funnel" note="Value reaching each stage">
          <Funnel stages={funnel} />
        </Panel>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,.95fr)] gap-3.5">
        <Panel
          title="Follow-ups"
          id="follow-ups"
          note={follow_ups.length > 0 && `${follow_ups.length} open, ${overdue} overdue`}
        >
          <FollowUps followUps={follow_ups} />
        </Panel>
        <Panel title="Recent activity">
          <Recent activities={recent} />
        </Panel>
        <Panel title="Deals won" note="Last 12 months">
          <DealsWonBars months={months} />
        </Panel>
      </div>
    </>
  )
}

// Its hidden labels are placed from here, so they scroll with the list.
const LIST = 'relative -mr-2 h-[408px] overflow-y-auto pr-2'

function FollowUps({ followUps }: { followUps: FollowUp[] }) {
  const markDone = useMarkDone()
  if (followUps.length === 0) {
    return (
      <Empty small title="Nothing to follow up">
        Give an activity a follow-up date, and it will show here until it's done.
      </Empty>
    )
  }
  return (
    <ul className={LIST}>
      {followUps.map(item => {
        const { name, path } = parentOf(item)
        // Ticked as soon as it's clicked, and gone once it's saved.
        const ticked = markDone.isPending && markDone.variables.id === item.id
        return (
          <li key={item.id} className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-2.5 py-2">
            <button
              type="button"
              aria-label={`Mark done: ${item.description}`}
              title="Mark done"
              disabled={markDone.isPending}
              onClick={() => markDone.mutate({ id: item.id, done: true })}
              className={`grid size-[22px] place-items-center rounded-md border-2 ${ticked ? 'border-sea bg-sea' : 'border-edge bg-white hover:border-ink'}`}
            >
              {ticked && <Icon name="check" size={16} />}
            </button>
            <Link to={path} className="group min-w-0">
              <span
                className="block truncate leading-[1.3] font-semibold group-hover:underline"
                title={item.description}
              >
                {item.description}
              </span>
              <span className="block truncate text-[12px] leading-[19.6px] text-quiet">
                {name}, {shortDate(item.follow_up_date)}
              </span>
            </Link>
            <FollowUpLabel state={item.state} />
          </li>
        )
      })}
    </ul>
  )
}

function Recent({ activities }: { activities: Activity[] }) {
  if (activities.length === 0) {
    return (
      <Empty small title="No activity yet">
        Notes, calls, emails and stage changes will show here.
      </Empty>
    )
  }
  return (
    <ul className={LIST}>
      {activities.map(item => {
        const { name, path } = parentOf(item)
        return (
          <li key={item.id}>
            <Link to={path} className="group grid grid-cols-[24px_minmax(0,1fr)] items-center gap-2.5 py-2">
              <span title={typeName(item.type)}>
                <Icon name={item.type} size={20} />
                <span className="sr-only">{typeName(item.type)}</span>
              </span>
              <span className="min-w-0">
                <span
                  className="block truncate leading-[1.3] font-semibold group-hover:underline"
                  title={whatHappened(item)}
                >
                  {whatHappened(item)}
                </span>
                <span className="block truncate text-[12px] leading-[19.6px] text-quiet">
                  {name}, {when(item.occurred_at)}
                </span>
              </span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
