import { Link } from 'react-router'
import type { ContactRow, DealRow } from '../api-types'
import { fullDate, money } from '../lib/format'
import { stageOrder } from '../lib/stages'
import { LateLabel, StageLabel, StatusLabel } from './Labels'

const ROW = 'flex items-center gap-4 rounded-lg px-3 py-2.5 hover:bg-page'

export function LinkedContacts({ contacts }: { contacts: ContactRow[] }) {
  return (
    <ul className="-mx-3">
      {contacts.map(contact => (
        <li key={contact.id}>
          <Link to={`/contacts/${contact.id}`} className={ROW}>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{contact.name}</span>
              <span className="block truncate text-[13px] text-quiet">{contact.job_title ?? 'No job title'}</span>
            </span>
            <StatusLabel status={contact.status} />
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Open deals first, in pipeline order, then won and lost. */
export function LinkedDeals({ deals }: { deals: DealRow[] }) {
  const sorted = deals.toSorted((a, b) => stageOrder(a.stage) - stageOrder(b.stage) || a.position - b.position)
  return (
    <ul className="-mx-3">
      {sorted.map(deal => (
        <li key={deal.id}>
          <Link to={`/deals/${deal.id}`} className={ROW}>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2">
                <span className="truncate font-semibold">{deal.name}</span>
                {deal.late && <LateLabel />}
              </span>
              <span className="block text-[13px] text-quiet">{fullDate(deal.close_date)}</span>
            </span>
            <span className="num font-semibold">{money(deal.value)}</span>
            <span className="flex w-[92px] justify-end">
              <StageLabel stage={deal.stage} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
