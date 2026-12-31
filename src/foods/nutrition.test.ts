import type { BasicFood, Food, RecipeFood } from '../db/db'
import { macroDefinitions } from './macros'
import {
  canBeIngredientOf,
  describeServing,
  formatGrams,
  formatMacros,
  indexFoods,
  ingredientNutrients,
  nutrientsPerServing,
  recipesUsing,
} from './nutrition'

const banana: BasicFood = {
  id: 'banana',
  kind: 'basic',
  name: 'Banana',
  servingAmount: 1,
  servingUnit: '',
  calories: 105,
  proteinG: 1.3,
  carbsG: 27,
  fatG: 0.4,
  fiberG: 3.1,
}
const milk: BasicFood = {
  id: 'milk',
  kind: 'basic',
  name: '2% milk',
  servingAmount: 1,
  servingUnit: 'cup',
  calories: 122,
  proteinG: 8.1,
  carbsG: 12,
  fatG: 4.8,
  fiberG: 0,
}
const peanutButter: BasicFood = {
  id: 'pb',
  kind: 'basic',
  name: 'Peanut butter',
  servingAmount: 2,
  servingUnit: 'tbsp',
  calories: 190,
  proteinG: 7,
  carbsG: 7,
  fatG: 16,
  fiberG: 2,
}
const flax: BasicFood = {
  id: 'flax',
  kind: 'basic',
  name: 'Ground flax',
  servingAmount: 1,
  servingUnit: 'tbsp',
  calories: 37,
  proteinG: 1.3,
  carbsG: 2,
  fatG: 3,
  fiberG: 1.9,
}
const smoothie: RecipeFood = {
  id: 'smoothie',
  kind: 'recipe',
  name: 'Smoothie',
  servings: 1,
  ingredients: [
    { foodId: 'banana', amount: 1, unit: '' },
    { foodId: 'milk', amount: 1.5, unit: 'cup' },
    { foodId: 'pb', amount: 4, unit: 'tbsp' },
    { foodId: 'flax', amount: 1, unit: 'tbsp' },
  ],
}
const foods: Food[] = [banana, milk, peanutButter, flax, smoothie]
const byId = indexFoods(foods)

describe('nutrition', () => {
  it('scales an ingredient by its serving size', () => {
    const milkNutrients = ingredientNutrients({ foodId: 'milk', amount: 1.5, unit: 'cup' }, byId)
    expect(milkNutrients.calories).toBe(183)
    expect(milkNutrients.proteinG).toBeCloseTo(12.15)
    expect(milkNutrients.carbsG).toBe(18)
    expect(milkNutrients.fatG).toBeCloseTo(7.2)
    expect(milkNutrients.fiberG).toBe(0)
    expect(ingredientNutrients({ foodId: 'pb', amount: 4, unit: 'tbsp' }, byId)).toEqual({
      calories: 380,
      proteinG: 14,
      carbsG: 14,
      fatG: 32,
      fiberG: 4,
    })
  })

  it('converts an ingredient’s unit to its food’s, and counts one that doesn’t convert as nothing', () => {
    // Peanut butter is 190 cal per 2 tbsp; 6 tsp is 2 tbsp.
    expect(ingredientNutrients({ foodId: 'pb', amount: 6, unit: 'tsp' }, byId).calories).toBeCloseTo(190)
    expect(ingredientNutrients({ foodId: 'pb', amount: 32, unit: 'g' }, byId).calories).toBe(0)
  })

  it('sums a recipe from its ingredients', () => {
    const nutrients = nutrientsPerServing(smoothie, byId)
    expect(nutrients.calories).toBe(705)
    expect(nutrients.proteinG).toBeCloseTo(28.75)
    expect(nutrients.carbsG).toBeCloseTo(61)
    expect(nutrients.fatG).toBeCloseTo(42.6)
    expect(nutrients.fiberG).toBeCloseTo(9)
  })

  it('divides a recipe by its servings', () => {
    const nutrients = nutrientsPerServing({ ...smoothie, servings: 2 }, byId)
    expect(nutrients.calories).toBe(352.5)
    expect(nutrients.proteinG).toBeCloseTo(14.375)
    expect(nutrients.fiberG).toBeCloseTo(4.5)
  })

  it('supports recipes made of recipes', () => {
    const breakfast: RecipeFood = {
      id: 'breakfast',
      kind: 'recipe',
      name: 'Breakfast',
      servings: 1,
      ingredients: [
        { foodId: 'smoothie', amount: 0.5, unit: 'servings' },
        { foodId: 'banana', amount: 1, unit: '' },
      ],
    }
    expect(nutrientsPerServing(breakfast, indexFoods([...foods, breakfast])).calories).toBe(705 / 2 + 105)
  })

  it('counts missing ingredients as nothing and survives cycles', () => {
    const a: RecipeFood = { id: 'a', kind: 'recipe', name: 'A', servings: 1, ingredients: [{ foodId: 'b', amount: 1, unit: 'servings' }] }
    const b: RecipeFood = {
      id: 'b',
      kind: 'recipe',
      name: 'B',
      servings: 1,
      ingredients: [
        { foodId: 'a', amount: 1, unit: 'servings' },
        { foodId: 'banana', amount: 1, unit: '' },
        { foodId: 'gone', amount: 1, unit: 'servings' },
      ],
    }
    expect(nutrientsPerServing(a, indexFoods([a, b, banana]))).toEqual({
      calories: 105,
      proteinG: 1.3,
      carbsG: 27,
      fatG: 0.4,
      fiberG: 3.1,
    })
  })
})

