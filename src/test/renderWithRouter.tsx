import { render } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import App from '../App'
import { routes } from '../routes'

/** Renders the full app (theme + routes) at the given URL using an in-memory router, without the splash screen. */
export function renderAppAt(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  return { router, ...render(<App router={router} showSplash={false} />) }
}
