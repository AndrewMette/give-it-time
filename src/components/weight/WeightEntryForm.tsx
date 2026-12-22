import Button from '@mui/material/Button'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { useState, type FormEvent } from 'react'
import type { IsoDate, WeightEntry } from '../../db/db'
import { todayIso } from '../../dates'
import { formatWeight, toKg, type WeightUnit } from '../../units'

interface WeightEntryFormProps {
  weightUnit: WeightUnit
  /** Already-recorded entries, used to warn that saving will replace the one for the chosen date. */
  existingEntries: WeightEntry[]
  onSave: (entry: { date: IsoDate; weightKg: number }) => Promise<void>
}

export default function WeightEntryForm({ weightUnit, existingEntries, onSave }: WeightEntryFormProps) {
  const [date, setDate] = useState<IsoDate>(todayIso)
  const [weight, setWeight] = useState('')
  const [saving, setSaving] = useState(false)

  const existing = existingEntries.find((entry) => entry.date === date)
  const weightValue = Number(weight)
  const isValid = date !== '' && weight.trim() !== '' && Number.isFinite(weightValue) && weightValue > 0

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isValid) return
    setSaving(true)
    try {
      await onSave({ date, weightKg: toKg(weightValue, weightUnit) })
      setWeight('')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Stack component="form" spacing={2} onSubmit={handleSubmit} noValidate>
      <TextField
        label="Date"
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        required
        helperText={existing && `Replaces ${formatWeight(existing.weightKg, weightUnit)} already recorded for this day`}
        slotProps={{ inputLabel: { shrink: true } }}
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
      <Button type="submit" variant="contained" size="large" disabled={!isValid || saving}>
        Save weight
      </Button>
    </Stack>
  )
}