describe('formatGrams', () => {
  it('rounds to one decimal and drops a trailing zero', () => {
    expect(formatGrams(28.75)).toBe('28.8 g')
    expect(formatGrams(9.000000000000002)).toBe('9 g')
    expect(formatGrams(0)).toBe('0 g')
  })
})

describe('formatMacros', () => {
  const nutrients = { calories: 705, proteinG: 28.75, carbsG: 61, fatG: 42.6, fiberG: 9 }

  it('formats only the given macros, in order', () => {
    expect(formatMacros(nutrients, macroDefinitions)).toBe('28.8 g protein · 61 g carbs · 42.6 g fat · 9 g fiber')
    expect(formatMacros(nutrients, [macroDefinitions[3], macroDefinitions[0]])).toBe('9 g fiber · 28.8 g protein')
  })

  it('is empty when no macros are tracked', () => {
    expect(formatMacros(nutrients, [])).toBe('')
  })
})

describe('describeServing', () => {
  it('describes servings with and without a unit', () => {
    expect(describeServing(peanutButter)).toBe('2 tbsp')
    expect(describeServing(banana)).toBe('1 each')
    expect(describeServing(smoothie)).toBe('1 serving')
  })
})

describe('recipesUsing', () => {
  it('finds recipes that use a food directly', () => {
    expect(recipesUsing('milk', foods)).toEqual([smoothie])
    expect(recipesUsing('smoothie', foods)).toEqual([])
  })
})

describe('canBeIngredientOf', () => {
  it('rejects the recipe itself and recipes that contain it', () => {
    const breakfast: RecipeFood = {
      id: 'breakfast',
      kind: 'recipe',
      name: 'Breakfast',
      servings: 1,
      ingredients: [{ foodId: 'smoothie', amount: 1, unit: 'servings' }],
    }
    const all = indexFoods([...foods, breakfast])
    expect(canBeIngredientOf(banana, 'smoothie', all)).toBe(true)
    expect(canBeIngredientOf(smoothie, 'smoothie', all)).toBe(false)
    expect(canBeIngredientOf(breakfast, 'smoothie', all)).toBe(false)
    expect(canBeIngredientOf(smoothie, 'breakfast', all)).toBe(true)
  })
})
