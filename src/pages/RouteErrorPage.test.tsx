import { render, screen } from '@testing-library/react'
import { createMemoryRouter, type RouteObject } from 'react-router'
import App from '../App'
import { routes } from '../routes'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

/** Renders the app with one extra page under the layout, as `renderAppAt` would. */
function renderWithPage(page: RouteObject) {
  const [{ path, element, errorElement, children }] = routes
  const router = createMemoryRouter([{ path, element, errorElement, children: [...children!, page] }], {
    initialEntries: [`/${page.path}`],
  })
  render(<App router={router} showSplash={false} requireSetup={false} />)
}

describe('the error screen', () => {
  // React logs the errors these tests cause on purpose.
  beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}))
  afterEach(() => jest.restoreAllMocks())

  it('says the app was updated when a page’s code is gone after an update', async () => {
    renderWithPage({
      path: 'charts',
      lazy: () => Promise.reject(new TypeError('Failed to fetch dynamically imported module: /assets/TrendsPage-abc123.js')),
    })

    expect(await screen.findByRole('heading', { name: 'Give It Time was updated' })).toBeInTheDocument()
    expect(screen.getByText('Reload to finish updating. Your data hasn’t been changed.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Go to Calories' })).not.toBeInTheDocument()
  })

  it('offers Reload, or a way back to Calories, when a page crashes', async () => {
    function Broken(): never {
      throw new Error('bug')
    }
    renderWithPage({ path: 'broken', element: <Broken /> })

    expect(await screen.findByRole('heading', { name: 'Something went wrong' })).toBeInTheDocument()
    expect(screen.getByText('Reload to try again. Your data hasn’t been changed.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Go to Calories' })).toBeInTheDocument()
  })
})
