import { formatIsoDate, todayIso, toIsoDate } from './dates'

describe('toIsoDate', () => {
  it('uses the local calendar date, even late in the evening', () => {
    expect(toIsoDate(new Date(2026, 11, 22, 23, 59))).toBe('2026-12-22')
  })

  it('zero-pads the month and day', () => {
    expect(toIsoDate(new Date(2026, 0, 5))).toBe('2026-01-05')
  })
})

describe('todayIso', () => {
  afterEach(() => jest.useRealTimers())

  it("returns the current local date", () => {
    jest.useFakeTimers({ now: new Date(2026, 6, 4, 8, 30) })
    expect(todayIso()).toBe('2026-07-04')
  })
})

describe('formatIsoDate', () => {
  it('formats the same calendar day it was given', () => {
    const formatted = formatIsoDate('2026-12-22')
    expect(formatted).toMatch(/22/)
    expect(formatted).toMatch(/2026/)
    expect(formatted).not.toMatch(/21/)
  })
})
