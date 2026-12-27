import { addDays, ageOn, daysBetween, formatIsoDate, isIsoDate, todayIso, toIsoDate } from './dates'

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

describe('isIsoDate', () => {
  it('accepts real dates and rejects anything else', () => {
    expect(isIsoDate('2024-02-29')).toBe(true)
    expect(isIsoDate('2026-02-29')).toBe(false)
    expect(isIsoDate('2026-13-01')).toBe(false)
    expect(isIsoDate('2026-1-5')).toBe(false)
    expect(isIsoDate('yesterday')).toBe(false)
  })
})

describe('addDays', () => {
  it('moves across month and year boundaries', () => {
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  })

  it('counts calendar days across daylight saving changes', () => {
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09')
    expect(addDays('2026-11-02', -1)).toBe('2026-11-01')
  })
})

describe('daysBetween', () => {
  it('counts calendar days, across months and daylight saving changes', () => {
    expect(daysBetween('2026-12-20', '2026-12-27')).toBe(7)
    expect(daysBetween('2026-12-27', '2026-12-20')).toBe(-7)
    expect(daysBetween('2026-02-28', '2026-03-09')).toBe(9)
    expect(daysBetween('2026-11-01', '2026-11-02')).toBe(1)
  })
})

describe('ageOn', () => {
  it('counts whole years, turning over on the birthday', () => {
    expect(ageOn('1990-05-14', '2026-05-13')).toBe(35)
    expect(ageOn('1990-05-14', '2026-05-14')).toBe(36)
    expect(ageOn('1990-05-14', '2026-12-27')).toBe(36)
  })
})
