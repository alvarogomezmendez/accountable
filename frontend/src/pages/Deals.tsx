import { useState } from 'react'
import { Link } from 'react-router'
import type { DealRow } from '../api-types'
import { Button } from '../components/Button'
import { byNumber, byText, columnsFor, DataTable } from '../components/DataTable'
import { DeleteDialog } from '../components/DeleteDialog'
import { LateLabel, StageLabel } from '../components/Labels'
import { Page } from '../components/Page'
import { Empty, Loaded } from '../components/States'
import { DealPanel } from '../forms/RecordPanel'
import { fullDate, money } from '../lib/format'
import { stageOf, stageOrder } from '../lib/stages'
import { useDeals } from '../queries'

const column = columnsFor<DealRow>()

const columns = column.columns([
  column.accessor('name', {
    header: 'Name',
    sortFn: byText,
    meta: { search: true },
    cell: ({ row }) => (
      <Link to={`/deals/${row.original.id}`} className="font-semibold hover:underline">
        {row.original.name}
      </Link>
    ),
  }),
  column.accessor(row => row.organization?.name, {
    id: 'organization',
    header: 'Organization',
    sortFn: byText,
    meta: { search: true, width: '17%' },
    cell: ({ row: { original } }) =>
      original.organization && (
        <Link to={`/organizations/${original.organization.id}`} className="hover:underline">
          {original.organization.name}
        </Link>
      ),
  }),
  column.accessor(row => row.contact?.name, {
    id: 'contact',
    header: 'Main contact',
    sortFn: byText,
    meta: { search: true, width: '14%' },
    cell: ({ row: { original } }) =>
      original.contact && (
        <Link to={`/contacts/${original.contact.id}`} className="hover:underline">
          {original.contact.name}
        </Link>
      ),
  }),
  column.accessor(row => stageOf(row.stage).name, {
    id: 'stage',
    header: 'Stage',
    sortFn: (a, b) => stageOrder(a.original.stage) - stageOrder(b.original.stage),
    meta: { search: true, width: '106px' },
    cell: ({ row }) => <StageLabel stage={row.original.stage} />,
  }),
  column.accessor('value', {
    header: 'Value',
    sortFn: byNumber,
    meta: { right: true, width: '92px' },
    cell: cell => <span className="num">{money(cell.getValue())}</span>,
  }),
  column.accessor('probability', {
    header: 'Probability',
    sortFn: byNumber,
    meta: { right: true, width: '100px' },
    cell: cell => <span className="num">{cell.getValue()}%</span>,
  }),
  column.accessor(row => row.close_date ?? undefined, {
    id: 'close_date',
    header: 'Close date',
    sortFn: byText,
    meta: { width: '158px' },
    cell: ({ row: { original } }) => (
      <span className="flex items-center gap-2">
        <span className={original.close_date ? 'num' : 'text-quiet'}>{fullDate(original.close_date)}</span>
        {original.late && <LateLabel />}
      </span>
    ),
  }),
])

export function Deals() {
  const query = useDeals()
  const [editing, setEditing] = useState<number | 'new'>()
  const [deleting, setDeleting] = useState<DealRow>()
  const add = (
    <Button icon="plus" onClick={() => setEditing('new')}>
      Add deal
    </Button>
  )
  return (
    <Page title="Deals" action={add}>
      <Loaded query={query} what="your deals">
        {data => (
          <DataTable
            label="Deals"
            data={data}
            columns={columns}
            sortedBy="close_date"
            searchHint="Search name, organization, contact or stage"
            onEdit={record => setEditing(record.id)}
            onDelete={setDeleting}
            empty={
              <Empty title="No deals yet" action={add}>
                Add the first sale you're working on. It needs a name, a value and a stage.
              </Empty>
            }
          />
        )}
      </Loaded>
      {editing && <DealPanel id={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteDialog section="deals" record={deleting} onClose={() => setDeleting(undefined)} />}
    </Page>
  )
}
