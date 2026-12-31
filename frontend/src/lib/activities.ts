import type { Activity } from '../api-types'
import { isoDate } from './format'
import { stageOf } from './stages'

export const TYPES = [
  { id: 'note', name: 'Note' },
  { id: 'call', name: 'Call' },
  { id: 'email', name: 'Email' },
] as const

export type LoggedType = (typeof TYPES)[number]['id']

export const typeName = (type: Activity['type']) => TYPES.find(({ id }) => id === type)?.name ?? 'Stage change'

/** What happened, such as "Moved from Proposal to Negotiation". */
export function whatHappened({
  type,
  description,
  from_stage,
  to_stage,
}: Pick<Activity, 'type' | 'description' | 'from_stage' | 'to_stage'>) {
  if (type !== 'stage_change') return description
  return `Moved from ${stageOf(from_stage!).name} to ${stageOf(to_stage!).name}`
}

export function followUpState(date: string, today = isoDate()) {
  if (date === today) return 'today'
  return date < today ? 'overdue' : 'upcoming'
}

/** Where an activity belongs, and the address of that page. */
export function parentOf({ contact, deal }: Pick<Activity, 'contact' | 'deal'>) {
  return deal
    ? { name: deal.name, path: `/deals/${deal.id}` }
    : { name: contact!.name, path: `/contacts/${contact!.id}` }
}
