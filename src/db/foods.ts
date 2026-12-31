import { getDb, type Food, type RecipeFood } from './db'

/** Returns all foods sorted by name. */
export async function listFoods(): Promise<Food[]> {
  const db = await getDb()
  const foods = await db.getAll('foods')
  return foods.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}

/** Saves a food, along with any recipes whose amounts of it were adjusted for the change, all or nothing. */
export async function saveFood(food: Food, adjustedRecipes: RecipeFood[] = []): Promise<void> {
  const db = await getDb()
  const transaction = db.transaction('foods', 'readwrite')
  await Promise.all([...[food, ...adjustedRecipes].map((saved) => transaction.store.put(saved)), transaction.done])
}

export async function deleteFood(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('foods', id)
}
