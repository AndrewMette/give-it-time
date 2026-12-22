import type { BasicFood, Food, RecipeFood } from '../db/db'
import {
  canBeIngredientOf,
  describeServing,
  formatGrams,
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
  fiberG: 1.9,
}
const smoothie: RecipeFood = {
  id: 'smoothie',
  kind: 'recipe',
  name: 'Smoothie',
  servings: 1,
  ingredients: [
    { foodId: 'banana', amount: 1 },
    { foodId: 'milk', amount: 1.5 },
    { foodId: 'pb', amount: 4 },
    { foodId: 'flax', amount: 1 },
  ],
}
const foods: Food[] = [banana, milk, peanutButter, flax, smoothie]
const byId = indexFoods(foods)

describe('nutrition', () => {
  it('scales an ingredient by its serving size', () => {
    const milkNutrients = ingredientNutrients({ foodId: 'milk', amount: 1.5 }, byId)
    expect(milkNutrients.calories).toBe(183)
    expect(milkNutrients.proteinG).toBeCloseTo(12.15)
    expect(milkNutrients.fiberG).toBe(0)
    expect(ingredientNutrients({ foodId: 'pb', amount: 4 }, byId)).toEqual({ calories: 380, proteinG: 14, fiberG: 4 })
  })

  it('sums a recipe from its ingredients', () => {
    const nutrients = nutrientsPerServing(smoothie, byId)
    expect(nutrients.calories).toBe(705)
    expect(nutrients.proteinG).toBeCloseTo(28.75)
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
        { foodId: 'smoothie', amount: 0.5 },
        { foodId: 'banana', amount: 1 },
      ],
    }
    expect(nutrientsPerServing(breakfast, indexFoods([...foods, breakfast])).calories).toBe(705 / 2 + 105)
  })

  it('counts missing ingredients as nothing and survives cycles', () => {
    const a: RecipeFood = { id: 'a', kind: 'recipe', name: 'A', servings: 1, ingredients: [{ foodId: 'b', amount: 1 }] }
    const b: RecipeFood = {
      id: 'b',
      kind: 'recipe',
      name: 'B',
      servings: 1,
      ingredients: [
        { foodId: 'a', amount: 1 },
        { foodId: 'banana', amount: 1 },
        { foodId: 'gone', amount: 1 },
      ],
    }
    expect(nutrientsPerServing(a, indexFoods([a, b, banana]))).toEqual({ calories: 105, proteinG: 1.3, fiberG: 3.1 })
  })
})

describe('formatGrams', () => {
  it('rounds to one decimal and drops a trailing zero', () => {
    expect(formatGrams(28.75)).toBe('28.8 g')
    expect(formatGrams(9.000000000000002)).toBe('9 g')
    expect(formatGrams(0)).toBe('0 g')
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
      ingredients: [{ foodId: 'smoothie', amount: 1 }],
    }
    const all = indexFoods([...foods, breakfast])
    expect(canBeIngredientOf(banana, 'smoothie', all)).toBe(true)
    expect(canBeIngredientOf(smoothie, 'smoothie', all)).toBe(false)
    expect(canBeIngredientOf(breakfast, 'smoothie', all)).toBe(false)
    expect(canBeIngredientOf(smoothie, 'breakfast', all)).toBe(true)
  })
})
