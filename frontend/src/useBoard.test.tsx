import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, screen, waitFor, within } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, expect, test, vi } from 'vitest'
import type { DealRow } from './api-types'
import { clearMessages, Messages } from './components/Messages'
import { columnsOf } from './lib/board'
import { createQueryClient } from './queries'
import { aDeal } from './testing/records'
import { useBoard } from './useBoard'

afterEach(() => {
  vi.unstubAllGlobals()
  act(clearMessages)
})

const A = aDeal({ id: 1, name: 'A', position: 0 })
const B = aDeal({ id: 2, name: 'B', position: 1 })

type Backend = {
  stored: DealRow[]
  /** Deals load once this has resolved. */
  ready: Promise<void>
  moves: unknown[]
  answer: (response: Response) => void
}

/** The board on a backend that answers each move only when the test says so. */
async function openBoard() {
  const backend: Backend = { stored: [A, B], ready: Promise.resolve(), moves: [], answer: () => {} }
  vi.stubGlobal('fetch', (url: string, { method, body }: { method: string; body?: string }) => {
    if (method === 'GET') return backend.ready.then(() => Response.json(backend.stored))
    backend.moves.push({ url, body: JSON.parse(body!) })
    return new Promise<Response>(resolve => (backend.answer = resolve))
  })
  const client = createQueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      {children}
      <Messages />
    </QueryClientProvider>
  )
  // Every board that was on screen, such as "new AB, qualified ".
  const seen: string[] = []
  const { result } = renderHook(
    () => {
      const board = useBoard()
      const columns = columnsOf(board.deals ?? [])
      const names = (stage: 'new' | 'qualified') => columns[stage].map(deal => deal.name).join('')
      seen.push(`new ${names('new')}, qualified ${names('qualified')}`)
      return board
    },
    { wrapper },
  )
  await waitFor(() => expect(result.current.deals).toHaveLength(2))
  return {
    backend,
    seen,
    now: () => seen.at(-1),
    move: (...where: Parameters<typeof result.current.move>) => act(() => result.current.move(...where)),
    deals: () => result.current.deals,
  }
}

const problems = () =>
  within(screen.getByRole('region', { name: 'Messages' }))
    .queryAllByRole('listitem')
    .map(message => message.textContent)
const refusal = () => Response.json({ message: 'The board has changed.', fields: {} }, { status: 422 })

test('a move shows before it is saved, and never jumps back while newer deals load', async () => {
  const { backend, seen, now, move, deals } = await openBoard()
  move(1, 'qualified', 0)
  expect(now()).toBe('new B, qualified A')
  await waitFor(() => expect(backend.moves).toHaveLength(1))
  expect(backend.moves).toEqual([{ url: '/api/deals/1/move', body: { stage: 'qualified', before_deal_id: null } }])

  const before = seen.length - 1
  backend.stored = [
    { ...A, stage: 'qualified', probability: 25, value: 2000 },
    { ...B, position: 0 },
  ]
  const { promise, resolve: load } = Promise.withResolvers<void>()
  backend.ready = promise
  await act(async () => backend.answer(Response.json({})))
  load()
  // Then the board shows what's stored, with anything else that changed.
  await waitFor(() => expect(deals()?.find(deal => deal.id === 1)?.value).toBe(2000))
  expect(new Set(seen.slice(before))).toEqual(new Set(['new B, qualified A']))
  expect(problems()).toEqual([])
})

test('moves are saved one at a time, in the order they were made', async () => {
  const { backend, now, move, deals } = await openBoard()
  move(1, 'qualified', 0)
  move(2, 'qualified', 0)
  expect(now()).toBe('new , qualified BA')
  await waitFor(() => expect(backend.moves).toHaveLength(1))
  backend.answer(Response.json({}))
  await waitFor(() => expect(backend.moves).toHaveLength(2))
  expect(backend.moves).toEqual([
    { url: '/api/deals/1/move', body: { stage: 'qualified', before_deal_id: null } },
    { url: '/api/deals/2/move', body: { stage: 'qualified', before_deal_id: 1 } },
  ])
  // The first is saved, and the second still shows although it isn't.
  expect(now()).toBe('new , qualified BA')

  backend.stored = [
    { ...B, stage: 'qualified', position: 0, value: 2000 },
    { ...A, stage: 'qualified', position: 1 },
  ]
  backend.answer(Response.json({}))
  await waitFor(() => expect(deals()?.find(deal => deal.id === 2)?.value).toBe(2000))
  expect(now()).toBe('new , qualified BA')
})

test("a move that can't be saved goes back, and a message says why", async () => {
  const { backend, now, move } = await openBoard()
  move(1, 'qualified', 0)
  await waitFor(() => expect(backend.moves).toHaveLength(1))
  backend.answer(refusal())
  await waitFor(() => expect(now()).toBe('new AB, qualified '))
  expect(problems()).toEqual(["Couldn't move A. The board has changed."])
})

test('when one of several moves fails, the board ends up as it is stored', async () => {
  const { backend, now, move } = await openBoard()
  move(1, 'qualified', 0)
  move(2, 'qualified', 0)
  await waitFor(() => expect(backend.moves).toHaveLength(1))
  backend.answer(refusal())
  await waitFor(() => expect(backend.moves).toHaveLength(2))
  backend.stored = [
    { ...A, position: 0 },
    { ...B, stage: 'qualified', position: 0 },
  ]
  backend.answer(Response.json({}))
  await waitFor(() => expect(now()).toBe('new A, qualified B'))
  expect(problems()).toEqual(["Couldn't move A. The board has changed."])
})
