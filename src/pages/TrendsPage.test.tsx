import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, todayIso } from '../dates'
import { defaultSettings, saveSettings } from '../db/settings'
import { saveWeightEntry } from '../db/weightEntries'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

const daysAgo = (days: number) => addDays(todayIso(), -days)

describe('TrendsPage', () => {
  it('asks for more weights until there are two', async () => {
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/trends')
    expect(await screen.findByText(/Record at least two weights/)).toBeInTheDocument()
  })

  it('charts weight and shows the change over the last 3 months by default', async () => {
    await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
    await saveWeightEntry({ date: daysAgo(200), weightKg: 90 })
    await saveWeightEntry({ date: daysAgo(60), weightKg: 85 })
    await saveWeightEntry({ date: daysAgo(30), weightKg: 83.5 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/trends')

    expect(await screen.findByRole('button', { name: '3M' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByLabelText('Weight change')).toHaveTextContent('−3.0 kg since')
    expect(screen.getByLabelText('Weight change')).toHaveTextContent('now 82.0 kg')
    expect(document.querySelector('.MuiLineChart-line')).not.toBeNull()
    // One point per weigh-in in the last 3 months; the one from 200 days ago is left out.
    expect(document.querySelectorAll('.MuiLineChart-mark')).toHaveLength(3)
  })

  it('changes the time range', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(200), weightKg: 90 })
    await saveWeightEntry({ date: daysAgo(20), weightKg: 85 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/trends')

    // In pounds by default: 8 kg ≈ 17.6 lb lost since the first weigh-in.
    await user.click(await screen.findByRole('button', { name: 'All' }))
    expect(screen.getByLabelText('Weight change')).toHaveTextContent('−17.6 lb')

    await user.click(screen.getByRole('button', { name: '1M' }))
    expect(screen.getByLabelText('Weight change')).toHaveTextContent('−6.6 lb')
  })

  it('says so when a range has no weights', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(300), weightKg: 90 })
    await saveWeightEntry({ date: daysAgo(200), weightKg: 85 })
    renderAppAt('/trends')

    await user.click(await screen.findByRole('button', { name: '1M' }))
    expect(screen.getByText('No weights recorded in this time range.')).toBeInTheDocument()
  })
})
