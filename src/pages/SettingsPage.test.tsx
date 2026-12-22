import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { loadSettings, saveSettings } from '../db/settings'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

describe('SettingsPage', () => {
  it('defaults the weight unit to pounds', async () => {
    renderAppAt('/settings')
    expect(await screen.findByRole('radio', { name: 'Pounds (lb)' })).toBeChecked()
  })

  it('shows the saved weight unit', async () => {
    await saveSettings({ weightUnit: 'kg' })
    renderAppAt('/settings')
    expect(await screen.findByRole('radio', { name: 'Kilograms (kg)' })).toBeChecked()
  })

  it('saves a new weight unit when selected', async () => {
    const user = userEvent.setup()
    renderAppAt('/settings')

    await user.click(await screen.findByRole('radio', { name: 'Kilograms (kg)' }))

    expect(screen.getByRole('radio', { name: 'Kilograms (kg)' })).toBeChecked()
    await waitFor(async () => expect(await loadSettings()).toEqual({ weightUnit: 'kg' }))
  })
})
