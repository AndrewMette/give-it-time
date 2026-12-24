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

export const M_PER_FT = 0.3048

/** The setting covers both scales: miles with feet, or kilometers with meters. */
export const distanceUnitLabels: Record<DistanceUnit, string> = {
  mi: 'Miles and feet (mi, ft)',
  km: 'Kilometers and meters (km, m)',
}

export type ElevationUnit = 'ft' | 'm'

/** The unit for heights (e.g. elevation gain) that goes with a distance unit. */
export function elevationUnit(unit: DistanceUnit): ElevationUnit {
  return unit === 'mi' ? 'ft' : 'm'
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

/** Converts a height entered in feet or meters (per the distance unit) to meters, the unit heights are stored in. */
export function toMeters(value: number, unit: DistanceUnit): number {
  return unit === 'km' ? value : value * M_PER_FT
}

/** Converts a stored height in meters to feet or meters (per the distance unit) for display. */
export function fromMeters(meters: number, unit: DistanceUnit): number {
  return unit === 'km' ? meters : meters / M_PER_FT
}

/** Formats a stored height, rounded to whole feet or meters, e.g. "250 ft". */
export function formatElevation(meters: number, unit: DistanceUnit): string {
  return `${Math.round(fromMeters(meters, unit))} ${elevationUnit(unit)}`
}
