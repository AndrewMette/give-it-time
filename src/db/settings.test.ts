import { resetDb } from '../test/resetDb'
import type { Settings } from './db'
import { defaultSettings, loadSettings, saveSettings } from './settings'

beforeEach(resetDb)

describe('settings', () => {
  it('returns defaults when nothing has been saved', async () => {
    expect(await loadSettings()).toEqual(defaultSettings)
  })

  it('loads what was saved', async () => {
    const settings: Settings = { weightUnit: 'kg', distanceUnit: 'km', untrackedMacros: ['fiberG'], showAddedWeight: true, patternChart: 'macros', hiddenPatternLines: ['netCalories', 'fatG'], patternRange: '1y' }
    await saveSettings(settings)
    expect(await loadSettings()).toEqual(settings)
  })
  it('fills in defaults for settings saved before they existed', async () => {
    // Settings saved before macro tracking existed only had a weight unit.
    await saveSettings({ weightUnit: 'kg' } as Settings)
    expect(await loadSettings()).toEqual({ ...defaultSettings, weightUnit: 'kg' })
  })
})
