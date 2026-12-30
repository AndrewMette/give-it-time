import { addDays, isIsoDate, todayIso } from '../../dates'
import type { Profile, Sex } from '../../db/db'
import { cmToFeetInches, feetInchesToCm, formatHeight, type DistanceUnit } from '../../units'

/** The profile form's raw inputs. Height uses `feet`/`inches` or `cm`, per the distance unit. */
export interface ProfileValues {
  feet: string
  inches: string
  cm: string
  birthDate: string
  sex: Sex | ''
}

export const MIN_HEIGHT_CM = 50
export const MAX_HEIGHT_CM = 272
export const MAX_AGE_YEARS = 120

export function initialProfileValues(profile?: Profile): ProfileValues {
  if (!profile) return { feet: '', inches: '', cm: '', birthDate: '', sex: '' }
  const { feet, inches } = cmToFeetInches(profile.heightCm)
  return {
    feet: String(feet),
    inches: String(inches),
    cm: String(Math.round(profile.heightCm)),
    birthDate: profile.birthDate,
    sex: profile.sex,
  }
}

/** The height entered, in cm; undefined when nothing (or something that isn't a number) is entered. Blank inches count as 0. */
function heightCm(values: ProfileValues, unit: DistanceUnit): number | undefined {
  if (unit === 'km') {
    const cm = Number(values.cm)
    return values.cm.trim() !== '' && Number.isFinite(cm) ? cm : undefined
  }
  const feet = Number(values.feet)
  const inches = values.inches.trim() === '' ? 0 : Number(values.inches)
  if (values.feet.trim() === '' || !Number.isFinite(feet) || !Number.isFinite(inches) || inches < 0 || inches >= 12) return undefined
  return feetInchesToCm(feet, inches)
}

/** Messages for entered values that aren't valid. Blank fields have none; they just keep the form from saving. */
export function profileErrors(values: ProfileValues, unit: DistanceUnit): { height?: string; birthDate?: string } {
  const errors: { height?: string; birthDate?: string } = {}
  const typedHeight = unit === 'km' ? values.cm.trim() !== '' : values.feet.trim() !== '' || values.inches.trim() !== ''
  const cm = heightCm(values, unit)
  if (typedHeight && (cm === undefined || cm < MIN_HEIGHT_CM || cm > MAX_HEIGHT_CM)) {
    errors.height = `Enter a height between ${formatHeight(MIN_HEIGHT_CM, unit)} and ${formatHeight(MAX_HEIGHT_CM, unit)}.`
  }
  if (values.birthDate !== '') {
    const today = todayIso()
    if (!isIsoDate(values.birthDate) || values.birthDate > today) {
      errors.birthDate = 'Enter a date in the past.'
    } else if (values.birthDate < addDays(today, -Math.round(MAX_AGE_YEARS * 365.25))) {
      errors.birthDate = `Enter a date within the last ${MAX_AGE_YEARS} years.`
    }
  }
  return errors
}

/** The profile to save, or undefined while anything is missing or invalid. */
export function profileFromValues(values: ProfileValues, unit: DistanceUnit): Profile | undefined {
  const cm = heightCm(values, unit)
  const errors = profileErrors(values, unit)
  if (cm === undefined || errors.height || errors.birthDate || values.birthDate === '' || values.sex === '') return undefined
  return { heightCm: cm, birthDate: values.birthDate, sex: values.sex }
}

/** Re-expresses the entered height in another unit (e.g. when the user switches units mid-entry); cleared if it isn't valid yet. */
export function convertHeight(values: ProfileValues, from: DistanceUnit, to: DistanceUnit): ProfileValues {
  if (from === to) return values
  const cm = heightCm(values, from)
  if (cm === undefined) return { ...values, feet: '', inches: '', cm: '' }
  const { feet, inches } = cmToFeetInches(cm)
  return { ...values, feet: String(feet), inches: String(inches), cm: String(Math.round(cm)) }
}
