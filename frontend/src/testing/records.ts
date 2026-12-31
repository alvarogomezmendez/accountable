// Records for tests. Each takes only the fields a test cares about.
import type { Activity, ContactPage, Dashboard, DealPage, FollowUp, MonthFigures, OrganizationPage } from '../api-types'

export const anOrganization = (fields: Partial<OrganizationPage> = {}): OrganizationPage => ({
  id: 1,
  name: 'Acme',
  website: null,
  industry: null,
  notes: null,
  contact_count: 0,
  open_deal_count: 0,
  open_value: 0,
  contacts: [],
  deals: [],
  ...fields,
})

export const aContact = (fields: Partial<ContactPage> = {}): ContactPage => ({
  id: 1,
  name: 'Ana Silva',
  email: null,
  phone: null,
  job_title: null,
  status: 'lead',
  organization: null,
  deals: [],
  activity_count: 0,
  open_follow_up_count: 0,
  ...fields,
})

export const aDeal = (fields: Partial<DealPage> = {}): DealPage => ({
  id: 1,
  name: 'Website',
  value: 1000,
  stage: 'new',
  probability: 10,
  close_date: null,
  late: false,
  position: 0,
  organization: null,
  contact: null,
  activity_count: 0,
  open_follow_up_count: 0,
  ...fields,
})

export const anActivity = (fields: Partial<Activity> = {}): Activity => ({
  id: 1,
  type: 'note',
  description: 'Asked for a quote',
  from_stage: null,
  to_stage: null,
  occurred_at: '2026-06-17T12:00:00Z',
  follow_up_date: null,
  done: false,
  contact: { id: 1, name: 'Ana Silva' },
  deal: null,
  ...fields,
})

export const aFollowUp = (fields: Partial<FollowUp> = {}): FollowUp => ({
  ...anActivity(),
  follow_up_date: '2026-06-18',
  state: 'upcoming',
  ...fields,
})

const months: MonthFigures[] = Array.from({ length: 12 }, (_, index) => ({
  month: `${index < 6 ? 2025 : 2026}-${String(((index + 6) % 12) + 1).padStart(2, '0')}-01`,
  revenue: 0,
  deals: 0,
}))

/** The dashboard of an empty database, on June 17, 2026. */
export const aDashboard = (fields: Partial<Dashboard> = {}): Dashboard => ({
  today: '2026-06-17',
  this_month: { revenue: 0, deals: 0 },
  last_month: { revenue: 0, deals: 0 },
  open: { count: 0, value: 0, expected: 0 },
  stages: (['new', 'qualified', 'proposal', 'negotiation'] as const).map(stage => ({
    stage,
    count: 0,
    value: 0,
    expected: 0,
  })),
  months,
  funnel: (['new', 'qualified', 'proposal', 'negotiation', 'won'] as const).map(stage => ({ stage, value: 0 })),
  follow_ups: [],
  recent: [],
  ...fields,
})
