import { useEffect, useState, type ReactNode } from 'react'
import { loadProfile } from '../db/profile'
import { requestPersistentStorage } from '../db/storage'
import { hasWeightEntries } from '../db/weightEntries'
import FirstWeightScreen from './FirstWeightScreen'
import ProfileScreen from './ProfileScreen'
import StartupProblem from './StartupProblem'

interface Needs {
  weight: boolean
  profile: boolean
}

async function check(): Promise<Needs> {
  const [hasWeight, profile] = await Promise.all([hasWeightEntries(), loadProfile()])
  return { weight: !hasWeight, profile: !profile }
}

/**
 * On startup, requires the user's weight, then their profile (height, date of birth, sex), before using the
 * app, asking only for what's missing (or a backup to import instead). Checked only once, at startup: deleting weights later doesn't lock
 * the app until the next launch.
 */
export default function SetupGate({ children }: { children: ReactNode }) {
  const [needs, setNeeds] = useState<Needs | null>(null)
  const [error, setError] = useState<{ error: unknown } | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    check().then(
      (checked) => {
        if (!cancelled) setNeeds(checked)
      },
      (caught: unknown) => {
        if (!cancelled) setError({ error: caught })
      },
    )
    return () => {
      cancelled = true
    }
  }, [attempt])

  // Once there's data worth keeping, ask the browser not to clear it.
  const ready = needs !== null && !needs.weight && !needs.profile
  useEffect(() => {
    if (ready) void requestPersistentStorage()
  }, [ready])

  // An imported backup may have everything, or still be missing a step.
  const recheck = () => check().then(setNeeds, (caught: unknown) => setError({ error: caught }))

  if (error) {
    return (
      <StartupProblem
        error={error.error}
        onRetry={() => {
          setError(null)
          setAttempt((count) => count + 1)
        }}
      />
    )
  }
  if (needs === null) return null
  if (needs.weight) return <FirstWeightScreen onSaved={() => setNeeds({ ...needs, weight: false })} onImported={recheck} />
  if (needs.profile) return <ProfileScreen onSaved={() => setNeeds({ ...needs, profile: false })} onImported={recheck} />
  return children
}
