import { openDB } from 'idb'
import { resetDb } from '../test/resetDb'
import { DB_NAME, type BasicFood } from './db'
import { deleteFood, listFoods, saveFood } from './foods'

beforeEach(resetDb)

function basic(id: string, name: string): BasicFood {
  return { id, kind: 'basic', name, servingAmount: 1, servingUnit: '', calories: 100, proteinG: 1, fiberG: 2 }
}

describe('foods', () => {
  it('lists foods sorted by name, ignoring case', async () => {
    await saveFood(basic('1', 'peanut butter'))
    await saveFood(basic('2', 'Banana'))
    await saveFood(basic('3', '2% milk'))

    expect((await listFoods()).map((f) => f.name)).toEqual(['2% milk', 'Banana', 'peanut butter'])
  })

  it('updates a food saved with the same id and deletes by id', async () => {
    await saveFood(basic('1', 'Banana'))
    await saveFood({ ...basic('1', 'Banana'), calories: 110 })
    expect(await listFoods()).toEqual([{ ...basic('1', 'Banana'), calories: 110 }])

    await deleteFood('1')
    expect(await listFoods()).toEqual([])
  })
  it('gives foods saved before protein and fiber existed zero of each', async () => {
    // Recreate the version 3 schema with a food that has no protein or fiber.
    const v3 = await openDB(DB_NAME, 3, {
      upgrade(db) {
        db.createObjectStore('weightEntries', { keyPath: 'id' }).createIndex('byDate', 'date')
        db.createObjectStore('settings')
        db.createObjectStore('foods', { keyPath: 'id' })
      },
    })
    await v3.put('foods', { id: '1', kind: 'basic', name: 'Banana', servingAmount: 1, servingUnit: '', calories: 105 })
    await v3.put('foods', { id: '2', kind: 'recipe', name: 'Snack', servings: 1, ingredients: [{ foodId: '1', amount: 1 }] })
    v3.close()

    expect(await listFoods()).toEqual([
      { id: '1', kind: 'basic', name: 'Banana', servingAmount: 1, servingUnit: '', calories: 105, proteinG: 0, fiberG: 0 },
      { id: '2', kind: 'recipe', name: 'Snack', servings: 1, ingredients: [{ foodId: '1', amount: 1 }] },
    ])
  })
})
