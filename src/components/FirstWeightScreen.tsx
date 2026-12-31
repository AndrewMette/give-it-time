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
import { saveWeightEntry } from '../db/weightEntries'
import { useSettings } from '../settings/SettingsContext'
import SetupImport from './data/SetupImport'
import SetupLayout from './SetupLayout'
import { useSave } from './useSave'
import { toKg, weightUnitFor, type UnitSystem } from '../units'

// Picking the weight unit picks the units used everywhere, so heights and distances follow.
const weightUnitLabels: Record<UnitSystem, string> = { imperial: 'Pounds (lb)', metric: 'Kilograms (kg)' }

interface FirstWeightScreenProps {
  onSaved: () => void
  /** Called after importing a backup instead, which may or may not have had a weight. */
  onImported: () => void
}

/** Full-screen first-run step that records the user's current weight, which other features depend on. */
export default function FirstWeightScreen({ onSaved, onImported }: FirstWeightScreenProps) {
  const { settings, updateSettings } = useSettings()
  const [weight, setWeight] = useState('')
  const { saving, error: saveError, save } = useSave()
  const weightUnit = weightUnitFor(settings.unitSystem)

  const weightValue = Number(weight)
  const isValid = weight.trim() !== '' && Number.isFinite(weightValue) && weightValue > 0

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isValid) return
    if (await save(() => saveWeightEntry({ date: todayIso(), weightKg: toKg(weightValue, weightUnit) }))) onSaved()
  }

  return (
    <SetupLayout>
      <Stack component="form" spacing={3} onSubmit={handleSubmit} noValidate>
        <Stack spacing={1}>
          <Typography variant="h5" component="h1">
            Welcome to Give It Time
          </Typography>
          <Typography color="text.secondary">
            To get started, enter your current weight. It&apos;s used to track your progress and estimate calories
            burned.
          </Typography>
        </Stack>
        <ToggleButtonGroup
          exclusive
          fullWidth
          color="primary"
          aria-label="Weight unit"
          value={settings.unitSystem}
          // Saved as the app-wide units; they can be changed later in Settings.
          onChange={(_, system: UnitSystem | null) => system && updateSettings({ unitSystem: system })}
        >
          {(Object.keys(weightUnitLabels) as UnitSystem[]).map((system) => (
            <ToggleButton key={system} value={system} sx={{ textTransform: 'none' }}>
              {weightUnitLabels[system]}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
        <TextField
          label="Current weight"
          type="number"
          value={weight}
          onChange={(event) => setWeight(event.target.value)}
          required
          autoFocus
          slotProps={{
            htmlInput: { inputMode: 'decimal', min: 0, step: 0.1 },
            input: { endAdornment: <InputAdornment position="end">{weightUnit}</InputAdornment> },
          }}
        />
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
