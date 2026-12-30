import type {
  Activity,
  ActivityEdit,
  ActivityNew,
  ContactEdit,
  ContactNew,
  ContactPage,
  ContactRow,
  Dashboard,
  DealEdit,
  DealNew,
  DealPage,
  DealRow,
  Error as Problem,
  Move,
  OrganizationEdit,
  OrganizationNew,
  OrganizationPage,
  OrganizationRow,
} from './api-types'

/** Something the backend refused, or 0 when it didn't answer. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message)
  }
}

const NO_ANSWER = 'Check that Accountable is still running, then try again.'

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, NO_ANSWER)
  }
  if (response.status === 204) return undefined as T
  const answer = await response.json().catch(() => undefined)
  if (response.ok && answer !== undefined) return answer
  // The backend always explains itself, so no message means it wasn't the backend that answered.
  const problem = answer as Problem | undefined
  if (!problem?.message) throw new ApiError(0, NO_ANSWER)
  throw new ApiError(response.status, problem.message, problem.fields)
}

const records = <Row, Page, New, Edit>(path: string) => ({
  list: () => call<Row[]>('GET', path),
  one: (id: number) => call<Page>('GET', `${path}/${id}`),
  add: (values: New) => call<Row>('POST', path, values),
  edit: (id: number, changes: Edit) => call<Row>('PATCH', `${path}/${id}`, changes),
  remove: (id: number) => call<void>('DELETE', `${path}/${id}`),
})

export const api = {
  organizations: records<OrganizationRow, OrganizationPage, OrganizationNew, OrganizationEdit>('/organizations'),
  contacts: records<ContactRow, ContactPage, ContactNew, ContactEdit>('/contacts'),
  deals: records<DealRow, DealPage, DealNew, DealEdit>('/deals'),
  moveDeal: (id: number, move: Move) => call<DealRow>('POST', `/deals/${id}/move`, move),
  timeline: (section: 'contacts' | 'deals', id: number) => call<Activity[]>('GET', `/${section}/${id}/timeline`),
  addActivity: (values: ActivityNew) => call<Activity>('POST', '/activities', values),
  editActivity: (id: number, changes: ActivityEdit) => call<Activity>('PATCH', `/activities/${id}`, changes),
  removeActivity: (id: number) => call<void>('DELETE', `/activities/${id}`),
  dashboard: () => call<Dashboard>('GET', '/dashboard'),
}
