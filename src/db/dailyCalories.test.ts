import { resetDb } from '../test/resetDb'
import { listDailyExercise, listDailyMacros, listDailyNetCalories } from './dailyCalories'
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

describe('listDailyExercise', () => {
  it('totals exercise for every day with any, oldest first, with or without food logged', async () => {
    await exercise('walk', '2026-12-22', 200.6)
    await exercise('run', '2026-12-22', 100)
    await exercise('swim', '2026-12-21', 300)
    await food('lunch', '2026-12-20', 600)

    expect(await listDailyExercise()).toEqual([
      { date: '2026-12-21', burned: 300 },
      { date: '2026-12-22', burned: 301 },
    ])
  })
})

describe('listDailyMacros', () => {
  it('totals each macro for every day with food logged, oldest first', async () => {
    await saveFoodLogEntry({ id: 'a', date: '2026-12-22', name: 'a', loggedAt: 1, calories: 300, proteinG: 20, carbsG: 30, fatG: 10, fiberG: 4 })
    await saveFoodLogEntry({ id: 'b', date: '2026-12-22', name: 'b', loggedAt: 1, calories: 200, proteinG: 12.5, carbsG: 0, fatG: 5, fiberG: 0 })
    await saveFoodLogEntry({ id: 'c', date: '2026-12-20', name: 'c', loggedAt: 1, calories: 100, proteinG: 1, carbsG: 2, fatG: 3, fiberG: 4 })
    await exercise('walk', '2026-12-21', 200)

    expect(await listDailyMacros()).toEqual([
      { date: '2026-12-20', proteinG: 1, carbsG: 2, fatG: 3, fiberG: 4 },
      { date: '2026-12-22', proteinG: 32.5, carbsG: 30, fatG: 15, fiberG: 4 },
    ])
  })
})
