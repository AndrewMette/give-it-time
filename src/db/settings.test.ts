import { resetDb } from '../test/resetDb'
import type { Settings } from './db'
import { defaultSettings, loadSettings, saveSettings } from './settings'

beforeEach(resetDb)

describe('settings', () => {
  it('returns defaults when nothing has been saved', async () => {
    expect(await loadSettings()).toEqual(defaultSettings)
  })

  it('loads what was saved', async () => {
    await saveSettings({ weightUnit: 'kg', distanceUnit: 'km', untrackedMacros: ['fiberG'] })
    expect(await loadSettings()).toEqual({ weightUnit: 'kg', distanceUnit: 'km', untrackedMacros: ['fiberG'] })
  })
  it('fills in defaults for settings saved before they existed', async () => {
    // Settings saved before macro tracking existed only had a weight unit.
    await saveSettings({ weightUnit: 'kg' } as Settings)
    expect(await loadSettings()).toEqual({ weightUnit: 'kg', distanceUnit: 'mi', untrackedMacros: [] })
  })
})
