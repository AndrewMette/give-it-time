import {
  elevationUnit,
  formatDistance,
  formatElevation,
  formatSpeed,
  formatWeight,
  fromKg,
  fromKm,
  fromMeters,
  toKg,
  toKm,
  toMeters,
} from './units'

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

describe('distance conversion', () => {
  it('converts miles and kilometers', () => {
    expect(toKm(1, 'mi')).toBeCloseTo(1.609344)
    expect(toKm(5, 'km')).toBe(5)
    expect(fromKm(toKm(3.1, 'mi'), 'mi')).toBeCloseTo(3.1, 10)
  })

  it('formats distances and speeds in the chosen unit', () => {
    expect(formatDistance(5, 'km')).toBe('5 km')
    expect(formatDistance(toKm(3.1, 'mi'), 'mi')).toBe('3.1 mi')
    expect(formatSpeed(toKm(6, 'mi'), 'mi')).toBe('6.0 mph')
    expect(formatSpeed(10, 'km')).toBe('10.0 km/h')
  })
})

describe('elevation', () => {
  it('pairs feet with miles and meters with kilometers', () => {
    expect(elevationUnit('mi')).toBe('ft')
    expect(elevationUnit('km')).toBe('m')
  })

  it('converts feet and meters', () => {
    expect(toMeters(1000, 'mi')).toBeCloseTo(304.8)
    expect(toMeters(100, 'km')).toBe(100)
    expect(fromMeters(toMeters(250, 'mi'), 'mi')).toBeCloseTo(250, 10)
  })

  it('formats whole feet or meters', () => {
    expect(formatElevation(toMeters(250, 'mi'), 'mi')).toBe('250 ft')
    expect(formatElevation(76.4, 'km')).toBe('76 m')
  })
})
