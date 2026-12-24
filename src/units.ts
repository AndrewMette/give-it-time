export type WeightUnit = 'lb' | 'kg'

export const KG_PER_LB = 0.45359237

export const weightUnitLabels: Record<WeightUnit, string> = {
  lb: 'Pounds (lb)',
  kg: 'Kilograms (kg)',
}

/** Converts a weight entered in the given unit to kilograms, the unit weights are stored in. */
export function toKg(value: number, unit: WeightUnit): number {
  return unit === 'kg' ? value : value * KG_PER_LB
}

/** Converts a stored weight in kilograms to the given unit for display. */
export function fromKg(kg: number, unit: WeightUnit): number {
  return unit === 'kg' ? kg : kg / KG_PER_LB
}

/** Formats a stored weight for display in the given unit, e.g. "181.4 lb". */
export function formatWeight(weightKg: number, unit: WeightUnit): string {
  return `${fromKg(weightKg, unit).toFixed(1)} ${unit}`
}

export type DistanceUnit = 'mi' | 'km'

export const KM_PER_MI = 1.609344

export const distanceUnitLabels: Record<DistanceUnit, string> = {
  mi: 'Miles (mi)',
  km: 'Kilometers (km)',
}

/** Converts a distance entered in the given unit to kilometers, the unit distances are stored in. */
export function toKm(value: number, unit: DistanceUnit): number {
  return unit === 'km' ? value : value * KM_PER_MI
}

/** Converts a stored distance in kilometers to the given unit for display. */
export function fromKm(km: number, unit: DistanceUnit): number {
  return unit === 'km' ? km : km / KM_PER_MI
}

/** Formats a stored distance in the given unit, e.g. "3.1 mi". */
export function formatDistance(km: number, unit: DistanceUnit): string {
  return `${Math.round(fromKm(km, unit) * 100) / 100} ${unit}`
}

/** Formats a speed in the distance unit per hour, e.g. "6.0 mph" or "9.7 km/h". */
export function formatSpeed(kmPerHour: number, unit: DistanceUnit): string {
  return `${fromKm(kmPerHour, unit).toFixed(1)} ${unit === 'mi' ? 'mph' : 'km/h'}`
}
