import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../api'
import type { Section } from '../queries'
import { Button } from './Button'
import { useTitle } from './Page'

/** Shows only after a moment, because most screens are ready before that. */
export function Loading({ rows = 6 }: { rows?: number }) {
  return (
    <div role="status" className="grid animate-fade-in gap-3 [animation-delay:.25s] [animation-fill-mode:backwards]">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, row) => (
        <div key={row} className="h-11 animate-pulse rounded-lg bg-line" />
      ))}
    </div>
  )
}

export function Problem({ what, error, retry }: { what: string; error: Error; retry: () => void }) {
  return (
    <div role="alert" className="grid justify-items-center gap-3 py-14 text-center">
      <p className="text-[17px] font-semibold">Couldn't load {what}</p>
      <p className="max-w-[46ch] text-quiet">{error.message}</p>
      <Button kind="soft" onClick={retry}>
        Try again
      </Button>
    </div>
  )
}

/** Says what will be here, and what to do next. */
export function Empty({
  title,
  children,
  action,
  small = false,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
  small?: boolean
}) {
  return (
    <div className={`grid justify-items-center gap-2 text-center ${small ? 'py-6' : 'py-16'}`}>
      <p className={small ? 'font-semibold' : 'font-serif text-[34px] leading-tight'}>{title}</p>
      {children && <p className="max-w-[46ch] text-quiet">{children}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  )
}

const BACK: Record<Section, string> = {
  organizations: 'Back to organizations',
  contacts: 'Back to contacts',
  deals: 'Back to deals',
}

export function NotFound({ section, what = 'page' }: { section?: Section; what?: string }) {
  useTitle('Not found')
  return (
    <main className="px-7 pt-[30px]">
      <h1>Not found</h1>
      <p className="mt-5 mb-6 max-w-[52ch] text-[16px] text-quiet">
        {section ? `This ${what} doesn't exist. It may have been deleted.` : "There's nothing at this address."}
      </p>
      <Link
        to={section ? `/${section}` : '/'}
        className="inline-flex h-11 items-center rounded-lg bg-sea px-5 text-[15px] font-semibold hover:brightness-95"
      >
        {section ? BACK[section] : 'Back to the dashboard'}
      </Link>
    </main>
  )
}

/** Shows a query's loading and error states, then its data. */
export function Loaded<Data>({
  query,
  what,
  children,
  loading = <Loading />,
}: {
  query: UseQueryResult<Data>
  what: string
  children: (data: Data) => ReactNode
  loading?: ReactNode
}) {
  if (query.data !== undefined) return children(query.data)
  if (!query.isError) return loading
  return <Problem what={what} error={query.error} retry={() => query.refetch()} />
}

export const isMissing = (query: { error: Error | null }) =>
  query.error instanceof ApiError && query.error.status === 404
