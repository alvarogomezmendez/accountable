import { render, screen } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { expect, test } from 'vitest'
import { Layout } from './Layout'

test('the sidebar links to every section and marks the current one', () => {
  render(
    <RouterProvider router={createMemoryRouter([{ path: '*', Component: Layout }], { initialEntries: ['/deals'] })} />,
  )
  const links = screen.getAllByRole('link')
  expect(links.map(link => link.textContent)).toEqual(['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline'])
  expect(screen.getByRole('link', { current: 'page' })).toHaveTextContent('Deals')
})
