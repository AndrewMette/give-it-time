import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useState, type FormEvent } from 'react'
import { todayIso } from '../dates'
import { saveProfile } from '../db/profile'
import { saveWeightEntry } from '../db/weightEntries'
import { useSettings } from '../settings/SettingsContext'
import { distanceUnitFor, toKg, weightUnitFor, type UnitSystem } from '../units'
import SetupImport from './data/SetupImport'
import ProfileFields from './profile/ProfileFields'
import { convertHeight, initialProfileValues, profileFromValues } from './profile/profileValues'
import SetupLayout from './SetupLayout'
import { useSave } from './useSave'

// Saved as the app-wide units (they can be changed later in Settings), so distances follow too.
const unitLabels: Record<UnitSystem, string> = { imperial: 'Imperial (lb, ft)', metric: 'Metric (kg, cm)' }

interface SetupScreenProps {
  /** Ask for a current weight (saved for today). */
  needsWeight: boolean
  /** Ask for the profile: height, date of birth and sex. */
  needsProfile: boolean
  onSaved: () => void
  /** Called after importing a backup instead, which may or may not have had everything. */
  onImported: () => void
}

function intro(needsWeight: boolean, needsProfile: boolean): string {
  if (!needsProfile) return 'To get started, enter your current weight. It’s used to track your progress and estimate calories burned.'
  const asked = needsWeight ? 'Your weight, height, age and sex are' : 'Your height, age and sex are'
  return `${asked} used to estimate the calories your body burns, so the app can predict how your weight will change. You can change them later.`
}

/** Full-screen startup screen asking for whatever the app still needs: the current weight and/or the profile. */
export default function SetupScreen({ needsWeight, needsProfile, onSaved, onImported }: SetupScreenProps) {
  const { settings, updateSettings } = useSettings()
  const weightUnit = weightUnitFor(settings.unitSystem)
  const heightUnit = distanceUnitFor(settings.unitSystem)
  const [weight, setWeight] = useState('')
  const [values, setValues] = useState(() => initialProfileValues())
  const { saving, error: saveError, save } = useSave()

  const weightValue = Number(weight)
  const weightValid = weight.trim() !== '' && Number.isFinite(weightValue) && weightValue > 0
  const profile = profileFromValues(values, heightUnit)
  const isValid = (!needsWeight || weightValid) && (!needsProfile || profile !== undefined)

  function changeUnits(next: UnitSystem) {
    setValues((current) => convertHeight(current, heightUnit, distanceUnitFor(next)))
    updateSettings({ unitSystem: next })
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isValid) return
    // The weight replaces any for today, so trying again after the profile fails to save doesn't add a second one.
    const saved = await save(async () => {
      if (needsWeight) await saveWeightEntry({ date: todayIso(), weightKg: toKg(weightValue, weightUnit) })
      if (needsProfile && profile) await saveProfile(profile)
    })
    if (saved) onSaved()
  }

  return (
    <SetupLayout>
      <Stack component="form" spacing={3} onSubmit={handleSubmit} noValidate>
        <Stack spacing={1}>
          <Typography variant="h5" component="h1">
            Welcome to Give It Time
          </Typography>
          <Typography color="text.secondary">{intro(needsWeight, needsProfile)}</Typography>
        </Stack>
        <ToggleButtonGroup
          exclusive
          fullWidth
          color="primary"
          aria-label="Units"
          value={settings.unitSystem}
          onChange={(_, next: UnitSystem | null) => next && changeUnits(next)}
        >
          {(Object.keys(unitLabels) as UnitSystem[]).map((system) => (
            <ToggleButton key={system} value={system} sx={{ textTransform: 'none' }}>
              {unitLabels[system]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        {needsWeight && (
          <TextField
            label="Current weight"
            type="number"
            value={weight}
            onChange={(event) => setWeight(event.target.value)}
            required
            slotProps={{
              htmlInput: { inputMode: 'decimal', min: 0, step: 0.1 },
              input: { endAdornment: <InputAdornment position="end">{weightUnit}</InputAdornment> },
            }}
          />
        )}
        {needsProfile && (
          <ProfileFields values={values} unit={heightUnit} onChange={(changes) => setValues((current) => ({ ...current, ...changes }))} />
        )}
        {saveError && <Alert severity="error">{saveError}</Alert>}
        <Button type="submit" variant="contained" size="large" disabled={!isValid || saving}>
          Continue
        </Button>
      </Stack>
      <Divider sx={{ my: 3 }} />
      <SetupImport onImported={onImported} />
    </SetupLayout>
  )
}
