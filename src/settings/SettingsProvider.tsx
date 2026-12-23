import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { deleteAllData as deleteAllStoredData, type Settings } from '../db/db'
import { defaultSettings, loadSettings, saveSettings } from '../db/settings'
import { SettingsContext } from './SettingsContext'

/**
 * Loads settings from IndexedDB and shares them app-wide. Renders nothing until they load
 * (a few milliseconds) so pages never flash with default values such as the wrong weight unit.
 */
export default function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null)

  useEffect(() => {
    let cancelled = false
    loadSettings().then((loaded) => {
      if (!cancelled) setSettings(loaded)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const updateSettings = useCallback(
    async (changes: Partial<Settings>) => {
      if (!settings) return
      const next = { ...settings, ...changes }
      setSettings(next)
      await saveSettings(next)
    },
    [settings],
  )

  const deleteAllData = useCallback(async () => {
    await deleteAllStoredData()
    setSettings(defaultSettings)
  }, [])

  const value = useMemo(
    () => (settings ? { settings, updateSettings, deleteAllData } : null),
    [settings, updateSettings, deleteAllData],
  )

  if (!value) return null
  return <SettingsContext value={value}>{children}</SettingsContext>
}
