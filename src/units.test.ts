import { formatWeight, fromKg, toKg } from './units'

describe('weight conversion', () => {
  it('leaves kilograms unchanged', () => {
    expect(toKg(80, 'kg')).toBe(80)
    expect(fromKg(80, 'kg')).toBe(80)
  })

  it('converts between pounds and kilograms', () => {
    expect(toKg(100, 'lb')).toBeCloseTo(45.359237)
    expect(fromKg(45.359237, 'lb')).toBeCloseTo(100)
  })

  it('round-trips a pound value', () => {
    expect(fromKg(toKg(181.4, 'lb'), 'lb')).toBeCloseTo(181.4, 10)
  })
})

describe('formatWeight', () => {
  it('shows one decimal place in the chosen unit', () => {
    expect(formatWeight(toKg(181.4, 'lb'), 'lb')).toBe('181.4 lb')
    expect(formatWeight(82, 'kg')).toBe('82.0 kg')
  })
})
