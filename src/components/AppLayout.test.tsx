import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, todayIso } from '../dates'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

describe('AppLayout', () => {
  it('renders the home page by default', async () => {
    renderAppAt('/')
    expect(await screen.findByRole('heading', { name: 'Calories' })).toBeInTheDocument()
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

  it('shows Calories first and Exercises to its right', async () => {
    renderAppAt('/')
    const nav = await screen.findByRole('navigation')
    const labels = (await within(nav).findAllByRole('link')).map((link) => link.textContent)
    expect(labels).toEqual(['Calories', 'Exercises', 'Weight', 'Trends', 'Foods', 'Settings'])
  })

  it('keeps the day when switching between Calories and Exercises', async () => {
    const user = userEvent.setup()
    const lastWeek = addDays(todayIso(), -7)
    const { router } = renderAppAt(`/?date=${lastWeek}`)

    await user.click(await screen.findByRole('link', { name: 'Exercises' }))
    expect(router.state.location.pathname).toBe('/exercises')
    expect(await screen.findByLabelText('Date')).toHaveValue(lastWeek)

    await user.click(screen.getByRole('link', { name: 'Calories' }))
    expect(router.state.location.pathname).toBe('/')
    expect(await screen.findByLabelText('Date')).toHaveValue(lastWeek)
  })

  it('keeps the day from Log food, but not from other tabs', async () => {
    const user = userEvent.setup()
    const yesterday = addDays(todayIso(), -1)
    const { router } = renderAppAt(`/log-food?date=${yesterday}`)

    expect(await screen.findByRole('link', { name: 'Exercises' })).toHaveAttribute('href', `/exercises?date=${yesterday}`)
    await user.click(screen.getByRole('link', { name: 'Weight' }))
    await user.click(screen.getByRole('link', { name: 'Exercises' }))
    expect(router.state.location.search).toBe('')
  })

  it('shows a not-found page for unknown routes', async () => {
    renderAppAt('/nope')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
