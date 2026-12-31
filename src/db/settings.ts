import { getDb, type Settings } from './db'

export const SETTINGS_KEY = 'app'

export const defaultSettings: Settings = {
  weightUnit: 'lb',
  distanceUnit: 'mi',
  untrackedMacros: [],
  showAddedWeight: false,
  patternChart: 'weightAndCalories',
  hiddenPatternLines: [],
  patternRange: '3m',
}

/** Loads saved settings, filling in defaults for anything not yet saved (e.g. settings added in a later version). */
export async function loadSettings(): Promise<Settings> {
  const db = await getDb()
  const saved = await db.get('settings', SETTINGS_KEY)
  return { ...defaultSettings, ...saved }
}

export async function saveSettings(settings: Settings): Promise<void> {
  const db = await getDb()
  await db.put('settings', settings, SETTINGS_KEY)
}
