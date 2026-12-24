import Button from '@mui/material/Button'
import Autocomplete from '@mui/material/Autocomplete'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import MacroFields from '../components/foods/MacroFields'
import { initialMacroValues, macroValuesValid } from '../components/foods/macroValues'
import { formatIsoDate } from '../dates'
import type { Food, FoodLogEntry, Macro, Nutrients } from '../db/db'
import { saveFoodLogEntry } from '../db/foodLog'
import { caloriesPath, useLogDate } from '../foods/logDate'
import { trackedMacros } from '../foods/macros'
import {
  describeServing,
  formatCalories,
  formatMacros,
  indexFoods,
  ingredientNutrients,
  unitLabel,
} from '../foods/nutrition'
import { useFoods } from '../foods/useFoods'
import { useSettings } from '../settings/SettingsContext'

type Mode = 'saved' | 'other'

/** The amount to suggest when a food is picked: one serving. */
function defaultAmount(food: Food): string {
  return String(food.kind === 'basic' ? food.servingAmount : 1)
}

export default function LogFoodPage() {
  const { foods } = useFoods()
  if (!foods) return null
  return <LogFoodForm foods={foods} />
}

function LogFoodForm({ foods }: { foods: Food[] }) {
  const navigate = useNavigate()
  const { date, isToday } = useLogDate()
  const macros = trackedMacros(useSettings().settings)
  const foodsById = useMemo(() => indexFoods(foods), [foods])
  const [mode, setMode] = useState<Mode>(foods.length > 0 ? 'saved' : 'other')
  const [saving, setSaving] = useState(false)

  // "My foods"
  const [foodId, setFoodId] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  // "Other item"
  const [name, setName] = useState('')
  const [calories, setCalories] = useState('')
  const [macroValues, setMacroValues] = useState(() => initialMacroValues())

  const food = foodId ? foodsById.get(foodId) : undefined
  const amountValue = Number(amount)
  const amountValid = amount.trim() !== '' && amountValue > 0
  const savedNutrients = food && amountValid ? ingredientNutrients({ foodId: food.id, amount: amountValue }, foodsById) : undefined

  const isValid =
    mode === 'saved'
      ? savedNutrients !== undefined
      : name.trim() !== '' && calories.trim() !== '' && Number(calories) >= 0 && macroValuesValid(macroValues, macros)

  /** Tracked macros come from the form (blank = 0). Untracked ones aren't asked for, so they're 0. */
  function otherNutrients(): Nutrients {
    const grams = (key: Macro) => (macros.some((macro) => macro.key === key) ? Number(macroValues[key]) || 0 : 0)
    return {
      calories: Number(calories),
      proteinG: grams('proteinG'),
      carbsG: grams('carbsG'),
      fatG: grams('fatG'),
      fiberG: grams('fiberG'),
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isValid) return
    const base = { id: crypto.randomUUID(), date, loggedAt: Date.now() }
    const entry: FoodLogEntry =
      mode === 'saved' && food && savedNutrients
        ? { ...base, ...savedNutrients, name: food.name, foodId: food.id, amount: amountValue, unit: unitLabel(food) }
        : { ...base, ...otherNutrients(), name: name.trim() }
    setSaving(true)
    try {
      await saveFoodLogEntry(entry)
      navigate(caloriesPath(date))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Stack component="form" spacing={3} onSubmit={handleSubmit} noValidate>
      <Stack spacing={0.5}>
        <Typography variant="h5" component="h1">
          Log food
        </Typography>
        <Typography color="text.secondary">{isToday ? `Today, ${formatIsoDate(date)}` : formatIsoDate(date)}</Typography>
      </Stack>
      <ToggleButtonGroup
        aria-label="What to log"
        exclusive
        fullWidth
        value={mode}
        onChange={(_, value: Mode | null) => value && setMode(value)}
      >
        <ToggleButton value="saved" sx={{ textTransform: 'none' }}>
          My foods
        </ToggleButton>
        <ToggleButton value="other" sx={{ textTransform: 'none' }}>
          Other item
        </ToggleButton>
      </ToggleButtonGroup>

      {mode === 'saved' ? (
        foods.length === 0 ? (
          <Typography color="text.secondary">
            You haven&rsquo;t added any foods yet. Add them on the <Link to="/foods">Foods</Link> page to pick them
            here, or choose Other item.
          </Typography>
        ) : (
          <Stack spacing={2}>
            <Autocomplete
              options={foods}
              value={food ?? null}
              onChange={(_, selected) => {
                setFoodId(selected?.id ?? null)
                setAmount(selected ? defaultAmount(selected) : '')
              }}
              getOptionLabel={(option) => option.name}
              getOptionKey={(option) => option.id}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => (
                <TextField {...params} label="Food" helperText={food && `1 serving = ${describeServing(food)}`} />
              )}
            />
            <TextField
              label="Amount"
              type="number"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              disabled={!food}
              slotProps={{
                htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
                input: food && { endAdornment: <InputAdornment position="end">{unitLabel(food)}</InputAdornment> },
              }}
            />
            {savedNutrients && (
              <Typography sx={{ fontWeight: 500 }}>
                {[formatCalories(savedNutrients.calories), formatMacros(savedNutrients, macros)].filter(Boolean).join(' · ')}
              </Typography>
            )}
          </Stack>
        )
      ) : (
        <Stack spacing={2}>
          <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} required />
          <TextField
            label="Calories"
            type="number"
            value={calories}
            onChange={(event) => setCalories(event.target.value)}
            required
            slotProps={{ htmlInput: { inputMode: 'decimal', min: 0, step: 'any' } }}
          />
          <MacroFields
            macros={macros}
            values={macroValues}
            onChange={(key, value) => setMacroValues((current) => ({ ...current, [key]: value }))}
          />
        </Stack>
      )}

      <Stack direction="row" spacing={2}>
        <Button component={Link} to={caloriesPath(date)} variant="outlined" size="large" sx={{ flex: 1 }}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" size="large" disabled={!isValid || saving} sx={{ flex: 1 }}>
          Log
        </Button>
      </Stack>
    </Stack>
  )
}
