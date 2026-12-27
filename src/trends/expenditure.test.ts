import { addDays } from '../dates'
import type { DailyNetCalories } from '../db/dailyCalories'
import type { Profile, WeightEntry } from '../db/db'
import { estimateExpenditure, mifflinStJeor, predictWeight, weightSlopeKgPerDay } from './expenditure'

const today = '2026-12-27'
const daysAgo = (days: number) => addDays(today, -days)
// Male, 180 cm, 30 years old today.
const profile: Profile = { heightCm: 180, birthDate: '1996-06-01', sex: 'male' }

const weight = (date: string, weightKg: number): WeightEntry => ({ id: date, date, weightKg })
const day = (date: string, net: number): DailyNetCalories => ({ date, eaten: net, burned: 0, net })

describe('mifflinStJeor', () => {
  it('estimates BMR from weight, height, age and sex', () => {
    // 10 × 80 + 6.25 × 180 − 5 × 30 + 5
    expect(mifflinStJeor({ weightKg: 80, heightCm: 180, age: 30, sex: 'male' })).toBe(1780)
    expect(mifflinStJeor({ weightKg: 80, heightCm: 180, age: 30, sex: 'female' })).toBe(1614)
  })
})

describe('weightSlopeKgPerDay', () => {
  it('fits a line through uneven weigh-ins', () => {
    expect(weightSlopeKgPerDay([weight('2026-12-01', 80), weight('2026-12-11', 79), weight('2026-12-21', 78)])).toBeCloseTo(-0.1)
    // Noise either side of the line doesn't change its slope.
    expect(weightSlopeKgPerDay([weight('2026-12-01', 80.5), weight('2026-12-11', 78.5), weight('2026-12-21', 78.5)])).toBeCloseTo(-0.1)
  })

  it('is flat with fewer than two weigh-ins', () => {
    expect(weightSlopeKgPerDay([weight('2026-12-01', 80)])).toBe(0)
  })
})

describe('estimateExpenditure', () => {
  // 28 days losing 0.05 kg a day, ending yesterday at 80 kg.
  const losing = Array.from({ length: 8 }, (_, i) => weight(daysAgo(29 - i * 4), 80 + (28 - i * 4) * 0.05))

  it('uses the formula alone until there are two weeks of food logged', () => {
    const days = Array.from({ length: 13 }, (_, i) => day(daysAgo(i + 1), 2000))
    const estimate = estimateExpenditure({ profile, weights: [weight(daysAgo(1), 80)], days, today })
    // BMR 1780 × 1.2
    expect(estimate).toEqual({ formula: 2136, learnedShare: 0, estimate: 2136 })
  })

  it('needs weigh-ins spread over two weeks, too', () => {
    const days = Array.from({ length: 28 }, (_, i) => day(daysAgo(i + 1), 2000))
    const weights = [weight(daysAgo(10), 81), weight(daysAgo(5), 80.5), weight(daysAgo(1), 80)]
    expect(estimateExpenditure({ profile, weights, days, today }).learned).toBeUndefined()
  })

  it('learns from intake and the weight trend, blending by how many days are logged', () => {
    const days = Array.from({ length: 28 }, (_, i) => day(daysAgo(i + 1), 2000))
    const estimate = estimateExpenditure({ profile, weights: losing, days, today })
    // 2000 eaten + 0.05 kg × 7700 lost each day.
    expect(estimate.learned?.value).toBeCloseTo(2385)
    expect(estimate.learned?.loggedDays).toBe(28)
    expect(estimate.learnedShare).toBe(0.5)
    expect(estimate.estimate).toBeCloseTo((2385 + 2136) / 2)
  })

  it("skips days without food logged instead of counting them as nothing eaten", () => {
    // Every other day logged: still 2000 a day on average, not 1000.
    const days = Array.from({ length: 28 }, (_, i) => day(daysAgo(i * 2 + 1), 2000))
    const estimate = estimateExpenditure({ profile, weights: losing, days, today })
    expect(estimate.learned?.value).toBeCloseTo(2385)
    expect(estimate.learned?.loggedDays).toBe(28)
  })

  it('ignores today and anything older than eight weeks, and leans fully on what it learned after eight weeks', () => {
    const days = [day(today, 9000), day(daysAgo(57), 0), ...Array.from({ length: 56 }, (_, i) => day(daysAgo(i + 1), 2000))]
    const estimate = estimateExpenditure({ profile, weights: losing, days, today })
    expect(estimate.learned?.loggedDays).toBe(56)
    expect(estimate.learnedShare).toBe(1)
    expect(estimate.estimate).toBeCloseTo(2385)
  })
})

describe('predictWeight', () => {
  const weights = [weight(daysAgo(30), 82), weight(daysAgo(7), 80)]

  it('adds up each day since the last weigh-in, filling unlogged days with the recent average', () => {
    // The weigh-in's day and four more logged at 1800; the last two days weren't logged.
    const days = [1, 2, 3, 4, 5, 6, 7].filter((n) => n > 2).map((n) => day(daysAgo(n), 1800))
    const prediction = predictWeight({ weights, days, expenditure: 2300, today })
    // 7 days 500 under: 3500 cal, about 0.45 kg.
    expect(prediction).toMatchObject({ from: weights[1], days: 7, loggedDays: 5 })
    expect(prediction?.predictedKg).toBeCloseTo(80 - 3500 / 7700)
  })

  it('leaves out today', () => {
    const days = [day(daysAgo(1), 2300), day(today, 5000)]
    expect(predictWeight({ weights, days, expenditure: 2300, today })?.predictedKg).toBeCloseTo(80)
  })

  it('predicts nothing after weighing in today, or with no food logged to go on', () => {
    expect(predictWeight({ weights: [weight(today, 80)], days: [day(daysAgo(1), 2000)], expenditure: 2300, today })).toBeUndefined()
    expect(predictWeight({ weights, days: [], expenditure: 2300, today })).toBeUndefined()
  })
})
