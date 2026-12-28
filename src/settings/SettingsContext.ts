import { createContext, useContext } from 'react'
import type { Backup } from '../db/backup'
import type { Settings } from '../db/db'

export interface SettingsContextValue {
  settings: Settings
  updateSettings: (changes: Partial<Settings>) => Promise<void>
  /** Erases all local data and returns settings to their defaults. */
  deleteAllData: () => Promise<void>
  /** Replaces all local data with a backup's, including settings. */
  importData: (backup: Backup) => Promise<void>
}

export const SettingsContext = createContext<SettingsContextValue | null>(null)

export function useSettings(): SettingsContextValue {
  const value = useContext(SettingsContext)
  if (!value) throw new Error('useSettings must be used inside <SettingsProvider>')
  return value
}
