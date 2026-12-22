import { resetDb } from '../test/resetDb'
import { defaultSettings, loadSettings, saveSettings } from './settings'

beforeEach(resetDb)

describe('settings', () => {
  it('returns defaults when nothing has been saved', async () => {
    expect(await loadSettings()).toEqual(defaultSettings)
  })

  it('loads what was saved', async () => {
    await saveSettings({ weightUnit: 'kg' })
    expect(await loadSettings()).toEqual({ weightUnit: 'kg' })
  })
})
