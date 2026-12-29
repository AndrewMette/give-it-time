import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { importBackup, type Backup } from '../db/backup'
import { deleteAllData as deleteAllStoredData, onDbBlocked, type Settings } from '../db/db'
import { defaultSettings, loadSettings, saveSettings } from '../db/settings'
import StartupProblem from '../components/StartupProblem'
import { useErrorNotice } from '../errors/ErrorNoticeContext'
import { SettingsContext } from './SettingsContext'

/**
 * Loads settings from IndexedDB and shares them app-wide. Renders nothing until they load
 * (a few milliseconds) so pages never flash with default values such as the wrong weight unit. If the
 * database can't be opened, shows why (with Try again) instead.
 */
export default function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const { report } = useErrorNotice()
  const [problem, setProblem] = useState<{ error: unknown } | 'blocked' | null>(null)
  // Bumped by Try again to load once more.
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    const stopListening = onDbBlocked(() => {
      if (!cancelled) setProblem('blocked')
    })
    loadSettings().then(
      (loaded) => {
        if (cancelled) return
        setSettings(loaded)
        setProblem(null)
      },
      (error: unknown) => {
        if (!cancelled) setProblem({ error })
      },
    )
    return () => {
      cancelled = true
      stopListening()
    }
  }, [attempt])

  const updateSettings = useCallback(
    async (changes: Partial<Settings>) => {
      if (!settings) return
      const next = { ...settings, ...changes }
      // Shown right away; put back if it can't be saved (unless something else has changed since).
      setSettings(next)
      try {
        await saveSettings(next)
      } catch (error) {
        setSettings((current) => (current === next ? settings : current))
        report('save that setting', error)
      }
    },
    [settings, report],
  )

  const deleteAllData = useCallback(async () => {
    await deleteAllStoredData()
    setSettings(defaultSettings)
  }, [])

  const importData = useCallback(async (backup: Backup) => {
    await importBackup(backup)
    setSettings(await loadSettings())
  }, [])

  const value = useMemo(
    () => (settings ? { settings, updateSettings, deleteAllData, importData } : null),
    [settings, updateSettings, deleteAllData, importData],
  )

  if (problem === 'blocked') return <StartupProblem blocked />
  if (problem) {
    return (
      <StartupProblem
        error={problem.error}
        onRetry={() => {
          setProblem(null)
          setAttempt((count) => count + 1)
        }}
      />
    )
  }
  if (!value) return null
  return <SettingsContext value={value}>{children}</SettingsContext>
}
