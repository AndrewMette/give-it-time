import type { Macro } from '../../db/db'
import { macroDefinitions, type MacroDefinition } from '../../foods/macros'
import type { MacroValues } from './MacroFields'

/** Form values for every macro, from existing grams or blank. */
export function initialMacroValues(grams?: Record<Macro, number>): MacroValues {
  return Object.fromEntries(macroDefinitions.map(({ key }) => [key, grams ? String(grams[key]) : ''])) as MacroValues
}

/** Blank is allowed (it saves as 0); anything else must be a number of at least 0. */
export function isBlankOrNonNegative(value: string): boolean {
  return value.trim() === '' || Number(value) >= 0
}

export function macroValuesValid(values: MacroValues, macros: MacroDefinition[]): boolean {
  return macros.every(({ key }) => isBlankOrNonNegative(values[key]))
}
