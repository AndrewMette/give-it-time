/** The exercises a user can log. Stored in log entries by `id`, so never rename an id. */
export type ActivityId = 'walking' | 'jogging' | 'weightLifting' | 'swimming'

export interface Activity {
  id: ActivityId
  label: string
  /** Metabolic equivalent from the 2024 Adult Compendium of Physical Activities (pacompendium.com). */
  met: number
  /** The Compendium entry the MET comes from, for reference. */
  compendium: { code: string; description: string }
}

/** Every activity, in display order. */
export const activities: Activity[] = [
  {
    id: 'walking',
    label: 'Walking',
    met: 3.8,
    compendium: { code: '17190', description: 'Walking, 2.8 to 3.4 mph, level, moderate pace, firm surface' },
  },
  {
    id: 'jogging',
    label: 'Jogging',
    met: 7.5,
    compendium: { code: '12020', description: 'Jogging, general, self-selected pace' },
  },
  {
    id: 'weightLifting',
    label: 'Weight Lifting',
    met: 3.5,
    compendium: { code: '02054', description: 'Resistance (weight) training, multiple exercises, 8-15 reps at varied resistance' },
  },
  {
    id: 'swimming',
    label: 'Swimming',
    met: 5.8,
    compendium: { code: '18240', description: 'Swimming laps, freestyle, slow, recreational' },
  },
]

export function findActivity(id: ActivityId): Activity | undefined {
  return activities.find((activity) => activity.id === id)
}

/**
 * Calories burned by the exercise itself: (MET − 1) × weight in kg × hours.
 * One MET is roughly 1 kcal per kg per hour — what the body burns at rest anyway — so subtracting it
 * leaves only the extra calories the exercise caused, which is what should be added to a day's budget.
 */
export function exerciseCalories(met: number, weightKg: number, minutes: number): number {
  return Math.max(met - 1, 0) * weightKg * (minutes / 60)
}
