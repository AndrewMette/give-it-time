import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, formatIsoDate, todayIso } from '../dates'
import { defaultSettings, saveSettings } from '../db/settings'
import { listWeightEntries, saveWeightEntry } from '../db/weightEntries'
import { breakDb } from '../test/breakDb'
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

    fireEvent.change(await screen.findByLabelText(/Date/), { target: { value: '2026-12-01' } })
    await user.type(screen.getByRole('spinbutton', { name: /Weight/ }), '185')
    await user.click(screen.getByRole('button', { name: 'Save weight' }))

    await waitFor(async () => expect((await listWeightEntries()).map((e) => e.date)).toEqual(['2026-12-01']))
  })

  it("won't pick a future date", async () => {
    renderAppAt('/weight')

    const dateInput = await screen.findByLabelText(/Date/)
    expect(dateInput).toHaveAttribute('max', todayIso())
    expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled()
    fireEvent.change(dateInput, { target: { value: addDays(todayIso(), 1) } })
    expect(dateInput).toHaveValue(todayIso())
  })

  it('steps between days with the arrows, like the Journal page', async () => {
    const user = userEvent.setup()
    renderAppAt('/weight')
    const yesterday = addDays(todayIso(), -1)

    await user.click(await screen.findByRole('button', { name: 'Previous day' }))
    expect(screen.getByLabelText(/Date/)).toHaveValue(yesterday)
    expect(screen.getByText(formatIsoDate(yesterday))).toBeInTheDocument()
    await user.type(screen.getByRole('spinbutton', { name: /Weight/ }), '185')
    await user.click(screen.getByRole('button', { name: 'Save weight' }))
    await waitFor(async () => expect((await listWeightEntries()).map((e) => e.date)).toEqual([yesterday]))

    await user.click(screen.getByRole('button', { name: 'Back to today' }))
    expect(screen.getByLabelText(/Date/)).toHaveValue(todayIso())
    expect(screen.getByText('Today')).toBeInTheDocument()
  })

  it('says when a weight can’t be saved, keeping what was entered', async () => {
    const user = userEvent.setup()
    renderAppAt('/weight')
    await user.type(await screen.findByRole('spinbutton', { name: /Weight/ }), '185')
    await breakDb()

    await user.click(screen.getByRole('button', { name: 'Save weight' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t save. Give It Time was updated in another tab or window. Reload the app to keep going. What you entered is still here, so you can try again.',
    )
    expect(screen.getByRole('spinbutton', { name: /Weight/ })).toHaveValue(185)
    expect(screen.getByRole('button', { name: 'Save weight' })).toBeEnabled()
  })

  it('lists history most recent first in the chosen unit', async () => {
    await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
    await saveWeightEntry({ date: '2026-12-01', weightKg: 84 })
    await saveWeightEntry({ date: '2026-12-20', weightKg: 82 })
    await saveWeightEntry({ date: '2026-12-10', weightKg: 83 })

    renderAppAt('/weight')

    await screen.findByRole('list', { name: 'Weight history' })
    expect(historyRows().map((row) => row.textContent)).toEqual([
      `${formatIsoDate('2026-12-20')}82.0 kg`,
      `${formatIsoDate('2026-12-10')}83.0 kg`,
      `${formatIsoDate('2026-12-01')}84.0 kg`,
    ])
  })
  it('replaces the existing weight when saving again for the same date', async () => {
    const user = userEvent.setup()
    renderAppAt('/weight')
    const weightInput = await screen.findByRole('spinbutton', { name: /Weight/ })

    await user.type(weightInput, '181')
    await user.click(screen.getByRole('button', { name: 'Save weight' }))
    await waitFor(() => expect(historyRows()[0]).toHaveTextContent('181.0 lb'))

    await user.type(weightInput, '180.2')
    await user.click(screen.getByRole('button', { name: 'Save weight' }))

    await waitFor(() => expect(historyRows()[0]).toHaveTextContent('180.2 lb'))
    expect(historyRows()).toHaveLength(1)
    expect(await listWeightEntries()).toHaveLength(1)
  })

  it('deletes an entry from the history', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: '2026-12-10', weightKg: 83 })
    await saveWeightEntry({ date: '2026-12-20', weightKg: 82 })
    renderAppAt('/weight')

    await user.click(await screen.findByRole('button', { name: `Delete weight for ${formatIsoDate('2026-12-20')}` }))

    await waitFor(() => expect(historyRows()).toHaveLength(1))
    expect(historyRows()[0]).toHaveTextContent(formatIsoDate('2026-12-10'))
    expect((await listWeightEntries()).map((e) => e.date)).toEqual(['2026-12-10'])
  })

  it('returns to the empty state after deleting the last entry', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: '2026-12-20', weightKg: 82 })
    renderAppAt('/weight')

    await user.click(await screen.findByRole('button', { name: `Delete weight for ${formatIsoDate('2026-12-20')}` }))

    expect(await screen.findByText('No weights recorded yet.')).toBeInTheDocument()
  })
  it('restores a deleted entry when Undo is pressed', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: '2026-12-20', weightKg: 82 })
    renderAppAt('/weight')

    await user.click(await screen.findByRole('button', { name: `Delete weight for ${formatIsoDate('2026-12-20')}` }))
    expect(await screen.findByText(`Deleted weight for ${formatIsoDate('2026-12-20')}`)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Undo' }))

    await waitFor(() => expect(historyRows()).toHaveLength(1))
    expect(historyRows()[0]).toHaveTextContent(formatIsoDate('2026-12-20'))
    expect(await listWeightEntries()).toEqual([{ id: '2026-12-20', date: '2026-12-20', weightKg: 82 }])
  })

  it('says when a weight can’t be deleted, keeps it listed, and offers no Undo', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: '2026-12-20', weightKg: 82 })
    renderAppAt('/weight')
    const remove = await screen.findByRole('button', { name: `Delete weight for ${formatIsoDate('2026-12-20')}` })
    await breakDb()

    await user.click(remove)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t delete that weight. Give It Time was updated in another tab or window. Reload the app to keep going.',
    )
    expect(historyRows()).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Undo' })).not.toBeInTheDocument()
  })

  it('says when Undo fails', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: '2026-12-20', weightKg: 82 })
    renderAppAt('/weight')
    await user.click(await screen.findByRole('button', { name: `Delete weight for ${formatIsoDate('2026-12-20')}` }))
    const undo = await screen.findByRole('button', { name: 'Undo' })
    await breakDb()

    await user.click(undo)

    expect(await screen.findByRole('alert')).toHaveTextContent(/^Couldn’t restore that weight\./)
  })

  it('notes when saving will replace the weight already recorded for the chosen date', async () => {
    await saveWeightEntry({ date: todayIso(), weightKg: toKg(181, 'lb') })
    await saveWeightEntry({ date: '2026-12-01', weightKg: toKg(185, 'lb') })
    renderAppAt('/weight')

    expect(await screen.findByText('Replaces 181.0 lb already recorded for this day')).toBeInTheDocument()

    const dateInput = screen.getByLabelText(/Date/)
    fireEvent.change(dateInput, { target: { value: '2026-12-01' } })
    expect(screen.getByText('Replaces 185.0 lb already recorded for this day')).toBeInTheDocument()

    fireEvent.change(dateInput, { target: { value: '2026-11-15' } })
    expect(screen.queryByText(/already recorded for this day/)).not.toBeInTheDocument()
  })

  it('shows a problem instead of an empty history when weights can’t be loaded', async () => {
    const user = userEvent.setup()
    renderAppAt('/')
    await screen.findByText('Nothing logged yet today.')
    await breakDb()

    await user.click(screen.getByRole('link', { name: 'Weight' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load your weights.')
    expect(screen.queryByText('No weights recorded yet.')).not.toBeInTheDocument()
  })
})
