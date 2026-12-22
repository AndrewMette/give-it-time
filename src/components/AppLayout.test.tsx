import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

describe('AppLayout', () => {
  it('renders the home page by default', async () => {
    renderAppAt('/')
    expect(await screen.findByRole('heading', { name: 'Today' })).toBeInTheDocument()
  })

  it('navigates between pages with the bottom navigation', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/')

    await user.click(await screen.findByRole('link', { name: 'Foods' }))

    expect(router.state.location.pathname).toBe('/foods')
    expect(screen.getByRole('heading', { name: 'Foods' })).toBeInTheDocument()
  })

  it('opens settings from the bottom navigation', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/')

    await user.click(await screen.findByRole('link', { name: 'Settings' }))

    expect(router.state.location.pathname).toBe('/settings')
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
  })

  it('shows a not-found page for unknown routes', async () => {
    renderAppAt('/nope')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
