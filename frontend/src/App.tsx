import { QueryClientProvider } from '@tanstack/react-query'
import { createBrowserRouter, type RouteObject } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { Layout } from './components/Layout'
import { Messages } from './components/Messages'
import { RecordRoute } from './components/RecordPage'
import { NotFound } from './components/States'
import { Contact } from './pages/Contact'
import { Contacts } from './pages/Contacts'
import { Dashboard } from './pages/Dashboard'
import { Deal } from './pages/Deal'
import { Deals } from './pages/Deals'
import { Organization } from './pages/Organization'
import { Organizations } from './pages/Organizations'
import { Pipeline } from './pages/Pipeline'
import { createQueryClient } from './queries'

export const routes: RouteObject[] = [
  {
    Component: Layout,
    children: [
      { path: '/', Component: Dashboard },
      { path: '/organizations', Component: Organizations },
      { path: '/organizations/:id', element: <RecordRoute section="organizations" Page={Organization} /> },
      { path: '/contacts', Component: Contacts },
      { path: '/contacts/:id', element: <RecordRoute section="contacts" Page={Contact} /> },
      { path: '/deals', Component: Deals },
      { path: '/deals/:id', element: <RecordRoute section="deals" Page={Deal} /> },
      { path: '/pipeline', Component: Pipeline },
      { path: '*', element: <NotFound /> },
    ],
  },
]

const router = createBrowserRouter(routes)
const queryClient = createQueryClient()

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
      <Messages />
    </QueryClientProvider>
  )
}
