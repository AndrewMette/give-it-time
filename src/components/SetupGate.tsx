import { useEffect, useState, type ReactNode } from 'react'
import { loadProfile } from '../db/profile'
import { hasWeightEntries } from '../db/weightEntries'
import FirstWeightScreen from './FirstWeightScreen'
import ProfileScreen from './ProfileScreen'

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

  useEffect(() => {
    let cancelled = false
    check().then((checked) => {
      if (!cancelled) setNeeds(checked)
    })
    return () => {
      cancelled = true
    }
  }, [])

  // An imported backup may have everything, or still be missing a step.
  const recheck = async () => setNeeds(await check())

  if (needs === null) return null
  if (needs.weight) return <FirstWeightScreen onSaved={() => setNeeds({ ...needs, weight: false })} onImported={recheck} />
  if (needs.profile) return <ProfileScreen onSaved={() => setNeeds({ ...needs, profile: false })} onImported={recheck} />
  return children
}
