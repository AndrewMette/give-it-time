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
