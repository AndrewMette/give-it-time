/** Food units with a fixed size, in milliliters (volume, US measures) or grams (weight). */
const sizes: Record<string, { measures: 'volume' | 'weight'; size: number }> = {
  tsp: { measures: 'volume', size: 4.92892159375 },
  tbsp: { measures: 'volume', size: 14.78676478125 },
  'fl oz': { measures: 'volume', size: 29.5735295625 },
  cup: { measures: 'volume', size: 236.5882365 },
  pint: { measures: 'volume', size: 473.176473 },
  quart: { measures: 'volume', size: 946.352946 },
  gallon: { measures: 'volume', size: 3785.411784 },
  ml: { measures: 'volume', size: 1 },
  l: { measures: 'volume', size: 1000 },
  mg: { measures: 'weight', size: 0.001 },
  g: { measures: 'weight', size: 1 },
  kg: { measures: 'weight', size: 1000 },
  oz: { measures: 'weight', size: 28.349523125 },
  lb: { measures: 'weight', size: 453.59237 },
}

/** Other ways of writing a unit (after lowercasing and dropping a plural "s"). "each" is the food itself, like a blank unit. */
const aliases: Record<string, string> = {
  teaspoon: 'tsp',
  tablespoon: 'tbsp',
  tb: 'tbsp',
  tbl: 'tbsp',
  'fluid ounce': 'fl oz',
  floz: 'fl oz',
  pt: 'pint',
  qt: 'quart',
  gal: 'gallon',
  milliliter: 'ml',
  millilitre: 'ml',
  liter: 'l',
  litre: 'l',
  milligram: 'mg',
  gram: 'g',
  gm: 'g',
  kilogram: 'kg',
  ounce: 'oz',
  pound: 'lb',
  each: '',
  ea: '',
}

/** A unit as typed, in a form that matches other ways of writing it, e.g. "Tablespoons" and "tbsp." both give "tbsp". */
function normalize(unit: string): string {
  let text = unit.trim().toLowerCase().replaceAll('.', '').replace(/\s+/g, ' ')
  if (text.length > 2 && text.endsWith('s') && !text.endsWith('ss')) text = text.slice(0, -1)
  return aliases[text] ?? text
}

/**
 * How many `to` make one `from`, e.g. 3 for tbsp → tsp, or 1 for the same unit written differently. Undefined when
 * there's no unambiguous conversion: between volume and weight (it depends on the food), or between units without a
 * fixed size (slice → piece, or the food itself → g).
 */
export function unitConversion(from: string, to: string): number | undefined {
  const a = normalize(from)
  const b = normalize(to)
  if (a === b) return 1
  const fromSize = sizes[a]
  const toSize = sizes[b]
  return fromSize && toSize && fromSize.measures === toSize.measures ? fromSize.size / toSize.size : undefined
}
