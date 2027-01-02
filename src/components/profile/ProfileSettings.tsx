import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState, type FormEvent } from 'react'
import type { Profile } from '../../db/db'
import { loadProfile, saveProfile } from '../../db/profile'
import { useSettings } from '../../settings/SettingsContext'
import { distanceUnitFor } from '../../units'
import AppSnackbar from '../AppSnackbar'
import LoadProblem from '../LoadProblem'
import { useLoad } from '../useLoad'
import { useSave } from '../useSave'
import ProfileFields from './ProfileFields'
import { initialProfileValues, profileFromValues, type ProfileValues } from './profileValues'

/** The Settings section for editing the profile asked for at startup. `disabled` shows it without allowing changes. */
export default function ProfileSettings({ disabled = false }: { disabled?: boolean }) {
  const { data: saved, loaded, error, failed, retry } = useLoad(loadProfile)

  if (failed) return <LoadProblem what="your details" error={error} onRetry={retry} />
  if (!loaded) return null
  return <ProfileForm initial={saved} disabled={disabled} />
}

function ProfileForm({ initial, disabled }: { initial: Profile | undefined; disabled: boolean }) {
  const [saved, setSaved] = useState(initial)
  const unit = distanceUnitFor(useSettings().settings.unitSystem)
  const [values, setValues] = useState(() => initialProfileValues(saved))
  const [noticeOpen, setNoticeOpen] = useState(false)
  // Show the saved profile again in the new unit when the units change (dropping unsaved edits).
  const [shownUnit, setShownUnit] = useState(unit)
  if (shownUnit !== unit) {
    setShownUnit(unit)
    setValues(initialProfileValues(saved))
  }

  const profile = profileFromValues(values, unit)
  const { saving, error: saveError, save } = useSave()
  // Compares the fields shown, as entered, so a height rounded for display doesn't count as a change.
  const shown = (v: ProfileValues) => [...(unit === 'mi' ? [v.feet, v.inches] : [v.cm]), v.birthDate, v.sex].join('|')
  const changed = shown(values) !== shown(initialProfileValues(saved))

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!profile) return
    if (!(await save(() => saveProfile(profile)))) return
    setSaved(profile)
    setValues(initialProfileValues(profile))
    setNoticeOpen(true)
  }

  return (
    <Stack component="form" spacing={2} onSubmit={handleSubmit} noValidate sx={{ alignItems: 'stretch' }}>
      <Typography variant="h6" component="h2" sx={disabled ? { color: 'text.disabled' } : undefined}>
        About you
      </Typography>
      <ProfileFields values={values} unit={unit} disabled={disabled} onChange={(changes) => setValues((current) => ({ ...current, ...changes }))} />
      {saveError && <Alert severity="error">{saveError}</Alert>}
      <Button type="submit" variant="outlined" disabled={disabled || !profile || !changed || saving} sx={{ alignSelf: 'flex-start' }}>
        Save
      </Button>
      <AppSnackbar open={noticeOpen} message="Saved" onClose={() => setNoticeOpen(false)} />
    </Stack>
  )
}
