import { rollingAverage } from './rollingAverage'

describe('rollingAverage', () => {
  it('averages the logged days in each trailing window, filling in days between', () => {
    expect(
      rollingAverage(
        [
          { date: '2026-12-01', value: 2000 },
          { date: '2026-12-02', value: 1000 },
          { date: '2026-12-04', value: 3000 },
        ],
        3,
      ),
    ).toEqual([
      { date: '2026-12-01', value: 2000 },
      { date: '2026-12-02', value: 1500 },
      // 12-03 isn't logged: the average of 12-01 and 12-02.
      { date: '2026-12-03', value: 1500 },
      // 12-01 has left the window.
      { date: '2026-12-04', value: 2000 },
    ])
  })

  it('leaves out days whose window has nothing logged', () => {
    const averages = rollingAverage(
      [
        { date: '2026-12-01', value: 2000 },
        { date: '2026-12-10', value: 1800 },
      ],
      7,
    )
    expect(averages.map((day) => day.date)).not.toContain('2026-12-08')
    expect(averages.at(-1)).toEqual({ date: '2026-12-10', value: 1800 })
    expect(averages).toHaveLength(8)
  })

  it('returns nothing for no values', () => {
    expect(rollingAverage([], 7)).toEqual([])
  })
})
