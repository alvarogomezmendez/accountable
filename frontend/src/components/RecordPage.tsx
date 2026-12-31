import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import type { Section } from '../queries'
import { Button } from './Button'
import { Icon } from './icons'
import { useTitle } from './Page'
import { isMissing, Loaded, NotFound } from './States'

const SECTION = { organizations: 'Organizations', contacts: 'Contacts', deals: 'Deals' }
const KIND = { organizations: 'organization', contacts: 'contact', deals: 'deal' }

/** Reads the record's id from the address. Anything that can't be one is "Not found". */
export function RecordRoute({ section, Page }: { section: Section; Page: (props: { id: number }) => ReactNode }) {
  const { id = '' } = useParams()
  // The key gives each record a fresh page, so nothing half typed moves to another record.
  return /^[1-9]\d{0,14}$/.test(id) ? (
    <Page key={id} id={Number(id)} />
  ) : (
    <NotFound section={section} what={KIND[section]} />
  )
}

/** One record's page: its name, labels and actions, then whatever it shows. */
export function RecordPage<Data extends { name: string }>({
  section,
  query,
  labels,
  onEdit,
  onDelete,
  children,
}: {
  section: Section
  query: UseQueryResult<Data>
  labels?: (record: Data) => ReactNode
  onEdit: () => void
  onDelete: () => void
  children: (record: Data) => ReactNode
}) {
  useTitle(query.data?.name ?? SECTION[section])
  if (isMissing(query)) return <NotFound section={section} what={KIND[section]} />
  return (
    <main className="min-w-0 px-7 pt-[30px] pb-9">
      <Link
        to={`/${section}`}
        className="-ml-1 inline-flex items-center gap-1 rounded-md pr-2 font-medium text-quiet hover:text-ink"
      >
        <Icon name="back" size={16} />
        {SECTION[section]}
      </Link>
      <Loaded query={query} what={`the ${KIND[section]}`}>
        {record => (
          <>
            <header className="mt-3 mb-[26px] flex items-start justify-between gap-6">
              <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
                <h1 className="min-w-0 pb-1 text-[38px] break-words">{record.name}</h1>
                {labels?.(record)}
              </div>
              <div className="flex gap-2">
                <Button kind="plain" icon="edit" onClick={onEdit}>
                  Edit
                </Button>
                <Button kind="plain" icon="delete" onClick={onDelete}>
                  Delete
                </Button>
              </div>
            </header>
            {children(record)}
          </>
        )}
      </Loaded>
    </main>
  )
}

/** A white panel with a heading. */
export function Panel({
  title,
  note,
  action,
  id,
  className = '',
  children,
}: {
  title: string
  note?: ReactNode
  action?: ReactNode
  id?: string
  className?: string
  children: ReactNode
}) {
  return (
    <section aria-label={title} id={id} className={`min-w-0 rounded-panel bg-white p-[22px] shadow-panel ${className}`}>
      <div className={`mb-4 flex min-h-[28px] justify-between gap-3 ${action ? 'items-center' : 'items-baseline'}`}>
        <h2>{title}</h2>
        {note && <span className="text-quiet">{note}</span>}
        {action}
      </div>
      {children}
    </section>
  )
}

/** Large figures straight on the page background, as on the dashboard. */
export function Figure({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div>
      <p>{label}</p>
      <p className="num text-[40px] leading-[1.2] font-bold tracking-[-.07em]">{children}</p>
      {note && <p className="text-quiet">{note}</p>}
    </div>
  )
}

/** A record's fields. An empty one says so, quietly. */
export function Details({ items }: { items: [label: string, value: ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[116px_minmax(0,1fr)] gap-x-4 gap-y-3">
      {items.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-quiet">{label}</dt>
          <dd className="font-medium break-words whitespace-pre-line">
            {value || <span className="font-normal text-quiet">None</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

export const TextLink = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="font-semibold text-cerulean-dark hover:underline">
    {children}
  </Link>
)
