import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Autocomplete from '@mui/material/Autocomplete'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useCallback, useMemo, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import MacroFields from '../components/foods/MacroFields'
import { initialMacroValues, macroValuesValid } from '../components/foods/macroValues'
import { formatIsoDate, todayIso } from '../dates'
import type { Food, FoodLogEntry, Macro, Nutrients } from '../db/db'
import { getFoodLogEntry, saveFoodLogEntry } from '../db/foodLog'
import { datedPath, useLogDate } from '../logDate'
import { useSave } from '../components/useSave'
import LoadProblem from '../components/LoadProblem'
import { useLoad } from '../components/useLoad'
import { trackedMacros } from '../foods/macros'
import {
  describeServing,
  formatCalories,
  formatAmount,
  formatMacros,
  indexFoods,
  ingredientNutrients,
  ingredientUnit,
  scaleNutrients,
  unitLabel,
} from '../foods/nutrition'
import { useFoods } from '../foods/useFoods'
import { useSettings } from '../settings/SettingsContext'

/** The amount to suggest when a food is picked: one serving. */
function defaultAmount(food: Food): string {
  return String(food.kind === 'basic' ? food.servingAmount : 1)
}

/** An entry logged from a saved food, which has an amount to change. */
type AmountEntry = FoodLogEntry & { amount: number; unit: string }

const hasAmount = (entry: FoodLogEntry | undefined): entry is AmountEntry => entry?.amount !== undefined && entry.unit !== undefined

const noEntry = () => Promise.resolve(undefined)

/** Logs food, or with `?entry=<id>` edits that entry. */
export default function LogFoodPage() {
  const entryId = useSearchParams()[0].get('entry')
  const { foods, error, failed, retry } = useFoods()
  const entry = useLoad(useCallback(() => (entryId ? getFoodLogEntry(entryId) : noEntry()), [entryId]))
  if (failed) return <LoadProblem what="your foods" error={error} onRetry={retry} />
  if (entry.failed) return <LoadProblem what="that entry" error={entry.error} onRetry={entry.retry} />
  if (!foods || !entry.loaded) return null
  if (entryId && !entry.data) return <EntryGone />
  return <LogFoodForm key={entryId} foods={foods} entry={entry.data} />
}

/** Shown when the entry being edited no longer exists (e.g. it was deleted in another tab). */
function EntryGone() {
  const { date } = useLogDate()
  return (
    <Stack spacing={2}>
      <Typography variant="h5" component="h1">
        Edit food
      </Typography>
      <Typography color="text.secondary">This entry was deleted.</Typography>
      <Button component={Link} to={datedPath('/', date)} variant="outlined" sx={{ alignSelf: 'flex-start' }}>
        Back to Journal
      </Button>
    </Stack>
  )
}

function LogFoodForm({ foods, entry }: { foods: Food[]; entry?: FoodLogEntry }) {
  const navigate = useNavigate()
  const logDate = useLogDate()
  // An entry stays on the day it was logged for.
  const date = entry?.date ?? logDate.date
  const isToday = date === todayIso()
  const macros = trackedMacros(useSettings().settings)
  const foodsById = useMemo(() => indexFoods(foods), [foods])
  const { saving, error: saveError, save } = useSave()
  const oneOffEntry = entry && !hasAmount(entry) ? entry : undefined

  // What's typed in the Food box: a saved food's name once one is picked, otherwise the name of a new item.
  const [name, setName] = useState(entry?.name ?? '')
  // A saved food
  const [foodId, setFoodId] = useState<string | null>(() => (entry?.foodId && foodsById.has(entry.foodId) ? entry.foodId : null))
  const [amount, setAmount] = useState(hasAmount(entry) ? String(entry.amount) : '')
  // A new item, filled in by hand
  const [calories, setCalories] = useState(oneOffEntry ? String(oneOffEntry.calories) : '')
  const [macroValues, setMacroValues] = useState(() => initialMacroValues(oneOffEntry))
  // Editing a saved food's entry: until the Food box changes, a new amount scales what was logged rather than
  // using the food's current nutrition, so editing the food since then doesn't change this entry.
  const [keepLogged, setKeepLogged] = useState(hasAmount(entry))

  const logged = keepLogged && hasAmount(entry) ? entry : undefined
  const food = foodId ? foodsById.get(foodId) : undefined
  const amountUnit = logged ? logged.unit : food && unitLabel(food)
  const isNewItem = amountUnit === undefined && name.trim() !== ''
  const amountValue = Number(amount)
  const amountValid = amount.trim() !== '' && amountValue > 0
  const amountNutrients = !amountValid
    ? undefined
    : logged
      ? scaleNutrients(logged, amountValue / logged.amount)
      : food && ingredientNutrients({ foodId: food.id, amount: amountValue, unit: ingredientUnit(food) }, foodsById)

  const isValid =
    amountUnit !== undefined
      ? amountNutrients !== undefined
      : isNewItem && calories.trim() !== '' && Number(calories) >= 0 && macroValuesValid(macroValues, macros)

  function selectFood(selected: Food | null) {
    setKeepLogged(false)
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

  /** Tracked macros come from the form (blank = 0). Untracked ones aren't asked for: 0, or what an edited item had. */
  function otherNutrients(): Nutrients {
    const grams = (key: Macro) =>
      macros.some((macro) => macro.key === key) ? Number(macroValues[key]) || 0 : (oneOffEntry?.[key] ?? 0)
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
    // An edited entry keeps its id and its place in the day's list.
    const base = { id: entry?.id ?? crypto.randomUUID(), date, loggedAt: entry?.loggedAt ?? Date.now() }
    let saved: FoodLogEntry
    if (logged && amountNutrients) {
      saved = { ...base, ...amountNutrients, name: logged.name, ...(logged.foodId && { foodId: logged.foodId }), amount: amountValue, unit: logged.unit }
    } else if (food && amountNutrients) {
      saved = { ...base, ...amountNutrients, name: food.name, foodId: food.id, amount: amountValue, unit: unitLabel(food) }
    } else {
      saved = { ...base, ...otherNutrients(), name: name.trim() }
    }
    if (await save(() => saveFoodLogEntry(saved))) navigate(datedPath('/', date))
  }

  return (
    <Stack component="form" spacing={3} onSubmit={handleSubmit} noValidate>
      <Stack spacing={0.5}>
        <Typography variant="h5" component="h1">
          {entry ? 'Edit food' : 'Log food'}
        </Typography>
        <Typography color="text.secondary">{isToday ? `Today, ${formatIsoDate(date)}` : formatIsoDate(date)}</Typography>
      </Stack>
      <Autocomplete
        freeSolo
        // Tapping a food closes the phone's keyboard; with a mouse or keyboard the box keeps focus.
        blurOnSelect="touch"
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
              logged
                ? `Logged as ${formatAmount(logged.amount, logged.unit)}`
                : food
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

      {amountUnit !== undefined ? (
        <Stack spacing={2}>
          <TextField
            label="Amount"
            type="number"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            slotProps={{
              htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
              input: { endAdornment: <InputAdornment position="end">{amountUnit}</InputAdornment> },
            }}
          />
          {amountNutrients && (
            <Typography sx={{ fontWeight: 500 }}>
              {[formatCalories(amountNutrients.calories), formatMacros(amountNutrients, macros)].filter(Boolean).join(' · ')}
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
          {entry ? 'Save' : 'Log'}
        </Button>
      </Stack>
    </Stack>
  )
}
