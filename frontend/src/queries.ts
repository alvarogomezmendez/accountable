import { QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, ApiError } from './api'
import { say, sayProblem } from './components/Messages'

export type Section = 'organizations' | 'contacts' | 'deals'

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        // The backend is on this computer, so it can be reached without the internet.
        networkMode: 'always',
        retry: (failures, error) => failures < 1 && error instanceof ApiError && error.status === 0,
        retryDelay: 400,
      },
      mutations: { networkMode: 'always' },
    },
  })

export const useOrganizations = () => useQuery({ queryKey: ['organizations'], queryFn: api.organizations.list })
export const useContacts = () => useQuery({ queryKey: ['contacts'], queryFn: api.contacts.list })
export const useDeals = () => useQuery({ queryKey: ['deals'], queryFn: api.deals.list })

export const useOrganization = (id: number) =>
  useQuery({ queryKey: ['organizations', id], queryFn: () => api.organizations.one(id) })
export const useContact = (id: number) => useQuery({ queryKey: ['contacts', id], queryFn: () => api.contacts.one(id) })
export const useDeal = (id: number) => useQuery({ queryKey: ['deals', id], queryFn: () => api.deals.one(id) })

export const useTimeline = (section: 'contacts' | 'deals', id: number) =>
  useQuery({ queryKey: [section, id, 'timeline'], queryFn: () => api.timeline(section, id) })

export const useDashboard = () => useQuery({ queryKey: ['dashboard'], queryFn: api.dashboard })

/**
 * Saves a change. One change can show up on any screen (a won deal changes a contact, a timeline and the
 * dashboard), so everything on screen loads again afterwards, and the rest does when it's next opened.
 */
export function useSave<Values, Result>(save: (values: Values) => Promise<Result>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: save, onSuccess: () => client.invalidateQueries() })
}

/** Marks a follow-up done, or opens it again. */
export function useMarkDone() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) => api.editActivity(id, { done }),
    onSuccess: async (_, { done }) => {
      await client.invalidateQueries()
      say(done ? 'Follow-up done' : 'Follow-up reopened')
    },
    onError: error => sayProblem("Couldn't update the follow-up.", error),
  })
}

/** Deletes something. `gone` is the record's own query, which shouldn't load again on the page being left. */
export function useRemove(remove: () => Promise<unknown>, onRemoved: () => void, gone?: readonly [Section, number]) {
  const client = useQueryClient()
  return useMutation({
    mutationFn: remove,
    onSuccess: () => {
      onRemoved()
      return client.invalidateQueries({
        predicate: ({ queryKey }) => !gone || queryKey[0] !== gone[0] || queryKey[1] !== gone[1],
      })
    },
  })
}
