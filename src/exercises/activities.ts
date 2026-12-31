import { KM_PER_MI } from '../units'

/**
 * Activities and METs from the 2024 Adult Compendium of Physical Activities (pacompendium.com).
 * Activity and variant ids are stored in log entries, so never rename one.
 */
export type ActivityId =
  | 'walking'
  | 'jogging'
  | 'outdoorCycling'
  | 'stationaryCycling'
  | 'weightLifting'
  | 'swimming'
  | 'yoga'
  | 'hiit'
  | 'other'

/** One Compendium entry. */
export interface MetSource {
  met: number
  /** The Compendium activity code, e.g. "17190". */
  code: string
  description: string
}

/** A Compendium entry for a range of speeds, inclusive, in mph as the Compendium states them. */
export interface SpeedBand extends MetSource {
  minMph: number
  maxMph: number
}

/** An activity-specific type the user picks, e.g. "Power Lifting". */
export interface Variant extends MetSource {
  id: string
  label: string
}

interface ActivityBase {
  id: ActivityId
  label: string
}

/**
 * How the extra cost of climbing (elevation gain) is worked out; the Compendium's speed bands are for level ground.
 * - `onFoot`: the vertical term of the ACSM walking/running equations, in mL of oxygen per kg per meter climbed.
 * - `cycling`: the mechanical work of lifting rider and bike (m·g·h), divided by the body's efficiency at pedaling.
 */
export type ClimbModel =
  | { kind: 'onFoot'; oxygenMlPerKgPerM: number }
  | { kind: 'cycling'; bikeKg: number; efficiency: number }

/**
 * MET comes from speed (distance ÷ minutes); without a distance, from a general self-paced entry.
 * Elevation gain, when given, adds the cost of climbing (`climb`).
 */
export interface SpeedActivity extends ActivityBase {
  kind: 'speed'
  bands: SpeedBand[]
  withoutDistance: MetSource
  climb: ClimbModel
  /** Whether the user can enter weight carried (a weighted vest or pack), when `settings.showAddedWeight` is on. */
  carriesLoad: boolean
}

/** MET comes from the type the user picks. */
export interface VariantActivity extends ActivityBase {
  kind: 'variants'
  variants: Variant[]
  /** The variant selected at first; the first one if omitted. */
  defaultVariant?: string
  /** The variant's MET is only a suggestion the user can change before saving (effort varies a lot, e.g. rests between sets). */
  editableMet?: boolean
}

/** No MET: the user enters a name and the calories themselves (e.g. from a fitness tracker). */
export interface CustomActivity extends ActivityBase {
  kind: 'custom'
}

/** Activities whose calories are calculated from a MET. */
export type MetActivity = SpeedActivity | VariantActivity

export type Activity = MetActivity | CustomActivity

const walkingBands: SpeedBand[] = [
  { minMph: 0, maxMph: 1.9, met: 2.3, code: '17151', description: 'Walking, less than 2.0 mph, level, strolling, very slow' },
  { minMph: 2.0, maxMph: 2.4, met: 2.8, code: '17152', description: 'Walking, 2.0 to 2.4 mph, level, slow pace, firm surface' },
  { minMph: 2.5, maxMph: 2.5, met: 3.0, code: '17170', description: 'Walking, 2.5 mph, firm, level surface' },
  { minMph: 2.8, maxMph: 3.4, met: 3.8, code: '17190', description: 'Walking, 2.8 to 3.4 mph, level, moderate pace, firm surface' },
  { minMph: 3.5, maxMph: 3.9, met: 4.8, code: '17200', description: 'Walking, 3.5 to 3.9 mph, level, brisk, firm surface, walking for exercise' },
  { minMph: 4.0, maxMph: 4.4, met: 5.5, code: '17220', description: 'Walking, 4.0 to 4.4 mph, level, firm surface, very brisk pace' },
  { minMph: 4.5, maxMph: 4.9, met: 7.0, code: '17230', description: 'Walking, 4.5 to 4.9 mph, level, firm surface, very, very brisk' },
  { minMph: 5.0, maxMph: 5.5, met: 8.5, code: '17231', description: 'Walking, 5.0 to 5.5 mph, level, firm surface' },
]

