import { render } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import App from '../App'
import { routes } from '../routes'

interface RenderAppOptions {
  /** Show the startup steps (first weight, then profile) for whatever is missing. Off by default so tests start in the app. */
  requireSetup?: boolean
}

/** Renders the full app (theme + routes) at the given URL using an in-memory router, without the splash screen. */
export function renderAppAt(path = '/', { requireSetup = false }: RenderAppOptions = {}) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  return { router, ...render(<App router={router} showSplash={false} requireSetup={requireSetup} />) }
}
