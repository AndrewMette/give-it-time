import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { formatIsoDate, todayIso } from '../dates'
import { saveSettings } from '../db/settings'
import { listWeightEntries, saveWeightEntry } from '../db/weightEntries'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'
import { toKg } from '../units'

beforeEach(resetDb)

function historyRows() {
  return within(screen.getByRole('list', { name: 'Weight history' })).getAllByRole('listitem')
}

describe('WeightPage', () => {
  it("defaults the date to today's local date", async () => {
    renderAppAt('/weight')
    expect(await screen.findByLabelText(/Date/)).toHaveValue(todayIso())
  })

  it('shows an empty state when nothing is recorded', async () => {
    renderAppAt('/weight')
    expect(await screen.findByText('No weights recorded yet.')).toBeInTheDocument()
  })

  it('disables saving until a positive weight is entered', async () => {
    const user = userEvent.setup()
    renderAppAt('/weight')
    const save = await screen.findByRole('button', { name: 'Save weight' })
    expect(save).toBeDisabled()

    await user.type(screen.getByRole('spinbutton', { name: /Weight/ }), '0')
    expect(save).toBeDisabled()

    await user.clear(screen.getByRole('spinbutton', { name: /Weight/ }))
    await user.type(screen.getByRole('spinbutton', { name: /Weight/ }), '180')
    expect(save).toBeEnabled()
  })

  it('saves a weight in kilograms and shows it in the history in the chosen unit', async () => {
    const user = userEvent.setup()
    renderAppAt('/weight')

    const weightInput = await screen.findByRole('spinbutton', { name: /Weight/ })
    await user.type(weightInput, '181.4')
    await user.click(screen.getByRole('button', { name: 'Save weight' }))

    await waitFor(() => expect(historyRows()).toHaveLength(1))
    expect(historyRows()[0]).toHaveTextContent(formatIsoDate(todayIso()))
    expect(historyRows()[0]).toHaveTextContent('181.4 lb')
    expect(weightInput).toHaveValue(null)

    const [saved] = await listWeightEntries()
    expect(saved.date).toBe(todayIso())
    expect(saved.weightKg).toBeCloseTo(toKg(181.4, 'lb'))
  })

  it('records a weight for a different date', async () => {
    const user = userEvent.setup()
    renderAppAt('/weight')

    const dateInput = await screen.findByLabelText(/Date/)
    await user.clear(dateInput)
    await user.type(dateInput, '2026-12-01')
    await user.type(screen.getByRole('spinbutton', { name: /Weight/ }), '185')
    await user.click(screen.getByRole('button', { name: 'Save weight' }))

    await waitFor(async () => expect((await listWeightEntries()).map((e) => e.date)).toEqual(['2026-12-01']))
  })

  it('lists history most recent first in the chosen unit', async () => {
    await saveSettings({ weightUnit: 'kg' })
    await saveWeightEntry({ id: 'a', date: '2026-12-01', weightKg: 84, createdAt: 1 })
    await saveWeightEntry({ id: 'c', date: '2026-12-20', weightKg: 82, createdAt: 3 })
    await saveWeightEntry({ id: 'b', date: '2026-12-10', weightKg: 83, createdAt: 2 })

    renderAppAt('/weight')

    await screen.findByRole('list', { name: 'Weight history' })
    expect(historyRows().map((row) => row.textContent)).toEqual([
      `${formatIsoDate('2026-12-20')}82.0 kg`,
      `${formatIsoDate('2026-12-10')}83.0 kg`,
      `${formatIsoDate('2026-12-01')}84.0 kg`,
    ])
  })
})