const runningBands: SpeedBand[] = [
  { minMph: 2.6, maxMph: 3.7, met: 3.3, code: '12026', description: 'Jogging 2.6 to 3.7 mph' },
  { minMph: 4.0, maxMph: 4.2, met: 6.5, code: '12028', description: 'Running, 4 to 4.2 mph (13 min/mile)' },
  { minMph: 4.3, maxMph: 4.8, met: 7.8, code: '12029', description: 'Running 4.3 to 4.8 mph' },
  { minMph: 5.0, maxMph: 5.2, met: 8.5, code: '12030', description: 'Running, 5.0 to 5.2 mph (12 min/mile)' },
  { minMph: 5.5, maxMph: 5.8, met: 9.0, code: '12045', description: 'Running, 5.5-5.8 mph' },
  { minMph: 6.0, maxMph: 6.3, met: 9.3, code: '12050', description: 'Running, 6-6.3 mph (10 min/mile)' },
  { minMph: 6.7, maxMph: 6.7, met: 10.5, code: '12060', description: 'Running, 6.7 mph (9 min/mile)' },
  { minMph: 7.0, maxMph: 7.0, met: 11.0, code: '12070', description: 'Running, 7 mph (8.5 min/mile)' },
  { minMph: 7.5, maxMph: 7.5, met: 11.8, code: '12080', description: 'Running, 7.5 mph (8 min/mile)' },
  { minMph: 8.0, maxMph: 8.0, met: 12.0, code: '12090', description: 'Running, 8 mph (7.5 min/mile)' },
  { minMph: 8.6, maxMph: 8.6, met: 12.5, code: '12100', description: 'Running, 8.6 mph (7 min/mile)' },
  { minMph: 9.0, maxMph: 9.0, met: 13.0, code: '12110', description: 'Running, 9 mph (6.5 min/mile)' },
  { minMph: 9.3, maxMph: 9.6, met: 14.8, code: '12115', description: 'Running, 9.3 to 9.6 mph' },
  { minMph: 10.0, maxMph: 10.0, met: 14.8, code: '12120', description: 'Running, 10 mph (6 min/mile)' },
  { minMph: 11.0, maxMph: 11.0, met: 16.8, code: '12130', description: 'Running, 11 mph (5.5 min/mile)' },
  { minMph: 12.0, maxMph: 12.0, met: 18.5, code: '12132', description: 'Running, 12 mph (5.0 min/mile)' },
  { minMph: 13.0, maxMph: 13.0, met: 19.8, code: '12134', description: 'Running, 13 mph (4.6 min/mile)' },
  { minMph: 14.0, maxMph: 14.0, met: 23.0, code: '12135', description: 'Running, 14 mph (4.3 min/mile)' },
]

const cyclingBands: SpeedBand[] = [
  { minMph: 5.5, maxMph: 5.5, met: 3.5, code: '01018', description: 'Bicycling, leisure 5.5 mph' },
  { minMph: 9.4, maxMph: 9.4, met: 5.8, code: '01019', description: 'Bicycling, leisure, 9.4 mph' },
  { minMph: 10, maxMph: 11.9, met: 6.8, code: '01020', description: 'Bicycling, 10-11.9 mph, leisure, slow, light effort' },
  { minMph: 12, maxMph: 13.9, met: 8.0, code: '01030', description: 'Bicycling, 12-13.9 mph, leisure, moderate effort' },
  { minMph: 14, maxMph: 15.9, met: 10.0, code: '01040', description: 'Bicycling, 14-15.9 mph, racing or leisure, fast, vigorous effort' },
  { minMph: 16, maxMph: 19, met: 12.0, code: '01050', description: 'Bicycling, 16-19 mph, racing/not drafting or >19 mph drafting, very fast, racing general' },
  { minMph: 20, maxMph: Infinity, met: 16.8, code: '01060', description: 'Bicycling, >20 mph, racing, not drafting' },
]

