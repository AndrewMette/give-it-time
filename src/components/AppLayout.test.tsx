import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderAppAt } from '../test/renderWithRouter'

describe('AppLayout', () => {
  it('renders the home page by default', () => {
    renderAppAt('/')
    expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument()
  })

  it('navigates between pages with the bottom navigation', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/')

    await user.click(screen.getByRole('link', { name: 'Foods' }))

    expect(router.state.location.pathname).toBe('/foods')
    expect(screen.getByRole('heading', { name: 'Foods' })).toBeInTheDocument()
  })

  it('shows a not-found page for unknown routes', () => {
    renderAppAt('/nope')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
