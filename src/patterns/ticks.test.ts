import { tickDates } from './ticks'

describe('tickDates', () => {
  it('counts day steps back from the last date', () => {
    expect(tickDates('2026-11-27', '2026-12-26', { days: 7 })).toEqual([
      '2026-11-28',
      '2026-12-05',
      '2026-12-12',
      '2026-12-19',
      '2026-12-26',
    ])
    expect(tickDates('2026-12-01', '2026-12-26', { days: 14 })).toEqual(['2026-12-12', '2026-12-26'])
  })

  it('puts month steps on the 1st, counting back across years from the latest 1st', () => {
    expect(tickDates('2026-07-15', '2026-12-26', { months: 1 })).toEqual([
      '2026-08-01',
      '2026-09-01',
      '2026-10-01',
      '2026-11-01',
      '2026-12-01',
    ])
    expect(tickDates('2025-12-27', '2026-12-26', { months: 2 })).toEqual([
      '2026-02-01',
      '2026-04-01',
      '2026-06-01',
      '2026-08-01',
      '2026-10-01',
      '2026-12-01',
    ])
    expect(tickDates('2025-10-01', '2026-01-20', { months: 1 })).toEqual([
      '2025-10-01',
      '2025-11-01',
      '2025-12-01',
      '2026-01-01',
    ])
  })

  it('labels the last date when no step lands in the span', () => {
    expect(tickDates('2026-12-10', '2026-12-26', { months: 1 })).toEqual(['2026-12-26'])
    expect(tickDates('2026-12-26', '2026-12-26', { days: 7 })).toEqual(['2026-12-26'])
  })
})
