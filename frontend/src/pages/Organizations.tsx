import { useState } from 'react'
import { Link } from 'react-router'
import type { OrganizationRow } from '../api-types'
import { Button } from '../components/Button'
import { byNumber, byText, columnsFor, DataTable } from '../components/DataTable'
import { DeleteDialog } from '../components/DeleteDialog'
import { Page } from '../components/Page'
import { Empty, Loaded } from '../components/States'
import { OrganizationPanel } from '../forms/RecordPanel'
import { money, shortAddress } from '../lib/format'
import { useOrganizations } from '../queries'

const column = columnsFor<OrganizationRow>()

const columns = column.columns([
  column.accessor('name', {
    header: 'Name',
    sortFn: byText,
    meta: { search: true },
    cell: ({ row }) => (
      <Link to={`/organizations/${row.original.id}`} className="font-semibold hover:underline">
        {row.original.name}
      </Link>
    ),
  }),
  column.accessor(row => row.industry ?? undefined, {
    id: 'industry',
    header: 'Industry',
    sortFn: byText,
    meta: { search: true, width: '18%' },
  }),
  column.accessor(row => (row.website ? shortAddress(row.website) : undefined), {
    id: 'website',
    header: 'Website',
    sortFn: byText,
    meta: { search: true, width: '21%' },
    cell: ({ row, getValue }) =>
      row.original.website && (
        <a href={row.original.website} target="_blank" rel="noreferrer" className="text-cerulean-dark hover:underline">
          {getValue()}
        </a>
      ),
  }),
  column.accessor('contact_count', {
    header: 'Contacts',
    sortFn: byNumber,
    meta: { right: true, width: '92px' },
    cell: cell => <span className="num">{cell.getValue()}</span>,
  }),
  column.accessor('open_deal_count', {
    header: 'Open deals',
    sortFn: byNumber,
    meta: { right: true, width: '104px' },
    cell: cell => <span className="num">{cell.getValue()}</span>,
  }),
  column.accessor('open_value', {
    header: 'Open value',
    sortFn: byNumber,
    meta: { right: true, width: '106px' },
    cell: cell => <span className="num">{money(cell.getValue())}</span>,
  }),
])

export function Organizations() {
  const query = useOrganizations()
  const [editing, setEditing] = useState<number | 'new'>()
  const [deleting, setDeleting] = useState<OrganizationRow>()
  const add = (
    <Button icon="plus" onClick={() => setEditing('new')}>
      Add organization
    </Button>
  )
  return (
    <Page title="Organizations" action={add}>
      <Loaded query={query} what="your organizations">
        {data => (
          <DataTable
            label="Organizations"
            data={data}
            columns={columns}
            sortedBy="name"
            searchHint="Search name, industry or website"
            onEdit={record => setEditing(record.id)}
            onDelete={setDeleting}
            empty={
              <Empty title="No organizations yet" action={add}>
                Add the first company you do business with. Its contacts and deals can be linked to it.
              </Empty>
            }
          />
        )}
      </Loaded>
      {editing && (
        <OrganizationPanel id={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />
      )}
      {deleting && <DeleteDialog section="organizations" record={deleting} onClose={() => setDeleting(undefined)} />}
    </Page>
  )
}
