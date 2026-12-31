import {
  DragDropContext,
  Draggable,
  Droppable,
  type DragStart,
  type DragUpdate,
  type DropResult,
  type ResponderProvided,
} from '@hello-pangea/dnd'
import { memo, useState } from 'react'
import { Link } from 'react-router'
import type { DealRow } from '../api-types'
import { Button } from '../components/Button'
import { Icon } from '../components/icons'
import { LateLabel } from '../components/Labels'
import { useTitle } from '../components/Page'
import { Empty, Loaded } from '../components/States'
import { DealPanel } from '../forms/RecordPanel'
import { columnsOf } from '../lib/board'
import { money, plural, shortDate } from '../lib/format'
import { stageOf, STAGES, type Stage } from '../lib/stages'
import { openTotals, totals } from '../lib/totals'
import { useBoard } from '../useBoard'

export function Pipeline() {
  useTitle('Pipeline')
  const { query, deals, move } = useBoard()
  const [adding, setAdding] = useState<Stage>()
  const open = openTotals(deals ?? [])

  const nameOf = (id: string) => deals?.find(deal => deal.id === Number(id))?.name
  const placeIn = ({ droppableId, index }: { droppableId: string; index: number }) =>
    `place ${index + 1} in ${stageOf(droppableId as Stage).name}`

  // What a screen reader says while a card is moved with the keyboard.
  const onDragStart = ({ draggableId, source }: DragStart, { announce }: ResponderProvided) =>
    announce(
      `Picked up ${nameOf(draggableId)}, ${placeIn(source)}. Use the arrow keys to move it, Space to drop it, or Escape to cancel.`,
    )
  const onDragUpdate = ({ destination }: DragUpdate, { announce }: ResponderProvided) =>
    announce(destination ? placeIn(destination) : 'Not over a column')
  const onDragEnd = ({ draggableId, source, destination }: DropResult, { announce }: ResponderProvided) => {
    if (!destination || (destination.droppableId === source.droppableId && destination.index === source.index)) {
      return announce(`${nameOf(draggableId)} is back at ${placeIn(source)}`)
    }
    announce(`Dropped ${nameOf(draggableId)} at ${placeIn(destination)}`)
    move(Number(draggableId), destination.droppableId as Stage, destination.index)
  }

  return (
    <main className="flex h-screen min-w-0 flex-col px-7 pt-[30px]">
      <header className="mb-[22px] flex items-center justify-between gap-6">
        <h1>Pipeline</h1>
        <div className="flex items-center gap-[34px]">
          <Total label="Open pipeline" dollars={open.value} />
          <Total label="Expected revenue" dollars={open.expected} />
          <Button icon="plus" onClick={() => setAdding('new')}>
            Add deal
          </Button>
        </div>
      </header>
      <Loaded query={query} what="the pipeline">
        {saved => {
          const shown = deals ?? saved
          const columns = columnsOf(shown)
          return (
            <>
              {shown.length === 0 && (
                <div className="mb-3 rounded-panel bg-white shadow-panel">
                  <Empty small title="No deals yet">
                    Add a deal to any stage with its plus button, then drag it along as the sale moves forward.
                  </Empty>
                </div>
              )}
              <DragDropContext
                onDragStart={onDragStart}
                onDragUpdate={onDragUpdate}
                onDragEnd={onDragEnd}
                dragHandleUsageInstructions="Press Enter to open the deal, or Space to pick it up and move it."
              >
                <div className="grid min-h-0 flex-1 grid-cols-[repeat(6,minmax(0,1fr))] gap-2">
                  {STAGES.map(({ id }) => (
                    <Column key={id} stage={id} deals={columns[id]} onAdd={() => setAdding(id)} />
                  ))}
                </div>
              </DragDropContext>
            </>
          )
        }}
      </Loaded>
      {adding && <DealPanel start={{ stage: adding }} onClose={() => setAdding(undefined)} />}
    </main>
  )
}

function Total({ label, dollars }: { label: string; dollars: number }) {
  return (
    <div role="group" aria-label={label}>
      <p>{label}</p>
      <p className="num text-[26px] leading-[1.2] font-bold tracking-[-.06em]">{money(dollars)}</p>
    </div>
  )
}

function Column({ stage, deals, onAdd }: { stage: Stage; deals: DealRow[]; onAdd: () => void }) {
  const { name, solid, tint } = stageOf(stage)
  const { count, value, expected } = totals(deals)
  return (
    <section aria-label={name} className={`flex min-h-0 flex-col rounded-t-xl ${tint}`}>
      <div className={`relative rounded-xl p-3.5 ${solid}`}>
        <h2 className="flex items-center gap-[3px] text-[16px] tracking-[-.01em]">
          {name}
          {stage === 'won' && <Icon name="check" size={15} />}
        </h2>
        <p className="text-[12px] font-medium">{plural(count, 'deal')}</p>
        <p className="num mt-4 text-[23px] leading-[1.2] font-bold tracking-[-.07em]">{money(value)}</p>
        <p className="text-[12px] font-medium">{money(expected)} expected</p>
        <button
          type="button"
          aria-label={`Add deal to ${name}`}
          title={`Add deal to ${name}`}
          onClick={onAdd}
          className="absolute top-[9px] right-[9px] grid size-[30px] place-items-center rounded-lg bg-white text-ink hover:bg-page"
        >
          <Icon name="plus" />
        </button>
      </div>
      <Droppable droppableId={stage}>
        {drop => (
          <ol
            ref={drop.innerRef}
            {...drop.droppableProps}
            className="min-h-0 flex-1 overflow-y-auto px-2 pt-2 pb-6 [scrollbar-width:none]"
          >
            {deals.map((deal, index) => (
              <Card key={deal.id} deal={deal} index={index} />
            ))}
            {drop.placeholder}
          </ol>
        )}
      </Droppable>
    </section>
  )
}

const Card = memo(function Card({ deal, index }: { deal: DealRow; index: number }) {
  return (
    <Draggable draggableId={String(deal.id)} index={index}>
      {(drag, { isDragging }) => (
        <li ref={drag.innerRef} {...drag.draggableProps} className="pb-2">
          <Link
            to={`/deals/${deal.id}`}
            {...drag.dragHandleProps}
            // It's a link that can also be dragged, and not a button.
            role={undefined}
            className={`block cursor-grab rounded-lg bg-white p-3 transition-shadow -outline-offset-2 hover:shadow-lift ${isDragging ? 'shadow-float' : ''}`}
          >
            <span className="flex items-center justify-between">
              <span className="num text-[19px] font-bold tracking-[-.06em]">{money(deal.value)}</span>
              {deal.late && <LateLabel />}
            </span>
            <span className="mt-[5px] block text-[13.5px] leading-[1.3] font-semibold break-words">{deal.name}</span>
            <span className="block truncate text-[12px] text-quiet">
              {deal.organization?.name ?? 'No organization'}
            </span>
            <span className="mt-[9px] flex items-center justify-between text-[12px]">
              <span className="num font-semibold tracking-[-.06em]">{deal.probability}%</span>
              <span className="text-quiet">{shortDate(deal.close_date)}</span>
            </span>
          </Link>
        </li>
      )}
    </Draggable>
  )
})
