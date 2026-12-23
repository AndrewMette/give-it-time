import type { Macro, Settings } from '../db/db'

export interface MacroDefinition {
  key: Macro
  /** e.g. "Protein", for form labels and settings. */
  label: string
}

/** Every macro, in display order. */
export const macroDefinitions: MacroDefinition[] = [
  { key: 'proteinG', label: 'Protein' },
  { key: 'carbsG', label: 'Carbs' },
  { key: 'fatG', label: 'Fat' },
  { key: 'fiberG', label: 'Fiber' },
]

/** The macros the user tracks, in display order. */
export function trackedMacros(settings: Settings): MacroDefinition[] {
  return macroDefinitions.filter((macro) => !settings.untrackedMacros.includes(macro.key))
}
