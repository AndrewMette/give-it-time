import Alert from '@mui/material/Alert'
import InputAdornment from '@mui/material/InputAdornment'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import type { Food } from '../../db/db'
import { formatAmount, unitLabel } from '../../foods/nutrition'
import type { RecipeAdjustments } from './useRecipeAdjustments'

interface RecipeAdjustmentFieldsProps {
  /** The food as it would be saved. */
  changed: Food
  /** The food as it's saved now. */
  previous: Food
  adjustments: RecipeAdjustments
}

/** Asks for a new amount for each recipe line that a change to a food leaves without a clear one. Shows nothing when there are none. */
export default function RecipeAdjustmentFields({ changed, previous, adjustments }: RecipeAdjustmentFieldsProps) {
  const { lines, values, setValue } = adjustments
  if (lines.length === 0) return null
  const servingsChanged = changed.kind === 'recipe' && previous.kind === 'recipe'
  return (
    <Stack component="section" aria-labelledby="recipes-to-adjust" spacing={2}>
      <Typography variant="h6" component="h2" id="recipes-to-adjust">
        Recipes to adjust
      </Typography>
      <Alert severity="info">
        {servingsChanged
          ? `This recipe will make ${changed.servings} servings instead of ${previous.servings}, so a serving will be a different amount. Enter how many servings each of these recipes uses now.`
          : 'These recipes measure this food in a unit that can’t be converted to the new one. Enter how much each uses now.'}
      </Alert>
      {lines.map((line, position) => (
        <TextField
          key={`${line.recipe.id}/${line.index}`}
          label={line.recipe.name}
          type="number"
          value={values[position]}
          onChange={(event) => setValue(position, event.target.value)}
          helperText={
            servingsChanged
              ? `Was ${Math.round(line.ingredient.amount * 100) / 100} of ${previous.servings} servings`
              : `Was ${formatAmount(line.ingredient.amount, line.ingredient.unit)}`
          }
          slotProps={{
            htmlInput: { inputMode: 'decimal', min: 0, step: 'any' },
            input: { endAdornment: <InputAdornment position="end">{unitLabel(changed)}</InputAdornment> },
          }}
        />
      ))}
    </Stack>
  )
}