/** Every activity, in display order. */
export const activities: Activity[] = [
  {
    id: 'walking',
    label: 'Walking',
    kind: 'speed',
    bands: walkingBands,
    withoutDistance: { met: 4.0, code: '17255', description: 'Walking, self-selected speed, indoor track or outdoors, firm surface' },
    climb: { kind: 'onFoot', oxygenMlPerKgPerM: 1.8 },
    carriesLoad: true,
  },
  {
    id: 'jogging',
    label: 'Jogging',
    kind: 'speed',
    bands: runningBands,
    withoutDistance: { met: 7.5, code: '12020', description: 'Jogging, general, self-selected pace' },
    climb: { kind: 'onFoot', oxygenMlPerKgPerM: 0.9 },
    carriesLoad: true,
  },
  {
    id: 'outdoorCycling',
    label: 'Outdoor Cycling',
    kind: 'speed',
    bands: cyclingBands,
    withoutDistance: { met: 7.0, code: '01014', description: 'Bicycling, general' },
    // A typical road or hybrid bike, and a typical gross efficiency for recreational cyclists.
    climb: { kind: 'cycling', bikeKg: 10, efficiency: 0.22 },
    carriesLoad: false,
  },
  {
    // The Compendium has no effort-only entries, so each effort uses the watt entry described with that word.
    id: 'stationaryCycling',
    label: 'Stationary Cycling',
    kind: 'variants',
    defaultVariant: 'moderate',
    variants: [
      { id: 'veryLight', label: 'Very Light Effort', met: 3.5, code: '01210', description: 'Bicycling, stationary, 25-30 watts, very light to light effort' },
      { id: 'light', label: 'Light Effort', met: 4.0, code: '01214', description: 'Bicycling, stationary, 50 watts, light effort' },
      { id: 'moderate', label: 'Moderate Effort', met: 6.0, code: '01220', description: 'Bicycling, stationary, 90-100 watts, moderate to vigorous' },
      { id: 'vigorous', label: 'Vigorous Effort', met: 10.8, code: '01236', description: 'Bicycling, stationary, 200-229 watts, vigorous' },
      { id: 'veryVigorous', label: 'Very Vigorous Effort', met: 12.5, code: '01240', description: 'Bicycling, stationary, 230-250 watts, very vigorous' },
    ],
  },
  {
    id: 'weightLifting',
    label: 'Weight Lifting',
    kind: 'variants',
    editableMet: true,
    variants: [
      { id: 'general', label: 'General (8–15 reps)', met: 3.5, code: '02054', description: 'Resistance (weight) training, multiple exercises, 8-15 reps at varied resistance' },
      { id: 'circuit', label: 'Circuit Training', met: 5.8, code: '02055', description: 'Resistance Training, circuit, reciprocal supersets, peripheral heart action training' },
      { id: 'powerLifting', label: 'Power Lifting', met: 6.0, code: '02050', description: 'Resistance (weight lifting – free weight, nautilus or universal-type), power lifting or body building, vigorous effort' },
      { id: 'bodybuilding', label: 'Bodybuilding', met: 6.0, code: '02050', description: 'Resistance (weight lifting – free weight, nautilus or universal-type), power lifting or body building, vigorous effort' },
      { id: 'bodyweight', label: 'Bodyweight Exercises', met: 3.0, code: '02056', description: 'Body weight resistance exercises (e.g., squat, lunge, push-up, crunch), general' },
    ],
  },
  {
    id: 'swimming',
    label: 'Swimming',
    kind: 'variants',
    variants: [
      { id: 'freestyleSlow', label: 'Freestyle Laps, Slow', met: 5.8, code: '18240', description: 'Swimming laps, freestyle, slow, recreational' },
      { id: 'freestyleFast', label: 'Freestyle Laps, Fast', met: 9.8, code: '18230', description: 'Swimming laps, freestyle, fast, vigorous effort' },
      { id: 'backstroke', label: 'Backstroke', met: 4.8, code: '18255', description: 'Swimming, backstroke, recreational' },
      { id: 'breaststroke', label: 'Breaststroke', met: 5.3, code: '18265', description: 'Swimming breaststroke, recreational' },
      { id: 'butterfly', label: 'Butterfly', met: 13.8, code: '18270', description: 'Swimming, butterfly, general' },
      { id: 'sidestroke', label: 'Sidestroke', met: 7.0, code: '18320', description: 'Swimming, sidestroke, general' },
      { id: 'leisurely', label: 'Leisurely, Not Laps', met: 6.0, code: '18310', description: 'Swimming, leisurely, not lap swimming, general' },
    ],
  },
  {
    id: 'yoga',
    label: 'Yoga',
    kind: 'variants',
    variants: [
      { id: 'hatha', label: 'Hatha', met: 2.3, code: '02150', description: 'Yoga, Hatha' },
      { id: 'vinyasa', label: 'Vinyasa', met: 2.7, code: '02185', description: 'Yoga, Vinyasa' },
      { id: 'power', label: 'Power', met: 4.0, code: '02160', description: 'Yoga, Power' },
      { id: 'hot', label: 'Hot', met: 3.0, code: '02155', description: 'Yoga, Hot' },
      { id: 'sunSalutations', label: 'Sun Salutations (Surya Namaskar)', met: 3.5, code: '02180', description: 'Yoga, Surya Namaskar' },
    ],
  },
  {
    id: 'hiit',
    label: 'HIIT Class',
    kind: 'variants',
    variants: [
      { id: 'moderate', label: 'Moderate Effort', met: 7.0, code: '02210', description: 'High intensity interval exercise, moderate effort' },
      { id: 'vigorous', label: 'Vigorous (Tabata, Burpees)', met: 11.0, code: '02214', description: 'High intensity interval exercise, burpees, mountain climbers, squat jumps, Tabata, vigorous effort' },
      { id: 'cycling', label: 'Cycling HIIT', met: 8.8, code: '01305', description: 'Bicycling, high intensity interval training' },
      { id: 'circuit', label: 'Circuit, Vigorous', met: 7.5, code: '02040', description: 'Circuit training, including kettlebells, some aerobic movement with minimal rest, general, vigorous intensity' },
      { id: 'bootCamp', label: 'Boot Camp', met: 5.0, code: '02008', description: 'Army type obstacle course exercise, boot camp training program' },
    ],
  },
  { id: 'other', label: 'Other', kind: 'custom' },
]

