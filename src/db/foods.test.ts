import { resetDb } from '../test/resetDb'
import type { BasicFood } from './db'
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
})
