import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Autocomplete from '@mui/material/Autocomplete'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import MacroFields from '../components/foods/MacroFields'
import { initialMacroValues, macroValuesValid } from '../components/foods/macroValues'
import { formatIsoDate } from '../dates'
import type { Food, FoodLogEntry, Macro, Nutrients } from '../db/db'
import { saveFoodLogEntry } from '../db/foodLog'
import { datedPath, useLogDate } from '../logDate'
import { useSave } from '../components/useSave'
import LoadProblem from '../components/LoadProblem'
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

/** The amount to suggest when a food is picked: one serving. */
function defaultAmount(food: Food): string {
  return String(food.kind === 'basic' ? food.servingAmount : 1)
}

export default function LogFoodPage() {
  const { foods, error, failed, retry } = useFoods()
  if (failed) return <LoadProblem what="your foods" error={error} onRetry={retry} />
  if (!foods) return null
  return <LogFoodForm foods={foods} />
}

function LogFoodForm({ foods }: { foods: Food[] }) {
  const navigate = useNavigate()
  const { date, isToday } = useLogDate()
  const macros = trackedMacros(useSettings().settings)
  const foodsById = useMemo(() => indexFoods(foods), [foods])
  const { saving, error: saveError, save } = useSave()

  // What's typed in the Food box: a saved food's name once one is picked, otherwise the name of a new item.
  const [name, setName] = useState('')
  // A saved food
  const [foodId, setFoodId] = useState<string | null>(null)
  const [amount, setAmount] = useState('')
  // A new item, filled in by hand
  const [calories, setCalories] = useState('')
  const [macroValues, setMacroValues] = useState(() => initialMacroValues())

  const food = foodId ? foodsById.get(foodId) : undefined
  const isNewItem = !food && name.trim() !== ''
  const amountValue = Number(amount)
  const amountValid = amount.trim() !== '' && amountValue > 0
  const savedNutrients = food && amountValid ? ingredientNutrients({ foodId: food.id, amount: amountValue }, foodsById) : undefined

  const isValid = food
    ? savedNutrients !== undefined
    : isNewItem && calories.trim() !== '' && Number(calories) >= 0 && macroValuesValid(macroValues, macros)

  function selectFood(selected: Food | null) {
    if (selected?.id === foodId) return
    setFoodId(selected?.id ?? null)
    setAmount(selected ? defaultAmount(selected) : '')
  }

  /** Typing a saved food's exact name (any case) picks it, so it isn't logged by accident as a new item. */
  function handleNameTyped(typed: string) {
    setName(typed)
    const key = typed.trim().toLowerCase()
    selectFood((food && food.name.toLowerCase() === key ? food : foods.find((f) => f.name.toLowerCase() === key)) ?? null)
  }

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
      food && savedNutrients
        ? { ...base, ...savedNutrients, name: food.name, foodId: food.id, amount: amountValue, unit: unitLabel(food) }
        : { ...base, ...otherNutrients(), name: name.trim() }
    if (await save(() => saveFoodLogEntry(entry))) navigate(datedPath('/', date))
  }

  return (
    <Stack component="form" spacing={3} onSubmit={handleSubmit} noValidate>
      <Stack spacing={0.5}>
        <Typography variant="h5" component="h1">
          Log food
        </Typography>
        <Typography color="text.secondary">{isToday ? `Today, ${formatIsoDate(date)}` : formatIsoDate(date)}</Typography>
      </Stack>
      <Autocomplete
        freeSolo
        options={foods}
        value={food ?? null}
        inputValue={name}
        onChange={(_, selected) => {
          // A string means Enter on typed text, which is already in `name`.
          if (typeof selected === 'string') return
          selectFood(selected)
          setName(selected?.name ?? '')
        }}
        onInputChange={(_, value, reason) => {
          // The box is controlled; picking an option is handled in onChange, so only follow typing and clearing.
          if (reason === 'input' || reason === 'clear') handleNameTyped(value)
        }}
        getOptionLabel={(option) => (typeof option === 'string' ? option : option.name)}
        getOptionKey={(option) => (typeof option === 'string' ? option : option.id)}
        isOptionEqualToValue={(option, value) => typeof value !== 'string' && option.id === value.id}
        renderInput={(params) => (
          <TextField
            {...params}
            label="Food"
            helperText={
              food
                ? `1 serving = ${describeServing(food)}`
                : isNewItem
                  ? 'Not one of your foods. Enter its calories below.'
                  : foods.length > 0
                    ? 'Pick one of your foods, or type the name of something else.'
                    : 'Type the name of what you ate.'
            }
          />
        )}
      />

      {food ? (
        <Stack spacing={2}>
          <TextField
            label="Amount"
            type="number"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            slotProps={{
              htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
              input: { endAdornment: <InputAdornment position="end">{unitLabel(food)}</InputAdornment> },
            }}
          />
          {savedNutrients && (
            <Typography sx={{ fontWeight: 500 }}>
              {[formatCalories(savedNutrients.calories), formatMacros(savedNutrients, macros)].filter(Boolean).join(' · ')}
            </Typography>
          )}
        </Stack>
      ) : (
        isNewItem && (
          <Stack spacing={2}>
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
        )
      )}

      {saveError && <Alert severity="error">{saveError}</Alert>}
      <Stack direction="row" spacing={2}>
        <Button component={Link} to={datedPath('/', date)} variant="outlined" size="large" sx={{ flex: 1 }}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" size="large" disabled={!isValid || saving} sx={{ flex: 1 }}>
          Log
        </Button>
      </Stack>
    </Stack>
  )
}
