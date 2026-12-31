import { unitConversion } from './servingUnits'

describe('unitConversion', () => {
  it('converts between volumes and between weights', () => {
    expect(unitConversion('tbsp', 'tsp')).toBeCloseTo(3)
    expect(unitConversion('cup', 'tbsp')).toBeCloseTo(16)
    expect(unitConversion('fl oz', 'ml')).toBeCloseTo(29.57)
    expect(unitConversion('lb', 'oz')).toBeCloseTo(16)
    expect(unitConversion('oz', 'g')).toBeCloseTo(28.35)
  })

  it('matches the same unit written differently', () => {
    expect(unitConversion('Tablespoons', 'tbsp.')).toBe(1)
    expect(unitConversion('cups', 'Cup')).toBe(1)
    expect(unitConversion('fluid ounces', 'fl. oz')).toBe(1)
    expect(unitConversion('slices', 'slice')).toBe(1)
    expect(unitConversion('', 'each')).toBe(1)
    expect(unitConversion('teaspoons', 'tbsp')).toBeCloseTo(1 / 3)
  })

  it('has no conversion between volume and weight, or for units without a fixed size', () => {
    expect(unitConversion('cup', 'g')).toBeUndefined()
    expect(unitConversion('fl oz', 'oz')).toBeUndefined()
    expect(unitConversion('slice', 'piece')).toBeUndefined()
    expect(unitConversion('', 'g')).toBeUndefined()
    expect(unitConversion('scoop', 'tbsp')).toBeUndefined()
  })
})