export function findActivity(id: ActivityId): Activity | undefined {
  return activities.find((activity) => activity.id === id)
}

export function findVariant(activity: Activity, variantId: string | undefined): Variant | undefined {
  return activity.kind === 'variants' ? activity.variants.find((variant) => variant.id === variantId) : undefined
}

/** The variant selected before the user picks one. */
export function defaultVariant(activity: VariantActivity): Variant {
  return findVariant(activity, activity.defaultVariant) ?? activity.variants[0]
}

/**
 * The band for a speed. The Compendium's bands have gaps (e.g. none for 3.8 mph running) and limits,
 * so a speed outside every band uses the nearest one.
 */
export function bandForSpeed(bands: SpeedBand[], mph: number): SpeedBand {
  const distance = (band: SpeedBand) => (mph < band.minMph ? band.minMph - mph : mph > band.maxMph ? mph - band.maxMph : 0)
  return bands.reduce((best, band) => (distance(band) < distance(best) ? band : best))
}

/** Speed in km/h, or undefined without a usable distance and duration. */
export function speedKmPerHour(distanceKm: number | undefined, minutes: number): number | undefined {
  if (distanceKm === undefined || !(distanceKm > 0) || !(minutes > 0)) return undefined
  return distanceKm / (minutes / 60)
}

/**
 * The Compendium entry for what the user did: by speed for walking and jogging (or the self-paced
 * entry without a distance), or by the chosen variant (the default one if none is chosen).
 */
export function metSourceFor(
  activity: MetActivity,
  details: { minutes: number; distanceKm?: number; variantId?: string },
): MetSource {
  if (activity.kind === 'variants') return findVariant(activity, details.variantId) ?? defaultVariant(activity)
  const kmPerHour = speedKmPerHour(details.distanceKm, details.minutes)
  return kmPerHour === undefined ? activity.withoutDistance : bandForSpeed(activity.bands, kmPerHour / KM_PER_MI)
}

/**
 * Calories burned by the exercise itself: (MET − 1) × weight in kg × hours.
 * One MET is roughly 1 kcal per kg per hour — what the body burns at rest anyway — so subtracting it
 * leaves only the extra calories the exercise caused, which is what should be added to a day's budget.
 *
 * Weight carried close to the body (`addedKg`, e.g. a weighted vest) costs about the same per kg as body
 * weight, up to roughly 30% of body weight (as in the Pandolf load-carriage equation), so the exercise is
 * costed at body + load while resting stays at body weight: (MET × (body + load) − body) × hours.
 */
export function exerciseCalories(met: number, weightKg: number, minutes: number, addedKg = 0): number {
  return Math.max(met * (weightKg + addedKg) - weightKg, 0) * (minutes / 60)
}

/** Energy per liter of oxygen consumed, the standard ACSM conversion. */
const KCAL_PER_LITER_OXYGEN = 5
const GRAVITY = 9.81
const JOULES_PER_KCAL = 4184

/**
 * Extra calories for climbing `gainM` meters in total (pass body weight plus any weight carried), on top of `exerciseCalories` for the level-ground MET.
 * Descents aren't credited back (as in the ACSM equations): gentle ones save a little, steep ones cost a little.
 * For example, 100 m of climbing at 80 kg adds about 72 cal walking, 36 cal jogging, and 96 cal cycling.
 */
export function climbingCalories(activity: SpeedActivity, weightKg: number, gainM: number): number {
  if (!(gainM > 0)) return 0
  const { climb } = activity
  if (climb.kind === 'onFoot') return (climb.oxygenMlPerKgPerM * weightKg * gainM * KCAL_PER_LITER_OXYGEN) / 1000
  return ((weightKg + climb.bikeKg) * GRAVITY * gainM) / climb.efficiency / JOULES_PER_KCAL
}
