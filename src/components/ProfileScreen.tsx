import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useState, type FormEvent } from 'react'
import { saveProfile } from '../db/profile'
import { useSettings } from '../settings/SettingsContext'
import { distanceUnitFor, type UnitSystem } from '../units'
import ProfileFields from './profile/ProfileFields'
import { convertHeight, initialProfileValues, profileFromValues } from './profile/profileValues'
import SetupImport from './data/SetupImport'
import SetupLayout from './SetupLayout'
import { useSave } from './useSave'

// Picking the height unit picks the units used everywhere, so weights and distances follow.
const heightUnitLabels: Record<UnitSystem, string> = { imperial: 'Feet and inches', metric: 'Centimeters' }

/** Full-screen startup step for the height, date of birth and sex that weight predictions depend on. */
export default function ProfileScreen({ onSaved, onImported }: { onSaved: () => void; onImported: () => void }) {
  const { settings, updateSettings } = useSettings()
  const unit = distanceUnitFor(settings.unitSystem)
  const [values, setValues] = useState(() => initialProfileValues())
  const { saving, error: saveError, save } = useSave()
  const profile = profileFromValues(values, unit)

  function changeUnits(next: UnitSystem) {
    setValues((current) => convertHeight(current, unit, distanceUnitFor(next)))
    // Saved as the app-wide units; they can be changed later in Settings.
    updateSettings({ unitSystem: next })
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!profile) return
    if (await save(() => saveProfile(profile))) onSaved()
  }

  return (
    <SetupLayout>
      <Stack component="form" spacing={3} onSubmit={handleSubmit} noValidate>
        <Stack spacing={1}>
          <Typography variant="h5" component="h1">
            About you
          </Typography>
          <Typography color="text.secondary">
            Your height, age and sex are used to estimate the calories your body burns, so the app can predict how
            your weight will change. You can change them later in Settings.
          </Typography>
        </Stack>
        <ToggleButtonGroup
          exclusive
          fullWidth
          color="primary"
          aria-label="Height unit"
          value={settings.unitSystem}
          onChange={(_, next: UnitSystem | null) => next && changeUnits(next)}
        >
          {(Object.keys(heightUnitLabels) as UnitSystem[]).map((option) => (
            <ToggleButton key={option} value={option} sx={{ textTransform: 'none' }}>
              {heightUnitLabels[option]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <ProfileFields values={values} unit={unit} onChange={(changes) => setValues((current) => ({ ...current, ...changes }))} />
        {saveError && <Alert severity="error">{saveError}</Alert>}
        <Button type="submit" variant="contained" size="large" disabled={!profile || saving}>
          Continue
        </Button>
      </Stack>
      <Divider sx={{ my: 3 }} />
      <SetupImport onImported={onImported} />
    </SetupLayout>
  )
}
