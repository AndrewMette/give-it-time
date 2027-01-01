import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { BasicFood, Food, Macro, RecipeFood } from '../../db/db'
import { trackedMacros } from '../../foods/macros'
import { useSettings } from '../../settings/SettingsContext'
import MacroFields from './MacroFields'
import RecipeAdjustmentFields from './RecipeAdjustmentFields'
import { useRecipeAdjustments } from './useRecipeAdjustments'
import { useSave } from '../useSave'
import { initialMacroValues, macroValuesValid } from './macroValues'

const UNIT_SUGGESTIONS = ['g', 'oz', 'cup', 'tbsp', 'tsp', 'ml', 'fl oz', 'slice', 'piece', 'scoop']

interface BasicFoodFormProps {
  /** The food to edit; omit to create a new one. */
  food?: BasicFood
  /** Every saved food, to find recipes that use this one. */
  foods: Food[]
  /** Saves the food, and any recipes whose amounts of it were adjusted for a change of unit. */
  onSave: (food: BasicFood, adjustedRecipes: RecipeFood[]) => Promise<void>
}

export default function BasicFoodForm({ food, foods, onSave }: BasicFoodFormProps) {
  const [name, setName] = useState(food?.name ?? '')
  const [servingAmount, setServingAmount] = useState(String(food?.servingAmount ?? 1))
  const [servingUnit, setServingUnit] = useState(food?.servingUnit ?? '')
  const [calories, setCalories] = useState(food ? String(food.calories) : '')
  const [macroValues, setMacroValues] = useState(() => initialMacroValues(food))
  const { saving, error: saveError, save } = useSave()
  const macros = trackedMacros(useSettings().settings)
  // A new unit that recipes' amounts can't be converted to needs those amounts first.
  const adjustments = useRecipeAdjustments(food && { ...food, servingUnit: servingUnit.trim() }, foods)

  const amountValue = Number(servingAmount)
  const isValid =
    name.trim() !== '' &&
    servingAmount.trim() !== '' &&
    amountValue > 0 &&
    calories.trim() !== '' &&
    Number(calories) >= 0 &&
    macroValuesValid(macroValues, macros) &&
    adjustments.valid

  /** Tracked macros come from the form (blank = 0); untracked ones keep whatever the food already had. */
  function macroValueToSave(key: Macro): number {
    if (macros.some((macro) => macro.key === key)) return Number(macroValues[key]) || 0
    return food?.[key] ?? 0
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isValid) return
    await save(() =>
      onSave({
        id: food?.id ?? crypto.randomUUID(),
        kind: 'basic',
        name: name.trim(),
        servingAmount: amountValue,
        servingUnit: servingUnit.trim(),
        calories: Number(calories),
        proteinG: macroValueToSave('proteinG'),
        carbsG: macroValueToSave('carbsG'),
        fatG: macroValueToSave('fatG'),
        fiberG: macroValueToSave('fiberG'),
      }, adjustments.adjustedRecipes()),
    )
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
            // Tapping a unit closes the phone's keyboard.
            blurOnSelect="touch"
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
      <MacroFields
        macros={macros}
        values={macroValues}
        onChange={(key, value) => setMacroValues((current) => ({ ...current, [key]: value }))}
      />
      {food && <RecipeAdjustmentFields changed={{ ...food, servingUnit: servingUnit.trim() }} previous={food} adjustments={adjustments} />}
      {saveError && <Alert severity="error">{saveError}</Alert>}
      <Stack direction="row" spacing={2}>
        <Button component={Link} to="/pantry" variant="outlined" size="large" sx={{ flex: 1 }}>
          Cancel
        </Button>
        <Button type="submit" variant="contained" size="large" disabled={!isValid || saving} sx={{ flex: 1 }}>
          Save
        </Button>
      </Stack>
    </Stack>
  )
}
