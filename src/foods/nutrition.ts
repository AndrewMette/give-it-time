import type { Food, Ingredient, Nutrients, RecipeFood } from '../db/db'
import type { MacroDefinition } from './macros'
import { unitConversion } from './servingUnits'

export type FoodsById = ReadonlyMap<string, Food>

export const nutrientKeys = ['calories', 'proteinG', 'carbsG', 'fatG', 'fiberG'] as const satisfies readonly (keyof Nutrients)[]

function mapNutrients(value: (key: keyof Nutrients) => number): Nutrients {
  return Object.fromEntries(nutrientKeys.map((key) => [key, value(key)])) as unknown as Nutrients
}

export const noNutrients: Nutrients = mapNutrients(() => 0)

export function indexFoods(foods: Food[]): Map<string, Food> {
  return new Map(foods.map((food) => [food.id, food]))
}

export function addNutrients(a: Nutrients, b: Nutrients): Nutrients {
  return mapNutrients((key) => a[key] + b[key])
}

export function scaleNutrients(nutrients: Nutrients, factor: number): Nutrients {
  return mapNutrients((key) => nutrients[key] * factor)
}

/** How many of the food's units make up one serving. A recipe's unit is the serving itself. */
function servingAmount(food: Food): number {
  return food.kind === 'basic' ? food.servingAmount : 1
}

/**
 * Nutrition in one serving of a food. A recipe's nutrition is the sum of its ingredients divided by its servings.
 * `visiting` guards against cycles (the editor prevents them, but stored data shouldn't be able to hang the app).
 */
export function nutrientsPerServing(food: Food, foodsById: FoodsById, visiting = new Set<string>()): Nutrients {
  if (food.kind === 'basic') return mapNutrients((key) => food[key])
  if (visiting.has(food.id)) return noNutrients
  visiting.add(food.id)
  const total = food.ingredients.reduce(
    (sum, ingredient) => addNutrients(sum, ingredientNutrients(ingredient, foodsById, visiting)),
    noNutrients,
  )
  visiting.delete(food.id)
  return scaleNutrients(total, 1 / food.servings)
}

/** Nutrition contributed by one ingredient line. Unknown foods, and units that don't convert to the food's, count as nothing. */
export function ingredientNutrients(ingredient: Ingredient, foodsById: FoodsById, visiting = new Set<string>()): Nutrients {
  const food = foodsById.get(ingredient.foodId)
  const amount = food && amountInFoodUnits(ingredient, food)
  if (!food || amount === undefined) return noNutrients
  return scaleNutrients(nutrientsPerServing(food, foodsById, visiting), amount / servingAmount(food))
}

/** The unit a new ingredient of this food is measured in: its serving unit ("" for the food itself), or servings for a recipe. */
export function ingredientUnit(food: Food): string {
  return food.kind === 'recipe' ? 'servings' : food.servingUnit
}

/** An ingredient's amount in its food's current unit (e.g. 6 for 2 tbsp of a food measured in tsp), or undefined if it doesn't convert. */
export function amountInFoodUnits(ingredient: Ingredient, food: Food): number | undefined {
  const factor = unitConversion(ingredient.unit, ingredientUnit(food))
  return factor === undefined ? undefined : ingredient.amount * factor
}

/** The word shown after an amount of this food, e.g. "cup", "each", or "servings". */
export function unitLabel(food: Food): string {
  if (food.kind === 'recipe') return 'servings'
  return food.servingUnit || 'each'
}

/** Describes one serving, e.g. "2 tbsp", "1 each", or "1 serving". */
export function describeServing(food: Food): string {
  if (food.kind === 'recipe') return '1 serving'
  return `${food.servingAmount} ${food.servingUnit || 'each'}`
}

/** Describes an amount of a food, e.g. "1.5 cup", "2 each", "1 serving" or "2 servings". A blank unit is "each". */
export function formatAmount(amount: number, unit: string): string {
  const rounded = Math.round(amount * 100) / 100
  return `${rounded} ${unit === 'servings' && rounded === 1 ? 'serving' : unit || 'each'}`
}

export function formatCalories(calories: number): string {
  return `${Math.round(calories)} cal`
}

/** Formats grams to at most one decimal place, e.g. "8.1 g" or "9 g". */
export function formatGrams(grams: number): string {
  return `${Math.round(grams * 10) / 10} g`
}

/** Formats the given macros, e.g. "28.8 g protein · 61 g carbs". Empty when no macros are given. */
export function formatMacros(nutrients: Nutrients, macros: MacroDefinition[]): string {
  return macros.map(({ key, label }) => `${formatGrams(nutrients[key])} ${label.toLowerCase()}`).join(' · ')
}

/** Recipes that list the given food directly as an ingredient. */
export function recipesUsing(foodId: string, foods: Food[]): RecipeFood[] {
  return foods.filter(
    (food): food is RecipeFood => food.kind === 'recipe' && food.ingredients.some((i) => i.foodId === foodId),
  )
}

/** True if `food` is `targetId` or contains it at any depth. */
function containsFood(food: Food, targetId: string, foodsById: FoodsById, visiting = new Set<string>()): boolean {
  if (food.id === targetId) return true
  if (food.kind === 'basic' || visiting.has(food.id)) return false
  visiting.add(food.id)
  return food.ingredients.some((ingredient) => {
    const child = foodsById.get(ingredient.foodId)
    return child !== undefined && containsFood(child, targetId, foodsById, visiting)
  })
}

/** Whether `candidate` can be added to the recipe `recipeId` without the recipe ending up containing itself. */
export function canBeIngredientOf(candidate: Food, recipeId: string, foodsById: FoodsById): boolean {
  return !containsFood(candidate, recipeId, foodsById)
}
