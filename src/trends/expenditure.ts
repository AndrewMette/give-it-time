import { addDays, ageOn, daysBetween } from '../dates'
import type { DailyNetCalories } from '../db/dailyCalories'
import type { IsoDate, Profile, Sex, WeightEntry } from '../db/db'

/** Calories in a kilogram of body weight gained or lost (about 3,500 per pound). */
export const KCAL_PER_KG = 7700
/**
 * Multiplies BMR for a sedentary day: daily living and digesting food. Exercise isn't included because
 * it's logged, and net calories already subtract it.
 */
export const SEDENTARY_FACTOR = 1.2
/** How many recent complete days the learned estimate looks at. */
export const LEARNING_DAYS = 56
/** The fewest days with food logged (and the shortest span of weigh-ins) before learning from them. */
export const MIN_LEARNING_DAYS = 14
const MIN_LEARNING_WEIGH_INS = 3

/** Basal metabolic rate in calories per day, by the Mifflin-St Jeor equation. */
export function mifflinStJeor({ weightKg, heightCm, age, sex }: { weightKg: number; heightCm: number; age: number; sex: Sex }): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161)
}

/** The trend in weight, in kg per day: the slope of a least-squares line through the weigh-ins. */
export function weightSlopeKgPerDay(weights: WeightEntry[]): number {
  if (weights.length < 2) return 0
  const xs = weights.map((entry) => daysBetween(weights[0].date, entry.date))
  const meanX = xs.reduce((sum, x) => sum + x, 0) / xs.length
  const meanY = weights.reduce((sum, entry) => sum + entry.weightKg, 0) / weights.length
  let numerator = 0
  let denominator = 0
  weights.forEach((entry, index) => {
    numerator += (xs[index] - meanX) * (entry.weightKg - meanY)
    denominator += (xs[index] - meanX) ** 2
  })
  return denominator === 0 ? 0 : numerator / denominator
}

export interface ExpenditureEstimate {
  /** Calories burned per day before logged exercise, from the formula (Mifflin-St Jeor BMR × SEDENTARY_FACTOR). */
  formula: number
  /** Worked back from intake and the weight trend, once there's enough data. */
  learned?: {
    value: number
    /** Days with food logged in the learning window. */
    loggedDays: number
  }
  /** How much of `estimate` comes from `learned`, from 0 to 1: it grows with logged days, to all of it at LEARNING_DAYS. */
  learnedShare: number
  /** The blend of the two, used for predictions. */
  estimate: number
}

/**
 * Estimates daily calories burned before logged exercise, so it can be compared with net calories.
 * `days` must be complete days only (not today); `weights` oldest first and not empty.
 */
export function estimateExpenditure({
  profile,
  weights,
  days,
  today,
}: {
  profile: Profile
  weights: WeightEntry[]
  days: DailyNetCalories[]
  today: IsoDate
}): ExpenditureEstimate {
  const latest = weights[weights.length - 1]
  const bmr = mifflinStJeor({ weightKg: latest.weightKg, heightCm: profile.heightCm, age: ageOn(profile.birthDate, today), sex: profile.sex })
  const formula = bmr * SEDENTARY_FACTOR

  // Days not logged are skipped rather than counted as nothing eaten, which would look like a large deficit.
  const windowStart = addDays(today, -LEARNING_DAYS)
  const logged = days.filter((day) => day.date >= windowStart && day.date < today)
  const weighIns = weights.filter((entry) => entry.date >= windowStart && entry.date < today)
  const weighInSpan = weighIns.length > 0 ? daysBetween(weighIns[0].date, weighIns[weighIns.length - 1].date) : 0
  if (logged.length < MIN_LEARNING_DAYS || weighIns.length < MIN_LEARNING_WEIGH_INS || weighInSpan < MIN_LEARNING_DAYS) {
    return { formula, learnedShare: 0, estimate: formula }
  }

  // Whatever was eaten but didn't show up as a change in weight was burned.
  const averageNet = logged.reduce((sum, day) => sum + day.net, 0) / logged.length
  const value = averageNet - weightSlopeKgPerDay(weighIns) * KCAL_PER_KG
  const learnedShare = Math.min(logged.length / LEARNING_DAYS, 1)
  return {
    formula,
    learned: { value, loggedDays: logged.length },
    learnedShare,
    estimate: learnedShare * value + (1 - learnedShare) * formula,
  }
}

export interface WeightPrediction {
  /** The weigh-in the prediction starts from. */
  from: WeightEntry
  predictedKg: number
  /** Complete days counted, from the weigh-in's day through yesterday. */
  days: number
  /** Of `days`, how many had food logged; the rest used the recent average net calories. */
  loggedDays: number
}

/**
 * Predicts today's weight from the last weigh-in and the calorie balance of each complete day since,
 * counting the weigh-in's own day (weighing usually happens before that day's eating). Days without food
 * logged are taken to be like the logged days around them: the average net calories of logged days in the
 * learning window (or since the weigh-in, if that's longer ago). Undefined when the last weigh-in is today,
 * or there are no logged days to go on.
 */
export function predictWeight({
  weights,
  days,
  expenditure,
  today,
}: {
  weights: WeightEntry[]
  days: DailyNetCalories[]
  expenditure: number
  today: IsoDate
}): WeightPrediction | undefined {
  const from = weights[weights.length - 1]
  if (!from || from.date >= today) return undefined

  const averageFrom = [from.date, addDays(today, -LEARNING_DAYS)].sort()[0]
  const recent = days.filter((day) => day.date >= averageFrom && day.date < today)
  if (recent.length === 0) return undefined
  const averageNet = recent.reduce((sum, day) => sum + day.net, 0) / recent.length

  const netByDate = new Map(days.map((day) => [day.date, day.net]))
  let balance = 0
  let loggedDays = 0
  const count = daysBetween(from.date, today)
  for (let i = 0; i < count; i++) {
    const net = netByDate.get(addDays(from.date, i))
    if (net !== undefined) loggedDays++
    balance += (net ?? averageNet) - expenditure
  }
  return { from, predictedKg: from.weightKg + balance / KCAL_PER_KG, days: count, loggedDays }
}
