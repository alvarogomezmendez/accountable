import { useState } from 'react'
import { Link } from 'react-router'
import type { Activity } from '../api-types'
import { api } from '../api'
import { ActivityForm } from '../forms/ActivityForm'
import { followUpState, parentOf, typeName, whatHappened } from '../lib/activities'
import { shortDate, when } from '../lib/format'
import { useMarkDone, useTimeline } from '../queries'
import { Button, IconButton } from './Button'
import { ConfirmDelete } from './DeleteDialog'
import { Icon } from './icons'
import { FollowUpLabel } from './Labels'
import { say } from './Messages'
import { Panel } from './RecordPage'
import { Empty, Loaded } from './States'

/** Logs new activity, then shows everything that has happened, newest first. */
export function Timeline({ section, id }: { section: 'contacts' | 'deals'; id: number }) {
  const query = useTimeline(section, id)
  const [editing, setEditing] = useState<number>()
  const [deleting, setDeleting] = useState<Activity>()
  return (
    <div className="grid min-w-0 content-start gap-3.5">
      <Panel title="Log activity">
        <ActivityForm on={section === 'contacts' ? { contact_id: id } : { deal_id: id }} />
      </Panel>
      <Panel title="Timeline">
        <Loaded query={query} what="the timeline">
          {entries =>
            entries.length === 0 ? (
              <Empty small title="Nothing has happened yet">
                Log a note, call or email above, and it will show here.
              </Empty>
            ) : (
              <ol className="grid gap-1">
                {entries.map(entry =>
                  entry.id === editing ? (
                    <li key={entry.id} className="-mx-2 rounded-[10px] p-3 shadow-float">
                      <ActivityForm record={entry} onClose={() => setEditing(undefined)} />
                    </li>
                  ) : (
                    <Entry
                      key={entry.id}
                      entry={entry}
                      showDeal={section === 'contacts'}
                      onEdit={() => setEditing(entry.id)}
                      onDelete={() => setDeleting(entry)}
                    />
                  ),
                )}
              </ol>
            )
          }
        </Loaded>
      </Panel>
      {deleting && (
        <ConfirmDelete
          title={`Delete this ${typeName(deleting.type).toLowerCase()}?`}
          action="Delete activity"
          remove={() => api.removeActivity(deleting.id)}
          onRemoved={() => say('Activity deleted')}
          problem="Couldn't delete the activity."
          onClose={() => setDeleting(undefined)}
        >
          “{deleting.description.length > 120 ? `${deleting.description.slice(0, 120)}…` : deleting.description}”{' '}
          {deleting.follow_up_date && !deleting.done
            ? `Its follow-up on ${shortDate(deleting.follow_up_date)} will be deleted with it.`
            : `The ${parentOf(deleting).path.startsWith('/deals') ? 'deal' : 'contact'} will be kept.`}
        </ConfirmDelete>
      )}
    </div>
  )
}

function Entry({
  entry,
  showDeal,
  onEdit,
  onDelete,
}: {
  entry: Activity
  showDeal: boolean
  onEdit: () => void
  onDelete: () => void
}) {
  const markDone = useMarkDone()
  const moved = entry.type === 'stage_change'
  return (
    <li className="grid grid-cols-[32px_minmax(0,1fr)_auto] gap-x-3 py-2.5">
      <span
        title={typeName(entry.type)}
        className={`grid size-8 place-items-center rounded-full ${moved ? 'bg-ink text-white' : 'bg-page'}`}
      >
        <Icon name={entry.type} size={17} />
        <span className="sr-only">{typeName(entry.type)}</span>
      </span>
      <div className="min-w-0">
        <p className="font-semibold break-words whitespace-pre-line">{whatHappened(entry)}</p>
        <p className="text-[13px] text-quiet">
          {when(entry.occurred_at)}
          {showDeal && entry.deal && (
            <>
              {' on '}
              <Link to={`/deals/${entry.deal.id}`} className="font-semibold text-cerulean-dark hover:underline">
                {entry.deal.name}
              </Link>
            </>
          )}
        </p>
        {entry.follow_up_date && (
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={entry.done ? 'text-quiet' : 'font-medium'}>
              {entry.done ? 'Followed up' : 'Follow up'} <span className="num">{shortDate(entry.follow_up_date)}</span>
            </span>
            {entry.done ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-sea-tint px-2 py-1 text-[12px] leading-[1.35] font-semibold">
                <Icon name="check" size={13} />
                Done
              </span>
            ) : (
              <FollowUpLabel state={followUpState(entry.follow_up_date)} />
            )}
            <Button
              kind="soft"
              size="small"
              className="h-7!"
              disabled={markDone.isPending}
              onClick={() => markDone.mutate({ id: entry.id, done: !entry.done })}
            >
              {entry.done ? 'Reopen' : 'Mark done'}
            </Button>
          </div>
        )}
      </div>
      {!moved && (
        <div className="flex">
          <IconButton icon="edit" label="Edit activity" onClick={onEdit} />
          <IconButton icon="delete" label="Delete activity" onClick={onDelete} />
        </div>
      )}
    </li>
  )
}
