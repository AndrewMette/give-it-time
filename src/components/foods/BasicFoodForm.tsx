import Autocomplete from '@mui/material/Autocomplete'
import Button from '@mui/material/Button'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { BasicFood } from '../../db/db'

const UNIT_SUGGESTIONS = ['g', 'oz', 'cup', 'tbsp', 'tsp', 'ml', 'fl oz', 'slice', 'piece', 'scoop']

function isNonNegativeNumber(value: string): boolean {
  return value.trim() !== '' && Number(value) >= 0
}

interface BasicFoodFormProps {
  /** The food to edit; omit to create a new one. */
  food?: BasicFood
  onSave: (food: BasicFood) => Promise<void>
}

export default function BasicFoodForm({ food, onSave }: BasicFoodFormProps) {
  const [name, setName] = useState(food?.name ?? '')
  const [servingAmount, setServingAmount] = useState(String(food?.servingAmount ?? 1))
  const [servingUnit, setServingUnit] = useState(food?.servingUnit ?? '')
  const [calories, setCalories] = useState(food ? String(food.calories) : '')
  const [protein, setProtein] = useState(food ? String(food.proteinG) : '')
  const [fiber, setFiber] = useState(food ? String(food.fiberG) : '')
  const [saving, setSaving] = useState(false)

  const amountValue = Number(servingAmount)
  const isValid =
    name.trim() !== '' &&
    servingAmount.trim() !== '' &&
    amountValue > 0 &&
    [calories, protein, fiber].every(isNonNegativeNumber)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isValid) return
    setSaving(true)
    try {
      await onSave({
        id: food?.id ?? crypto.randomUUID(),
        kind: 'basic',
        name: name.trim(),
        servingAmount: amountValue,
        servingUnit: servingUnit.trim(),
        calories: Number(calories),
        proteinG: Number(protein),
        fiberG: Number(fiber),
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Stack component="form" spacing={2} onSubmit={handleSubmit} noValidate>
      <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} required autoFocus={!food} />
      <Stack spacing={0.5}>
        <Stack direction="row" spacing={2}>
          <TextField
            label="Serving size"
            type="number"
            value={servingAmount}
            onChange={(event) => setServingAmount(event.target.value)}
            required
            slotProps={{ htmlInput: { inputMode: 'decimal', min: 0, step: 'any' } }}
            sx={{ flex: 1 }}
          />
          <Autocomplete
            freeSolo
            options={UNIT_SUGGESTIONS}
            inputValue={servingUnit}
            onInputChange={(_, value) => setServingUnit(value)}
            renderInput={(params) => <TextField {...params} label="Unit" placeholder="each" />}
            sx={{ flex: 1 }}
          />
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ px: 1.75 }}>
          Leave the unit blank when the food itself is the unit, like 1 banana.
        </Typography>
      </Stack>
      <TextField
        label="Calories per serving"
        type="number"
        value={calories}
        onChange={(event) => setCalories(event.target.value)}
        required
        slotProps={{ htmlInput: { inputMode: 'decimal', min: 0, step: 'any' } }}
      />
      <Stack direction="row" spacing={2}>
        <TextField
          label="Protein"
          type="number"
          value={protein}
          onChange={(event) => setProtein(event.target.value)}
          required
          slotProps={{
            htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
            input: { endAdornment: <InputAdornment position="end">g</InputAdornment> },
          }}
          sx={{ flex: 1 }}
        />
        <TextField
          label="Fiber"
          type="number"
          value={fiber}
          onChange={(event) => setFiber(event.target.value)}
          required
          slotProps={{
            htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
            input: { endAdornment: <InputAdornment position="end">g</InputAdornment> },
          }}
          sx={{ flex: 1 }}
        />
      </Stack>
      <Stack direction="row" spacing={2}>
        <Button component={Link} to="/foods" variant="outlined" size="large" sx={{ flex: 1 }}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" size="large" disabled={!isValid || saving} sx={{ flex: 1 }}>
          Save
        </Button>
      </Stack>
    </Stack>
  )
}
