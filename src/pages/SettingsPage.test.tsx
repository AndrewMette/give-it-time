import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { listFoods, saveFood } from '../db/foods'
import { defaultSettings, loadSettings, saveSettings } from '../db/settings'
import { listWeightEntries, saveWeightEntry } from '../db/weightEntries'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

describe('SettingsPage', () => {
  it('defaults the weight unit to pounds', async () => {
    renderAppAt('/settings')
    expect(await screen.findByRole('radio', { name: 'Pounds (lb)' })).toBeChecked()
  })

  it('shows the saved weight unit', async () => {
    await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
    renderAppAt('/settings')
    expect(await screen.findByRole('radio', { name: 'Kilograms (kg)' })).toBeChecked()
  })

  it('saves a new weight unit when selected', async () => {
    const user = userEvent.setup()
    renderAppAt('/settings')

    await user.click(await screen.findByRole('radio', { name: 'Kilograms (kg)' }))

    expect(screen.getByRole('radio', { name: 'Kilograms (kg)' })).toBeChecked()
    await waitFor(async () => expect(await loadSettings()).toEqual({ ...defaultSettings, weightUnit: 'kg' }))
  })

  it('defaults distances to miles and saves kilometers when selected', async () => {
    const user = userEvent.setup()
    renderAppAt('/settings')

    expect(await screen.findByRole('radio', { name: 'Miles and feet (mi, ft)' })).toBeChecked()
    await user.click(screen.getByRole('radio', { name: 'Kilometers and meters (km, m)' }))
    await waitFor(async () => expect(await loadSettings()).toEqual({ ...defaultSettings, distanceUnit: 'km' }))
  })

  it('turns on asking for added weight', async () => {
    const user = userEvent.setup()
    renderAppAt('/settings')

    const checkbox = await screen.findByRole('checkbox', { name: 'Ask for added weight on walks and jogs' })
    expect(checkbox).not.toBeChecked()
    await user.click(checkbox)
    await waitFor(async () => expect(await loadSettings()).toEqual({ ...defaultSettings, showAddedWeight: true }))
  })

  it('tracks every macro by default', async () => {
    renderAppAt('/settings')
    for (const name of ['Protein', 'Carbs', 'Fat', 'Fiber']) {
      expect(await screen.findByRole('checkbox', { name })).toBeChecked()
    }
  })

  it('saves which macros are tracked', async () => {
    const user = userEvent.setup()
    renderAppAt('/settings')

    await user.click(await screen.findByRole('checkbox', { name: 'Carbs' }))
    await user.click(screen.getByRole('checkbox', { name: 'Fiber' }))
    expect(screen.getByRole('checkbox', { name: 'Carbs' })).not.toBeChecked()
    await waitFor(async () => expect((await loadSettings()).untrackedMacros).toEqual(['carbsG', 'fiberG']))

    await user.click(screen.getByRole('checkbox', { name: 'Carbs' }))
    await waitFor(async () => expect((await loadSettings()).untrackedMacros).toEqual(['fiberG']))
  })

  describe('delete all data', () => {
    beforeEach(async () => {
      await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
      await saveWeightEntry({ date: '2026-12-20', weightKg: 82 })
      await saveFood({
        id: 'banana',
        kind: 'basic',
        name: 'Banana',
        servingAmount: 1,
        servingUnit: '',
        calories: 105,
        proteinG: 1.3,
        carbsG: 27,
        fatG: 0.4,
        fiberG: 3.1,
      })
    })

    it('keeps everything when the confirmation is cancelled', async () => {
      const user = userEvent.setup()
      renderAppAt('/settings')

      await user.click(await screen.findByRole('button', { name: 'Delete all data' }))
      const dialog = screen.getByRole('dialog', { name: 'Delete all data?' })
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(await listWeightEntries()).toHaveLength(1)
      expect(await listFoods()).toHaveLength(1)
      expect(await loadSettings()).toEqual({ ...defaultSettings, weightUnit: 'kg' })
    })

    it('erases weights, foods and settings once confirmed', async () => {
      const user = userEvent.setup()
      renderAppAt('/settings')
      expect(await screen.findByRole('radio', { name: 'Kilograms (kg)' })).toBeChecked()

      await user.click(screen.getByRole('button', { name: 'Delete all data' }))
      await user.click(
        within(screen.getByRole('dialog', { name: 'Delete all data?' })).getByRole('button', { name: 'Delete everything' }),
      )

      expect(await screen.findByText('All data deleted')).toBeInTheDocument()
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(screen.getByRole('radio', { name: 'Pounds (lb)' })).toBeChecked()
      expect(await listWeightEntries()).toEqual([])
      expect(await listFoods()).toEqual([])
      expect(await loadSettings()).toEqual(defaultSettings)
    })

    it('focuses Cancel so an accidental Enter does not delete anything', async () => {
      const user = userEvent.setup()
      renderAppAt('/settings')

      await user.click(await screen.findByRole('button', { name: 'Delete all data' }))

      expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    })
  })
})
