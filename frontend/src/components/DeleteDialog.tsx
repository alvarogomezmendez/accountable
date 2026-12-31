import { useQuery } from '@tanstack/react-query'
import { AlertDialog } from 'radix-ui'
import { useRef, type ReactNode } from 'react'
import type { ContactPage, DealPage, OrganizationPage } from '../api-types'
import { api } from '../api'
import { money, plural } from '../lib/format'
import { useRemove, type Section } from '../queries'
import { Button } from './Button'
import { say, sayProblem } from './Messages'

const KIND = { organizations: 'organization', contacts: 'contact', deals: 'deal' } as const

function andFollowUps(entries: string, followUps: number) {
  return followUps ? `${entries}, including ${plural(followUps, 'open follow-up')},` : entries
}

const willBe = (count: number) => (count === 1 ? 'will be' : 'will all be')

export function organizationWarning({ contacts, deals }: Pick<OrganizationPage, 'contacts' | 'deals'>) {
  const linked = [
    contacts.length && plural(contacts.length, 'contact'),
    deals.length && plural(deals.length, 'deal'),
  ].filter(Boolean)
  if (linked.length === 0) return ['No contacts or deals are linked to it.']
  return [`Its ${linked.join(' and ')} will be kept, without an organization.`]
}

export function contactWarning({
  deals,
  activity_count,
  open_follow_up_count,
}: Pick<ContactPage, 'deals' | 'activity_count' | 'open_follow_up_count'>) {
  const parts: string[] = []
  if (deals.length) parts.push(`Their ${plural(deals.length, 'deal')} will be kept, without a main contact.`)
  if (activity_count) {
    const entries = andFollowUps(`Their own ${plural(activity_count, 'activity', 'activities')}`, open_follow_up_count)
    parts.push(`${entries} ${willBe(activity_count)} deleted.`)
  }
  return parts.length ? parts : ['No deals or activities are linked to them.']
}

export function dealWarning(
  deal: Pick<DealPage, 'stage' | 'value' | 'activity_count' | 'open_follow_up_count' | 'organization' | 'contact'>,
) {
  const kept = [deal.organization && 'organization', deal.contact && 'contact'].filter(Boolean)
  const parts: string[] = []
  if (deal.stage === 'won')
    parts.push(`This deal is won, so its ${money(deal.value)} will leave the revenue on the dashboard.`)
  if (kept.length) parts.push(`Its ${kept.join(' and ')} will be kept.`)
  if (deal.activity_count) {
    const entries = andFollowUps(
      `Its ${plural(deal.activity_count, 'timeline entry', 'timeline entries')}`,
      deal.open_follow_up_count,
    )
    parts.push(`${entries} ${willBe(deal.activity_count)} deleted.`)
  }
  return parts.length ? parts : ['Nothing else is linked to it.']
}

async function warningFor(section: Section, id: number) {
  if (section === 'organizations') return organizationWarning(await api.organizations.one(id))
  if (section === 'contacts') return contactWarning(await api.contacts.one(id))
  return dealWarning(await api.deals.one(id))
}

/** Asks first, names the record, and says what will happen to everything linked to it. */
export function DeleteDialog({
  section,
  record,
  onClose,
  onDeleted,
}: {
  section: Section
  record: { id: number; name: string }
  onClose: () => void
  onDeleted?: () => void
}) {
  const kind = KIND[section]
  // Always counted again, so the numbers are the actual ones.
  const warning = useQuery({
    queryKey: [section, record.id, 'warning'],
    queryFn: () => warningFor(section, record.id),
    gcTime: 0,
  })
  return (
    <ConfirmDelete
      title={`Delete ${record.name}?`}
      action={`Delete ${kind}`}
      ready={warning.isSuccess}
      remove={() => api[section].remove(record.id)}
      onRemoved={() => {
        say(`${kind[0]!.toUpperCase()}${kind.slice(1)} deleted`)
        onDeleted?.()
      }}
      problem={`Couldn't delete the ${kind}.`}
      gone={[section, record.id]}
      onClose={onClose}
    >
      {warning.isError
        ? `Couldn't check what's linked to it. ${warning.error.message}`
        : (warning.data ?? ['Checking what is linked to it.']).join(' ')}
    </ConfirmDelete>
  )
}

export function ConfirmDelete({
  title,
  action,
  ready = true,
  remove,
  onRemoved,
  problem,
  gone,
  onClose,
  children,
}: {
  title: string
  action: string
  ready?: boolean
  remove: () => Promise<unknown>
  onRemoved: () => void
  problem: string
  gone?: readonly [Section, number]
  onClose: () => void
  children: ReactNode
}) {
  const cancel = useRef<HTMLButtonElement>(null)
  const finish = () => {
    onRemoved()
    onClose()
  }
  const { mutate, isPending } = useRemove(remove, finish, gone)
  return (
    <AlertDialog.Root open onOpenChange={open => !open && onClose()}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-ink/40" />
        <AlertDialog.Content
          onOpenAutoFocus={event => {
            event.preventDefault()
            cancel.current?.focus()
          }}
          className="fixed top-[32%] left-1/2 z-50 w-[460px] -translate-x-1/2 animate-fade-in rounded-panel bg-white p-7 shadow-float outline-none"
        >
          <AlertDialog.Title className="text-[22px] leading-tight break-words">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-3 mb-6 text-[15px] text-quiet">{children}</AlertDialog.Description>
          <div className="flex gap-2">
            <Button
              kind="danger"
              disabled={!ready || isPending}
              onClick={() =>
                mutate(undefined, {
                  onError: error => {
                    sayProblem(problem, error)
                    onClose()
                  },
                })
              }
            >
              {action}
            </Button>
            <AlertDialog.Cancel asChild>
              <Button ref={cancel} kind="soft">
                Cancel
              </Button>
            </AlertDialog.Cancel>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  )
}
