import AddIcon from '@mui/icons-material/Add'
import CloseIcon from '@mui/icons-material/Close'
import Alert from '@mui/material/Alert'
import Autocomplete from '@mui/material/Autocomplete'
import Button from '@mui/material/Button'
import Divider from '@mui/material/Divider'
import IconButton from '@mui/material/IconButton'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import type { Food, Ingredient, RecipeFood } from '../../db/db'
import {
  addNutrients,
  canBeIngredientOf,
  describeServing,
  formatCalories,
  formatMacros,
  indexFoods,
  ingredientNutrients,
  ingredientUnit,
  noNutrients,
  scaleNutrients,
} from '../../foods/nutrition'
import { trackedMacros } from '../../foods/macros'
import { useSettings } from '../../settings/SettingsContext'
import { useSave } from '../useSave'
import RecipeAdjustmentFields from './RecipeAdjustmentFields'
import { useRecipeAdjustments } from './useRecipeAdjustments'
import type { Nutrients } from '../../db/db'

interface IngredientRow {
  key: string
  foodId: string | null
  amount: string
  /** The ingredient's unit: what it was saved with, or the picked food's own unit. */
  unit: string
}

interface RecipeFormProps {
  /** The recipe to edit; omit to create a new one. */
  recipe?: RecipeFood
  /** Every saved food, used to pick ingredients and calculate calories. */
  foods: Food[]
  /** Saves the recipe, and any recipes whose servings of it were adjusted for a change in its number of servings. */
  onSave: (recipe: RecipeFood, adjustedRecipes: RecipeFood[]) => Promise<void>
}

function toRow(ingredient?: Ingredient): IngredientRow {
  return { key: crypto.randomUUID(), foodId: ingredient?.foodId ?? null, amount: ingredient ? String(ingredient.amount) : '', unit: ingredient?.unit ?? '' }
}

/** Returns the row as an ingredient, or undefined if it isn't complete and valid yet. */
function toIngredient(row: IngredientRow): Ingredient | undefined {
  const amount = Number(row.amount)
  if (!row.foodId || row.amount.trim() === '' || !(amount > 0)) return undefined
  return { foodId: row.foodId, amount, unit: row.unit }
}

export default function RecipeForm({ recipe, foods, onSave }: RecipeFormProps) {
  const [id] = useState(() => recipe?.id ?? crypto.randomUUID())
  const [name, setName] = useState(recipe?.name ?? '')
  const [servings, setServings] = useState(String(recipe?.servings ?? 1))
  const [rows, setRows] = useState<IngredientRow[]>(() =>
    recipe && recipe.ingredients.length > 0 ? recipe.ingredients.map(toRow) : [toRow()],
  )
  const { saving, error: saveError, save } = useSave()

  const macros = trackedMacros(useSettings().settings)
  const foodsById = useMemo(() => indexFoods(foods), [foods])
  const candidates = useMemo(
    () => foods.filter((food) => canBeIngredientOf(food, id, foodsById)),
    [foods, id, foodsById],
  )

  const ingredients = rows.map(toIngredient)
  const servingsValue = Number(servings)
  const servingsValid = servings.trim() !== '' && servingsValue > 0
  // A new number of servings changes what a serving is, so recipes using this one need their amounts first.
  const changed = recipe && servingsValid ? { ...recipe, servings: servingsValue } : undefined
  const adjustments = useRecipeAdjustments(changed, foods)
  const isValid = name.trim() !== '' && servingsValid && ingredients.every((ingredient) => ingredient !== undefined) && adjustments.valid
  const total = ingredients.reduce(
    (sum, ingredient) => (ingredient ? addNutrients(sum, ingredientNutrients(ingredient, foodsById)) : sum),
    noNutrients,
  )
  const perServing = scaleNutrients(total, 1 / servingsValue)
  const describe = (nutrients: Nutrients) =>
    [formatCalories(nutrients.calories), formatMacros(nutrients, macros)].filter(Boolean).join(' · ')

  function updateRow(key: string, changes: Partial<IngredientRow>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...changes } : row)))
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!isValid) return
    await save(() =>
      onSave({
        id,
        kind: 'recipe',
        name: name.trim(),
        servings: servingsValue,
        ingredients: ingredients as Ingredient[],
      }, adjustments.adjustedRecipes()),
    )
  }

  if (candidates.length === 0) {
    return <Alert severity="info">Add some foods first, then combine them into a recipe.</Alert>
  }

  return (
    <Stack component="form" spacing={2} onSubmit={handleSubmit} noValidate>
      <TextField label="Name" value={name} onChange={(event) => setName(event.target.value)} required autoFocus={!recipe} />
      <TextField
        label="Servings"
        type="number"
        value={servings}
        onChange={(event) => setServings(event.target.value)}
        required
        helperText="How many servings the whole recipe makes."
        slotProps={{ htmlInput: { inputMode: 'decimal', min: 0, step: 'any' } }}
      />

      <Typography variant="h6" component="h2">
        Ingredients
      </Typography>
      <Stack spacing={2} divider={<Divider flexItem />}>
        {rows.map((row, index) => {
          const food = row.foodId ? foodsById.get(row.foodId) : undefined
          const ingredient = toIngredient(row)
          return (
            <Stack key={row.key} spacing={1}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Autocomplete
                  options={candidates}
                  // Tapping a food closes the phone's keyboard.
                  blurOnSelect="touch"
                  value={food ?? null}
                  onChange={(_, selected) => updateRow(row.key, { foodId: selected?.id ?? null, unit: selected ? ingredientUnit(selected) : '' })}
                  getOptionLabel={(option) => option.name}
                  getOptionKey={(option) => option.id}
                  isOptionEqualToValue={(option, value) => option.id === value.id}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      label={`Ingredient ${index + 1}`}
                      helperText={food && `1 serving = ${describeServing(food)}`}
                    />
                  )}
                  sx={{ flex: 1 }}
                />
                <IconButton
                  aria-label={`Remove ingredient ${index + 1}`}
                  onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                  disabled={rows.length === 1}
                >
                  <CloseIcon />
                </IconButton>
              </Stack>
              <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
                <TextField
                  label={`Amount ${index + 1}`}
                  type="number"
                  value={row.amount}
                  onChange={(event) => updateRow(row.key, { amount: event.target.value })}
                  slotProps={{
                    htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
                    input: food && { endAdornment: <InputAdornment position="end">{row.unit || 'each'}</InputAdornment> },
                  }}
                  sx={{ flex: 1 }}
                />
                <Typography sx={{ minWidth: 72, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
                  {ingredient ? formatCalories(ingredientNutrients(ingredient, foodsById).calories) : '—'}
                </Typography>
              </Stack>
            </Stack>
          )
        })}
      </Stack>
      <Button startIcon={<AddIcon />} onClick={() => setRows((current) => [...current, toRow()])} sx={{ alignSelf: 'flex-start' }}>
        Add ingredient
      </Button>

      <Divider />
      <Stack spacing={0.5}>
        <Typography sx={{ fontWeight: 500 }}>
          Total: {describe(total)}
        </Typography>
        {servingsValid && servingsValue !== 1 && (
          <Typography color="text.secondary">
            Per serving: {describe(perServing)}
          </Typography>
        )}
      </Stack>

      {recipe && changed && <RecipeAdjustmentFields changed={changed} previous={recipe} adjustments={adjustments} />}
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
