import { resetDb } from '../test/resetDb'
import type { Settings } from './db'
import { defaultSettings, loadSettings, saveSettings } from './settings'

beforeEach(resetDb)

describe('settings', () => {
  it('returns defaults when nothing has been saved', async () => {
    expect(await loadSettings()).toEqual(defaultSettings)
  })

  it('loads what was saved', async () => {
    const settings: Settings = { unitSystem: 'metric', untrackedMacros: ['fiberG'], showAddedWeight: true, patternChart: 'macros', hiddenPatternLines: ['netCalories', 'fatG'], patternRange: '1y', lastBackupAt: 1798470000000 }
    await saveSettings(settings)
    expect(await loadSettings()).toEqual(settings)
  })
  it('fills in defaults for settings saved before they existed', async () => {
    await saveSettings({ unitSystem: 'metric' } as Settings)
    expect(await loadSettings()).toEqual({ ...defaultSettings, unitSystem: 'metric' })
  })

  it('leaves out settings that are no longer used', async () => {
    // Weight and distance units were separate settings before the one unit system.
    await saveSettings({ weightUnit: 'kg', distanceUnit: 'km', showAddedWeight: true } as unknown as Settings)
    expect(await loadSettings()).toEqual({ ...defaultSettings, showAddedWeight: true })
  })
})
