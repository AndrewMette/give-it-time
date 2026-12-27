import { useEffect, useState, type ReactNode } from 'react'
import { loadProfile } from '../db/profile'
import { hasWeightEntries } from '../db/weightEntries'
import FirstWeightScreen from './FirstWeightScreen'
import ProfileScreen from './ProfileScreen'

interface Needs {
  weight: boolean
  profile: boolean
}

/**
 * On startup, requires the user's weight, then their profile (height, date of birth, sex), before using the
 * app, asking only for what's missing. Checked only once, at startup: deleting weights later doesn't lock
 * the app until the next launch.
 */
export default function SetupGate({ children }: { children: ReactNode }) {
  const [needs, setNeeds] = useState<Needs | null>(null)

  useEffect(() => {
    let cancelled = false
    Promise.all([hasWeightEntries(), loadProfile()]).then(([hasWeight, profile]) => {
      if (!cancelled) setNeeds({ weight: !hasWeight, profile: !profile })
    })
    return () => {
      cancelled = true
    }
  }, [])

  if (needs === null) return null
  if (needs.weight) return <FirstWeightScreen onSaved={() => setNeeds({ ...needs, weight: false })} />
  if (needs.profile) return <ProfileScreen onSaved={() => setNeeds({ ...needs, profile: false })} />
  return children
}
