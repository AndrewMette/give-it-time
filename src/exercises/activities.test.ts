import { KM_PER_MI } from '../units'
import {
  activities,
  bandForSpeed,
  climbingCalories,
  exerciseCalories,
  findActivity,
  metSourceFor,
  type MetActivity,
  type SpeedActivity,
} from './activities'

const walking = findActivity('walking') as MetActivity
const jogging = findActivity('jogging') as MetActivity
const swimming = findActivity('swimming') as MetActivity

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

  it('costs weight carried like body weight, without adding it to resting', () => {
    // (3.8 × (80 + 9) − 80) × 1 h
    expect(exerciseCalories(3.8, 80, 60, 9)).toBeCloseTo(258.2)
    expect(exerciseCalories(3.8, 80, 60, 0)).toBeCloseTo(exerciseCalories(3.8, 80, 60))
  })
})

describe('metSourceFor', () => {
  const miles = (mi: number) => mi * KM_PER_MI

  it('picks the walking band for the speed', () => {
    // 3 miles in an hour
    expect(metSourceFor(walking, { minutes: 60, distanceKm: miles(3) })).toMatchObject({ code: '17190', met: 3.8 })
    // 2 miles in 30 minutes = 4 mph
    expect(metSourceFor(walking, { minutes: 30, distanceKm: miles(2) })).toMatchObject({ code: '17220', met: 5.5 })
  })

  it('picks the running band for the speed', () => {
    // 3.1 miles in 30 minutes = 6.2 mph
    expect(metSourceFor(jogging, { minutes: 30, distanceKm: miles(3.1) })).toMatchObject({ code: '12050', met: 9.3 })
    // 5 km in 25 minutes = 7.46 mph
    expect(metSourceFor(jogging, { minutes: 25, distanceKm: 5 })).toMatchObject({ code: '12080' })
  })

  it('picks the outdoor cycling band for the speed', () => {
    const cycling = findActivity('outdoorCycling') as MetActivity
    expect(metSourceFor(cycling, { minutes: 60, distanceKm: miles(12.5) })).toMatchObject({ code: '01030', met: 8 })
    expect(metSourceFor(cycling, { minutes: 60, distanceKm: miles(25) })).toMatchObject({ code: '01060' })
    expect(metSourceFor(cycling, { minutes: 60 })).toMatchObject({ code: '01014', met: 7 })
  })

  it('uses the self-paced entry without a distance', () => {
    expect(metSourceFor(walking, { minutes: 30 })).toMatchObject({ code: '17255', met: 4.0 })
    expect(metSourceFor(jogging, { minutes: 30, distanceKm: 0 })).toMatchObject({ code: '12020', met: 7.5 })
  })

  it('uses the chosen variant, or the default one', () => {
    expect(metSourceFor(swimming, { minutes: 30, variantId: 'butterfly' })).toMatchObject({ code: '18270', met: 13.8 })
    expect(metSourceFor(swimming, { minutes: 30 })).toMatchObject({ code: '18240' })
    // Stationary cycling defaults to moderate rather than its first (very light) type.
    expect(metSourceFor(findActivity('stationaryCycling') as MetActivity, { minutes: 30 })).toMatchObject({ code: '01220' })
  })
})

describe('bandForSpeed', () => {
  const bands = jogging.kind === 'speed' ? jogging.bands : []

  it('uses the nearest band in gaps and beyond the limits', () => {
    expect(bandForSpeed(bands, 3.8).code).toBe('12026') // 0.1 below 3.7, 0.2 below 4.0
    expect(bandForSpeed(bands, 3.95).code).toBe('12028')
    expect(bandForSpeed(bands, 1).code).toBe('12026')
    expect(bandForSpeed(bands, 20).code).toBe('12135')
  })
})

describe('activities', () => {
  it('has unique activity and variant ids', () => {
    const ids = activities.map((activity) => activity.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const activity of activities) {
      if (activity.kind !== 'variants') continue
      const variantIds = activity.variants.map((variant) => variant.id)
      expect(new Set(variantIds).size).toBe(variantIds.length)
    }
  })

  it('lists speed bands slowest first without overlaps', () => {
    for (const activity of activities) {
      if (activity.kind !== 'speed') continue
      activity.bands.forEach((band, i) => {
        expect(band.minMph).toBeLessThanOrEqual(band.maxMph)
        if (i > 0) expect(band.minMph).toBeGreaterThan(activity.bands[i - 1].maxMph)
      })
    }
  })
})

describe('climbingCalories', () => {
  const byId = (id: 'walking' | 'jogging' | 'outdoorCycling') => findActivity(id) as SpeedActivity

  it('uses the ACSM vertical cost for walking and jogging', () => {
    // 1.8 and 0.9 mL O2 per kg per meter climbed, at 5 kcal per liter
    expect(climbingCalories(byId('walking'), 80, 100)).toBeCloseTo(72)
    expect(climbingCalories(byId('jogging'), 80, 100)).toBeCloseTo(36)
  })

  it('uses the work of lifting rider and bike for cycling', () => {
    // (80 + 10 kg) × 9.81 × 100 m ÷ 0.22 efficiency, in kcal
    expect(climbingCalories(byId('outdoorCycling'), 80, 100)).toBeCloseTo(95.9, 1)
  })

  it('adds nothing without a climb', () => {
    expect(climbingCalories(byId('walking'), 80, 0)).toBe(0)
  })
})
