import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { ContactRow } from '../api-types'
import { Button } from '../components/Button'
import { byText, columnsFor, DataTable } from '../components/DataTable'
import { DeleteDialog } from '../components/DeleteDialog'
import { StatusLabel } from '../components/Labels'
import { Page } from '../components/Page'
import { Empty, Loaded } from '../components/States'
import { ContactPanel } from '../forms/RecordPanel'
import { statusName, STATUSES } from '../lib/stages'
import { useContacts } from '../queries'

const column = columnsFor<ContactRow>()

const columns = column.columns([
  column.accessor('name', {
    header: 'Name',
    sortFn: byText,
    meta: { search: true, width: '14.5%' },
    cell: ({ row }) => (
      <Link to={`/contacts/${row.original.id}`} className="font-semibold hover:underline">
        {row.original.name}
      </Link>
    ),
  }),
  column.accessor(row => row.organization?.name, {
    id: 'organization',
    header: 'Organization',
    sortFn: byText,
    meta: { search: true },
    cell: ({ row: { original } }) =>
      original.organization && (
        <Link to={`/organizations/${original.organization.id}`} className="hover:underline">
          {original.organization.name}
        </Link>
      ),
  }),
  column.accessor(row => row.job_title ?? undefined, {
    id: 'job_title',
    header: 'Job title',
    sortFn: byText,
    meta: { search: true, width: '17%' },
  }),
  column.accessor(row => row.email ?? undefined, {
    id: 'email',
    header: 'Email',
    sortFn: byText,
    meta: { search: true, width: '21%' },
    cell: ({ row: { original } }) =>
      original.email && (
        <a href={`mailto:${original.email}`} className="text-cerulean-dark hover:underline">
          {original.email}
        </a>
      ),
  }),
  column.accessor(row => row.phone ?? undefined, {
    id: 'phone',
    header: 'Phone',
    sortFn: byText,
    meta: { search: true, width: '120px' },
  }),
  column.accessor(row => statusName(row.status), {
    id: 'status',
    header: 'Status',
    // Lead, Qualified, Customer.
    sortFn: (a, b) => order(a.original) - order(b.original),
    meta: { width: '94px' },
    cell: ({ row }) => <StatusLabel status={row.original.status} />,
  }),
])

const order = (contact: ContactRow) => STATUSES.findIndex(status => status.id === contact.status)

export function Contacts() {
  const query = useContacts()
  const [parameters] = useSearchParams()
  const status = STATUSES.find(({ id }) => id === parameters.get('status'))
  const [editing, setEditing] = useState<number | 'new'>()
  const [deleting, setDeleting] = useState<ContactRow>()
  const shown = useMemo(
    () => (status ? query.data?.filter(contact => contact.status === status.id) : query.data),
    [query.data, status],
  )
  const add = (
    <Button icon="plus" onClick={() => setEditing('new')}>
      Add contact
    </Button>
  )
  return (
    <Page title="Contacts" action={add}>
      <Loaded query={query} what="your contacts">
        {all => (
          <DataTable
            label="Contacts"
            data={shown ?? all}
            columns={columns}
            sortedBy="name"
            searchHint="Search name, organization, email or phone"
            beside={<StatusFilter current={status?.id} />}
            onEdit={record => setEditing(record.id)}
            onDelete={setDeleting}
            empty={
              all.length === 0 ? (
                <Empty title="No contacts yet" action={add}>
                  Add the first person you deal with. New contacts start as leads.
                </Empty>
              ) : (
                <Empty small title={`No contacts with the status ${status?.name}`}>
                  Choose All to see everyone.
                </Empty>
              )
            }
          />
        )}
      </Loaded>
      {editing && <ContactPanel id={editing === 'new' ? undefined : editing} onClose={() => setEditing(undefined)} />}
      {deleting && <DeleteDialog section="contacts" record={deleting} onClose={() => setDeleting(undefined)} />}
    </Page>
  )
}

/** Links, so the filter is part of the address, and refresh and back work. */
function StatusFilter({ current }: { current?: string }) {
  const choices = [{ id: undefined, name: 'All' }, ...STATUSES]
  return (
    <nav aria-label="Filter by status" className="flex rounded-lg bg-page p-1">
      {choices.map(({ id, name }) => (
        <Link
          key={name}
          to={id ? `/contacts?status=${id}` : '/contacts'}
          preventScrollReset
          aria-current={id === current ? 'true' : undefined}
          className="rounded-md px-3 py-1.5 font-medium text-quiet hover:text-ink aria-[current=true]:bg-ink aria-[current=true]:text-white"
        >
          {name}
        </Link>
      ))}
    </nav>
  )
}
