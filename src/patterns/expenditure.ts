import { addDays, ageOn, daysBetween } from '../dates'
import type { DailyExercise, DailyNetCalories } from '../db/dailyCalories'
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

/**
 * Net calories for the complete days from `start` with anything logged. Days with food logged count as
 * logged. Days with only exercise logged keep the calories burned, which are known, and take the average
 * eaten on days with food logged for what was eaten, which isn't. Undefined when no food was logged.
 */
function knownNetCalories(days: DailyNetCalories[], exercise: DailyExercise[], start: IsoDate, today: IsoDate) {
  const inRange = ({ date }: { date: IsoDate }) => date >= start && date < today
  const logged = days.filter(inRange)
  if (logged.length === 0) return undefined
  const averageEaten = logged.reduce((sum, day) => sum + day.eaten, 0) / logged.length
  const nets = new Map(logged.map((day) => [day.date, day.net]))
  for (const day of exercise.filter(inRange)) {
    if (!nets.has(day.date)) nets.set(day.date, averageEaten - day.burned)
  }
  const averageNet = [...nets.values()].reduce((sum, net) => sum + net, 0) / nets.size
  return { nets, loggedDays: logged.length, averageNet }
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
  exercise,
  today,
}: {
  profile: Profile
  weights: WeightEntry[]
  days: DailyNetCalories[]
  exercise: DailyExercise[]
  today: IsoDate
}): ExpenditureEstimate {
  const latest = weights[weights.length - 1]
  const bmr = mifflinStJeor({ weightKg: latest.weightKg, heightCm: profile.heightCm, age: ageOn(profile.birthDate, today), sex: profile.sex })
  const formula = bmr * SEDENTARY_FACTOR

  // Days with nothing logged are skipped rather than counted as nothing eaten, which would look like a large
  // deficit. Days with only exercise logged count, with the average eaten.
  const windowStart = addDays(today, -LEARNING_DAYS)
  const known = knownNetCalories(days, exercise, windowStart, today)
  const loggedDays = known?.loggedDays ?? 0
  const weighIns = weights.filter((entry) => entry.date >= windowStart && entry.date < today)
  const weighInSpan = weighIns.length > 0 ? daysBetween(weighIns[0].date, weighIns[weighIns.length - 1].date) : 0
  if (!known || loggedDays < MIN_LEARNING_DAYS || weighIns.length < MIN_LEARNING_WEIGH_INS || weighInSpan < MIN_LEARNING_DAYS) {
    return { formula, learnedShare: 0, estimate: formula }
  }

  // Whatever was eaten but didn't show up as a change in weight was burned.
  const value = known.averageNet - weightSlopeKgPerDay(weighIns) * KCAL_PER_KG
  const learnedShare = Math.min(loggedDays / LEARNING_DAYS, 1)
  return {
    formula,
    learned: { value, loggedDays },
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
  /** Of `days`, how many had food logged. */
  loggedDays: number
  /** Of `days`, how many had only exercise logged: its calories counted, with the recent average eaten. */
  exerciseOnlyDays: number
}

/**
 * Predicts today's weight from the last weigh-in and the calorie balance of each complete day since,
 * counting the weigh-in's own day (weighing usually happens before that day's eating). What wasn't logged
 * is taken to be like the logged days around them, in the learning window (or since the weigh-in, if that's
 * longer ago): days with only exercise logged take the average eaten, less their exercise, and days with
 * nothing logged take the average net calories. Undefined when the last weigh-in is today, or there are no
 * days with food logged to go on.
 */
export function predictWeight({
  weights,
  days,
  exercise,
  expenditure,
  today,
}: {
  weights: WeightEntry[]
  days: DailyNetCalories[]
  exercise: DailyExercise[]
  expenditure: number
  today: IsoDate
}): WeightPrediction | undefined {
  const from = weights[weights.length - 1]
  if (!from || from.date >= today) return undefined

  const averageFrom = [from.date, addDays(today, -LEARNING_DAYS)].sort()[0]
  const known = knownNetCalories(days, exercise, averageFrom, today)
  if (!known) return undefined

  const foodDates = new Set(days.map((day) => day.date))
  let balance = 0
  let loggedDays = 0
  let exerciseOnlyDays = 0
  const count = daysBetween(from.date, today)
  for (let i = 0; i < count; i++) {
    const date = addDays(from.date, i)
    const net = known.nets.get(date)
    if (foodDates.has(date)) loggedDays++
    else if (net !== undefined) exerciseOnlyDays++
    balance += (net ?? known.averageNet) - expenditure
  }
  return { from, predictedKg: from.weightKg + balance / KCAL_PER_KG, days: count, loggedDays, exerciseOnlyDays }
}
