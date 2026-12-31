import type { Food, Ingredient, RecipeFood } from '../db/db'
import { amountInFoodUnits, ingredientUnit, recipesUsing } from './nutrition'

/** One ingredient line of a recipe that a change to its food would leave without a clear amount. */
export interface IngredientToAdjust {
  recipe: RecipeFood
  /** The line's place in `recipe.ingredients`. */
  index: number
  ingredient: Ingredient
}

/**
 * The ingredient lines that saving `changed` would leave without a clear amount, which the user must adjust first:
 * for a basic food, lines whose unit doesn't convert to its new unit (tbsp → g); for a recipe whose number of
 * servings changed, every line using it, since a serving is then a different amount. A unit that converts
 * (tbsp → tsp) needs nothing, as nutrition converts the line's own unit.
 */
export function ingredientsToAdjust(changed: Food, foods: Food[]): IngredientToAdjust[] {
  const previous = foods.find((food) => food.id === changed.id)
  if (!previous) return []
  const needsAdjusting = (ingredient: Ingredient) =>
    changed.kind === 'basic'
      ? amountInFoodUnits(ingredient, changed) === undefined
      : previous.kind === 'recipe' && previous.servings !== changed.servings
  return recipesUsing(changed.id, foods).flatMap((recipe) =>
    recipe.ingredients.flatMap((ingredient, index) =>
      ingredient.foodId === changed.id && needsAdjusting(ingredient) ? [{ recipe, index, ingredient }] : [],
    ),
  )
}

/** The recipes with each line given its new amount (`amounts`, in the same order as `lines`), in `changed`'s unit. */
export function adjustRecipes(changed: Food, lines: IngredientToAdjust[], amounts: number[]): RecipeFood[] {
  const adjusted = new Map<string, RecipeFood>()
  lines.forEach((line, position) => {
    const recipe = adjusted.get(line.recipe.id) ?? { ...line.recipe, ingredients: [...line.recipe.ingredients] }
    recipe.ingredients[line.index] = { foodId: changed.id, amount: amounts[position], unit: ingredientUnit(changed) }
    adjusted.set(recipe.id, recipe)
  })
  return [...adjusted.values()]
}
