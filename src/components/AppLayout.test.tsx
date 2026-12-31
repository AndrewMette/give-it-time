import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, todayIso } from '../dates'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

describe('AppLayout', () => {
  it('renders the home page by default', async () => {
    renderAppAt('/')
    expect(await screen.findByRole('heading', { name: 'Journal' })).toBeInTheDocument()
  })

  it('navigates between pages with the bottom navigation', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/')

    await user.click(await screen.findByRole('link', { name: 'Pantry' }))

    expect(router.state.location.pathname).toBe('/pantry')
    expect(screen.getByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
  })

  it('opens settings from the bottom navigation', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/')

    await user.click(await screen.findByRole('link', { name: 'Settings' }))

    expect(router.state.location.pathname).toBe('/settings')
    expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument()
  })

  it('shows Journal first and Activity to its right', async () => {
    renderAppAt('/')
    const nav = await screen.findByRole('navigation')
    const labels = (await within(nav).findAllByRole('link')).map((link) => link.textContent)
    expect(labels).toEqual(['Journal', 'Activity', 'Weight', 'Patterns', 'Pantry', 'Settings'])
  })

  it('keeps the day when switching between Journal, Activity and Weight', async () => {
    const user = userEvent.setup()
    const lastWeek = addDays(todayIso(), -7)
    const { router } = renderAppAt(`/?date=${lastWeek}`)

    await user.click(await screen.findByRole('link', { name: 'Activity' }))
    expect(router.state.location.pathname).toBe('/activity')
    expect(await screen.findByLabelText('Date')).toHaveValue(lastWeek)

    await user.click(screen.getByRole('link', { name: 'Weight' }))
    expect(router.state.location.pathname).toBe('/weight')
    expect(await screen.findByLabelText('Date')).toHaveValue(lastWeek)

    // A day picked on Weight carries over too.
    await user.click(screen.getByRole('button', { name: 'Previous day' }))
    expect(screen.getByLabelText('Date')).toHaveValue(addDays(lastWeek, -1))

    await user.click(screen.getByRole('link', { name: 'Journal' }))
    expect(router.state.location.pathname).toBe('/')
    expect(await screen.findByLabelText('Date')).toHaveValue(addDays(lastWeek, -1))

    await user.click(screen.getByRole('link', { name: 'Weight' }))
    await user.click(screen.getByRole('link', { name: 'Journal' }))
    expect(router.state.location.pathname).toBe('/')
    expect(await screen.findByLabelText('Date')).toHaveValue(addDays(lastWeek, -1))
  })

  it('keeps the day from Log food, but not from other tabs', async () => {
    const user = userEvent.setup()
    const yesterday = addDays(todayIso(), -1)
    const { router } = renderAppAt(`/log-food?date=${yesterday}`)

    expect(await screen.findByRole('link', { name: 'Activity' })).toHaveAttribute('href', `/activity?date=${yesterday}`)
    await user.click(screen.getByRole('link', { name: 'Patterns' }))
    await user.click(await screen.findByRole('link', { name: 'Activity' }))
    expect(router.state.location.search).toBe('')
  })

  it('shows a not-found page for unknown routes', async () => {
    renderAppAt('/nope')
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
