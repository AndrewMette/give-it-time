import { resetDb } from '../test/resetDb'
import { listDailyNetCalories } from './dailyCalories'
import { saveExerciseLogEntry } from './exerciseLog'
import { saveFoodLogEntry } from './foodLog'

beforeEach(resetDb)

function food(id: string, date: string, calories: number) {
  return saveFoodLogEntry({ id, date, name: id, loggedAt: 1, calories, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 })
}

function exercise(id: string, date: string, caloriesBurned: number) {
  return saveExerciseLogEntry({ id, date, activity: 'other', label: id, minutes: 0, caloriesBurned, loggedAt: 1 })
}

describe('listDailyNetCalories', () => {
  it('totals each day, oldest first, rounding eaten and burned before subtracting', async () => {
    await food('dinner', '2026-12-22', 900.4)
    await food('lunch', '2026-12-22', 600.4)
    await food('breakfast', '2026-12-20', 400)
    await exercise('walk', '2026-12-22', 200.6)
    await exercise('run', '2026-12-22', 100)

    expect(await listDailyNetCalories()).toEqual([
      { date: '2026-12-20', eaten: 400, burned: 0, net: 400 },
      { date: '2026-12-22', eaten: 1501, burned: 301, net: 1200 },
    ])
  })

  it('leaves out days with exercise but no food logged', async () => {
    await exercise('walk', '2026-12-21', 200)
    expect(await listDailyNetCalories()).toEqual([])
  })
})
