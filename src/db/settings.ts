import { getDb, type Settings } from './db'

export const SETTINGS_KEY = 'app'

export const defaultSettings: Settings = {
  unitSystem: 'imperial',
  untrackedMacros: [],
  showAddedWeight: false,
  patternChart: 'weightAndCalories',
  hiddenPatternLines: [],
  patternRange: '3m',
  lastBackupAt: null,
}

/**
 * Loads saved settings, filling in defaults for anything not yet saved (e.g. settings added in a later version)
 * and leaving out any that are no longer used.
 */
export async function loadSettings(): Promise<Settings> {
  const db = await getDb()
  const saved = await db.get('settings', SETTINGS_KEY)
  const known = Object.entries(saved ?? {}).filter(([key]) => Object.hasOwn(defaultSettings, key))
  return { ...defaultSettings, ...Object.fromEntries(known) }
}

export async function saveSettings(settings: Settings): Promise<void> {
  const db = await getDb()
  await db.put('settings', settings, SETTINGS_KEY)
}
