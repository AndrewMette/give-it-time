import { activities, exerciseCalories, findActivity } from './activities'

describe('exerciseCalories', () => {
  it('counts only the calories above resting: (MET − 1) × kg × hours', () => {
    // 30 minutes of jogging (7.5 MET) at 80 kg: 6.5 × 80 × 0.5
    expect(exerciseCalories(7.5, 80, 30)).toBeCloseTo(260)
    expect(exerciseCalories(3.8, 70, 60)).toBeCloseTo(196)
  })

  it('never goes negative for activities at or below resting', () => {
    expect(exerciseCalories(1, 80, 60)).toBe(0)
    expect(exerciseCalories(0.9, 80, 60)).toBe(0)
  })
})

describe('activities', () => {
  it('has unique ids that can be looked up', () => {
    const ids = activities.map((activity) => activity.id)
    expect(new Set(ids).size).toBe(ids.length)
    expect(findActivity('swimming')?.label).toBe('Swimming')
  })
})
