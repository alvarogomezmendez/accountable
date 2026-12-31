import type { ContactRow, DealRow } from '../api-types'

export type Stage = DealRow['stage']
export type Status = ContactRow['status']

/** The stages in pipeline order. The backend owns the rules, so this only has what the screens show. */
export const STAGES = [
  {
    id: 'new',
    name: 'New',
    open: true,
    probability: 10,
    solid: 'bg-sea text-ink',
    tint: 'bg-sea-tint',
    chart: 'var(--color-sea)',
  },
  {
    id: 'qualified',
    name: 'Qualified',
    open: true,
    probability: 25,
    solid: 'bg-marigold text-ink',
    tint: 'bg-marigold-tint',
    chart: 'var(--color-marigold)',
  },
  {
    id: 'proposal',
    name: 'Proposal',
    open: true,
    probability: 50,
    solid: 'bg-coral text-ink',
    tint: 'bg-coral-tint',
    chart: 'var(--color-coral)',
  },
  // The darker Cerulean, because it carries small white text.
  {
    id: 'negotiation',
    name: 'Negotiation',
    open: true,
    probability: 75,
    solid: 'bg-cerulean-dark text-white',
    tint: 'bg-cerulean-tint',
    chart: 'var(--color-cerulean)',
  },
  {
    id: 'won',
    name: 'Won',
    open: false,
    probability: 100,
    solid: 'bg-ink text-white',
    tint: 'bg-ink-tint',
    chart: 'var(--color-ink)',
  },
  {
    id: 'lost',
    name: 'Lost',
    open: false,
    probability: 0,
    solid: 'bg-edge text-ink',
    tint: 'bg-line',
    chart: 'var(--color-edge)',
  },
] as const satisfies {
  id: Stage
  name: string
  open: boolean
  probability: number
  solid: string
  tint: string
  chart: string
}[]

export const stageOf = (id: Stage) => STAGES.find(stage => stage.id === id)!

export const stageOrder = (id: Stage) => STAGES.findIndex(stage => stage.id === id)

export const STATUSES = [
  { id: 'lead', name: 'Lead' },
  { id: 'qualified', name: 'Qualified' },
  { id: 'customer', name: 'Customer' },
] as const satisfies { id: Status; name: string }[]

export const statusName = (id: Status) => STATUSES.find(status => status.id === id)!.name
