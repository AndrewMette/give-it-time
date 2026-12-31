import { useState } from 'react'
import type { Food, RecipeFood } from '../../db/db'
import { ingredientUnit } from '../../foods/nutrition'
import { adjustRecipes, ingredientsToAdjust, type IngredientToAdjust } from '../../foods/recipeChanges'

export interface RecipeAdjustments {
  /** Lines in other recipes that need a new amount before `changed` can be saved; empty when none do. */
  lines: IngredientToAdjust[]
  /** What's entered for each line, in the same order. */
  values: string[]
  setValue: (position: number, value: string) => void
  /** Whether every line has a new amount. */
  valid: boolean
  /** The recipes with the amounts entered, to save along with the food. */
  adjustedRecipes: () => RecipeFood[]
}

/**
 * Tracks the new amounts the user enters for recipes that a change to a food leaves without a clear amount
 * (see `ingredientsToAdjust`). Pass the food as it would be saved, or undefined while the form isn't valid.
 */
export function useRecipeAdjustments(changed: Food | undefined, foods: Food[]): RecipeAdjustments {
  const [amounts, setAmounts] = useState<Record<string, string>>({})
  const lines = changed ? ingredientsToAdjust(changed, foods) : []
  // Kept per unit (or number of servings), so amounts entered for one aren't taken as being in another.
  const target = changed && (changed.kind === 'basic' ? ingredientUnit(changed).trim().toLowerCase() : String(changed.servings))
  const keyOf = (line: IngredientToAdjust) => `${line.recipe.id}/${line.index}/${target}`
  const values = lines.map((line) => amounts[keyOf(line)] ?? '')
  return {
    lines,
    values,
    setValue: (position, value) => setAmounts((current) => ({ ...current, [keyOf(lines[position])]: value })),
    valid: values.every((value) => value.trim() !== '' && Number(value) > 0),
    adjustedRecipes: () => (changed ? adjustRecipes(changed, lines, values.map(Number)) : []),
  }
}
