import { getDb, type Food } from './db'

/** Returns all foods sorted by name. */
export async function listFoods(): Promise<Food[]> {
  const db = await getDb()
  const foods = await db.getAll('foods')
  return foods.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
}

export async function saveFood(food: Food): Promise<void> {
  const db = await getDb()
  await db.put('foods', food)
}

export async function deleteFood(id: string): Promise<void> {
  const db = await getDb()
  await db.delete('foods', id)
}
