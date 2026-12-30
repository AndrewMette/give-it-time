import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { useState, type FormEvent } from 'react'
import type { IsoDate, WeightEntry } from '../../db/db'
import { useLogDate } from '../../logDate'
import DayPicker from '../DayPicker'
import { useSave } from '../useSave'
import { formatWeight, toKg, type WeightUnit } from '../../units'

interface WeightEntryFormProps {
  weightUnit: WeightUnit
  /** Already-recorded entries, used to warn that saving will replace the one for the chosen date. */
  existingEntries: WeightEntry[]
  onSave: (entry: { date: IsoDate; weightKg: number }) => Promise<void>
}

export default function WeightEntryForm({ weightUnit, existingEntries, onSave }: WeightEntryFormProps) {
  // The day comes from `?date`, like Calories and Exercises, so switching between those tabs keeps it.
  const { date } = useLogDate()
  const [weight, setWeight] = useState('')
  const { saving, error: saveError, save } = useSave()

  const existing = existingEntries.find((entry) => entry.date === date)
  const weightValue = Number(weight)
  const isValid = weight.trim() !== '' && Number.isFinite(weightValue) && weightValue > 0

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isValid) return
    if (await save(() => onSave({ date, weightKg: toKg(weightValue, weightUnit) }))) setWeight('')
  }

  return (
    <Stack component="form" spacing={2} onSubmit={handleSubmit} noValidate>
      <DayPicker
        path="/weight"
        note={existing && `Replaces ${formatWeight(existing.weightKg, weightUnit)} already recorded for this day`}
      />
      <TextField
        label="Weight"
        type="number"
        value={weight}
        onChange={(event) => setWeight(event.target.value)}
        required
        slotProps={{
          htmlInput: { inputMode: 'decimal', min: 0, step: 0.1 },
          input: { endAdornment: <InputAdornment position="end">{weightUnit}</InputAdornment> },
        }}
      />
      {saveError && <Alert severity="error">{saveError}</Alert>}
      <Button type="submit" variant="contained" size="large" disabled={!isValid || saving}>
        Save weight
      </Button>
    </Stack>
  )
}
