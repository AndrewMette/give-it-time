import { openDB } from 'idb'
import { resetDb } from '../test/resetDb'
import { DB_NAME, type BasicFood } from './db'
import { deleteFood, listFoods, saveFood } from './foods'

beforeEach(resetDb)

function basic(id: string, name: string): BasicFood {
  return { id, kind: 'basic', name, servingAmount: 1, servingUnit: '', calories: 100, proteinG: 1, carbsG: 3, fatG: 4, fiberG: 2 }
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
  it('gives foods saved before macros existed zero of each', async () => {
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
      {
        id: '1',
        kind: 'basic',
        name: 'Banana',
        servingAmount: 1,
        servingUnit: '',
        calories: 105,
        proteinG: 0,
        carbsG: 0,
        fatG: 0,
        fiberG: 0,
      },
      // Ingredients saved before units were recorded are in their food's unit.
      { id: '2', kind: 'recipe', name: 'Snack', servings: 1, ingredients: [{ foodId: '1', amount: 1, unit: '' }] },
    ])
  })
  it('gives foods saved before carbs and fat existed zero of each, keeping protein and fiber', async () => {
    const v4 = await openDB(DB_NAME, 4, {
      upgrade(db) {
        db.createObjectStore('weightEntries', { keyPath: 'id' }).createIndex('byDate', 'date')
        db.createObjectStore('settings')
        db.createObjectStore('foods', { keyPath: 'id' })
      },
    })
    const banana = { id: '1', kind: 'basic', name: 'Banana', servingAmount: 1, servingUnit: '', calories: 105, proteinG: 1.3, fiberG: 3.1 }
    await v4.put('foods', banana)
    v4.close()

    expect(await listFoods()).toEqual([{ ...banana, carbsG: 0, fatG: 0 }])
  })
  it('gives recipe ingredients saved before units were recorded their food’s unit', async () => {
    // Recreate the version 8 schema with recipes whose ingredients have no unit.
    const v8 = await openDB(DB_NAME, 8, {
      upgrade(db) {
        db.createObjectStore('weightEntries', { keyPath: 'id' }).createIndex('byDate', 'date')
        db.createObjectStore('settings')
        db.createObjectStore('foods', { keyPath: 'id' })
        db.createObjectStore('foodLog', { keyPath: 'id' }).createIndex('byDate', 'date')
        db.createObjectStore('exerciseLog', { keyPath: 'id' }).createIndex('byDate', 'date')
        db.createObjectStore('profile')
      },
    })
    const oil: BasicFood = { ...basic('oil', 'Oil'), servingUnit: 'tbsp' }
    await v8.put('foods', oil)
    await v8.put('foods', { id: 'dressing', kind: 'recipe', name: 'Dressing', servings: 4, ingredients: [{ foodId: 'oil', amount: 2 }] })
    await v8.put('foods', { id: 'bowl', kind: 'recipe', name: 'Bowl', servings: 1, ingredients: [{ foodId: 'dressing', amount: 1 }] })
    v8.close()

    expect(await listFoods()).toEqual([
      { id: 'bowl', kind: 'recipe', name: 'Bowl', servings: 1, ingredients: [{ foodId: 'dressing', amount: 1, unit: 'servings' }] },
      { id: 'dressing', kind: 'recipe', name: 'Dressing', servings: 4, ingredients: [{ foodId: 'oil', amount: 2, unit: 'tbsp' }] },
      oil,
    ])
  })
})
