// Opens the real app at an address, with a stand-in for the backend.
import { QueryClientProvider } from '@tanstack/react-query'
import { render } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { onTestFinished, vi } from 'vitest'
import { routes } from '../App'
import { clearMessages, Messages } from '../components/Messages'
import { createQueryClient } from '../queries'

type Request = { method: string; path: string; body?: unknown }
type Reply = { status: number; body?: unknown }

/**
 * Answers GET requests from `records`, by path without /api, such as { '/deals': [] }. It's read on every
 * request, so a test can change it. An unknown path is a 404. `change` answers everything else, and
 * throwing from it means the backend is gone.
 */
export function openApp(
  address: string,
  records: Record<string, unknown>,
  change: (request: Request) => Reply = () => ({ status: 200, body: {} }),
) {
  const sent: Request[] = []
  vi.stubGlobal('fetch', async (url: string, { method, body }: { method: string; body?: string }) => {
    const path = url.replace(/^\/api/, '')
    if (method === 'GET') {
      if (path in records) return Response.json(records[path])
      return Response.json({ message: `Nothing at ${path}`, fields: {} }, { status: 404 })
    }
    const request = body === undefined ? { method, path } : { method, path, body: JSON.parse(body) }
    sent.push(request)
    const reply = change(request)
    return reply.status === 204 ? new Response(null, { status: 204 }) : Response.json(reply.body, reply)
  })
  onTestFinished(() => {
    vi.unstubAllGlobals()
    clearMessages()
  })
  const router = createMemoryRouter(routes, { initialEntries: [address] })
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
      <Messages />
    </QueryClientProvider>,
  )
  return { sent, router }
}
