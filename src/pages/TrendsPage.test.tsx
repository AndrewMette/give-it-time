import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, todayIso } from '../dates'
import { saveExerciseLogEntry } from '../db/exerciseLog'
import { saveFoodLogEntry } from '../db/foodLog'
import { saveProfile } from '../db/profile'
import { defaultSettings, loadSettings, saveSettings } from '../db/settings'
import { saveWeightEntry } from '../db/weightEntries'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

const daysAgo = (days: number) => addDays(todayIso(), -days)

function logFood(date: string, calories: number) {
  return saveFoodLogEntry({ id: `${date}-${calories}`, date, name: 'Food', loggedAt: 1, calories, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 })
}

describe('TrendsPage', () => {
  it('asks for more weights or food logged until there is something to chart', async () => {
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    // Today's food doesn't count: the day isn't over.
    await logFood(todayIso(), 500)
    renderAppAt('/trends')
    expect(await screen.findByText(/Record at least two weights/)).toBeInTheDocument()
  })

  it('charts net calories for complete days alongside weight', async () => {
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    await logFood(daysAgo(3), 2000)
    await logFood(daysAgo(2), 1800)
    await saveExerciseLogEntry({ id: 'walk', date: daysAgo(2), activity: 'other', label: 'Walk', minutes: 0, caloriesBurned: 400, loggedAt: 1 })
    await logFood(todayIso(), 600)
    renderAppAt('/trends')

    // (2000 + 1400) ÷ 2; today is left out.
    expect(await screen.findByLabelText('Average net calories')).toHaveTextContent('1700 net cal/day on avg')
    expect(screen.getByLabelText('Weight change')).toHaveTextContent('−2.2 lb')
    // Both on one line, separated by a dot.
    expect(screen.getByLabelText('Weight change').parentElement).toHaveTextContent(/^−2\.2 lb since \S+ · 1700 net cal\/day on avg$/)
    expect(screen.getByText('Weight (lb)')).toBeInTheDocument()
    expect(screen.getByText('Net calories (7-day avg)')).toBeInTheDocument()
    expect(document.querySelectorAll('.MuiLineChart-line')).toHaveLength(2)
    // Marks for the two weigh-ins; the calorie average is a line without them.
    expect(document.querySelectorAll('.MuiLineChart-mark')).toHaveLength(2)
  })

  it('lets the user choose which lines to show', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    await logFood(daysAgo(3), 2000)
    await logFood(daysAgo(2), 1800)
    renderAppAt('/trends')

    const weight = await screen.findByRole('button', { name: 'Weight (lb)' })
    const calories = screen.getByRole('button', { name: 'Net calories (7-day avg)' })
    expect(weight).toHaveAttribute('aria-pressed', 'true')
    expect(calories).toHaveAttribute('aria-pressed', 'true')

    await user.click(weight)
    expect(weight).toHaveAttribute('aria-pressed', 'false')
    expect(document.querySelectorAll('.MuiLineChart-line')).toHaveLength(1)
    expect(screen.queryByLabelText('Weight change')).not.toBeInTheDocument()
    expect(screen.getByLabelText('Average net calories')).toBeInTheDocument()
    await waitFor(async () => expect((await loadSettings()).hiddenTrendLines).toEqual(['weight']))

    await user.click(calories)
    expect(screen.getByText('Choose a line above to see the chart.')).toBeInTheDocument()
    expect(document.querySelector('.MuiLineChart-line')).toBeNull()
    await user.click(calories)

    await user.click(weight)
    expect(document.querySelectorAll('.MuiLineChart-line')).toHaveLength(2)
    await waitFor(async () => expect((await loadSettings()).hiddenTrendLines).toEqual([]))
  })

  it('remembers hidden lines', async () => {
    await saveSettings({ ...defaultSettings, hiddenTrendLines: ['netCalories'] })
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    await logFood(daysAgo(2), 1800)
    renderAppAt('/trends')

    expect(await screen.findByRole('button', { name: 'Net calories (7-day avg)' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.queryByLabelText('Average net calories')).not.toBeInTheDocument()
    expect(document.querySelectorAll('.MuiLineChart-line')).toHaveLength(1)
  })

  it('charts net calories with only one weight', async () => {
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    await logFood(daysAgo(1), 2100)
    renderAppAt('/trends')

    expect(await screen.findByLabelText('Average net calories')).toHaveTextContent('2100 net cal/day on avg')
    expect(screen.queryByText(/Record at least two weights/)).not.toBeInTheDocument()
    // One weigh-in and a lone day of calories, each needing a mark to be seen.
    expect(document.querySelectorAll('.MuiLineChart-mark')).toHaveLength(2)
  })

  it('charts weight and shows the change over the last 3 months by default', async () => {
    await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
    await saveWeightEntry({ date: daysAgo(200), weightKg: 90 })
    await saveWeightEntry({ date: daysAgo(60), weightKg: 85 })
    await saveWeightEntry({ date: daysAgo(30), weightKg: 83.5 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/trends')

    expect(await screen.findByRole('button', { name: '3M' })).toHaveAttribute('aria-pressed', 'true')
    const since = new Intl.DateTimeFormat(undefined, { month: '2-digit', day: '2-digit', year: '2-digit' })
    const [year, month, day] = daysAgo(60).split('-').map(Number)
    expect(screen.getByLabelText('Weight change')).toHaveTextContent(`−3.0 kg since ${since.format(new Date(year, month - 1, day))}`)
    expect(document.querySelector('.MuiLineChart-line')).not.toBeNull()
    // One point per weigh-in in the last 3 months; the one from 200 days ago is left out.
    expect(document.querySelectorAll('.MuiLineChart-mark')).toHaveLength(3)
  })

  it('changes the time range', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(200), weightKg: 90 })
    await saveWeightEntry({ date: daysAgo(20), weightKg: 85 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/trends')

    // In pounds by default: 8 kg ≈ 17.6 lb lost since the first weigh-in.
    await user.click(await screen.findByRole('button', { name: '1Y' }))
    expect(screen.getByLabelText('Weight change')).toHaveTextContent('−17.6 lb')

    await user.click(screen.getByRole('button', { name: '1M' }))
    expect(screen.getByLabelText('Weight change')).toHaveTextContent('−6.6 lb')
  })

  it('falls back to 3 months if the removed "All" range was saved', async () => {
    await saveSettings({ ...defaultSettings, trendRange: 'all' as never })
    await saveWeightEntry({ date: daysAgo(20), weightKg: 85 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/trends')

    expect(await screen.findByRole('button', { name: '3M' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: 'All' })).not.toBeInTheDocument()
  })

  it('keeps the chosen range after leaving the page', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(20), weightKg: 85 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/trends')

    await user.click(await screen.findByRole('button', { name: '1M' }))
    await user.click(screen.getByRole('link', { name: 'Calories' }))
    await user.click(await screen.findByRole('link', { name: 'Trends' }))

    expect(await screen.findByRole('button', { name: '1M' })).toHaveAttribute('aria-pressed', 'true')
    await waitFor(async () => expect((await loadSettings()).trendRange).toBe('1m'))
  })

  it('says so when a range has no weights', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(300), weightKg: 90 })
    await saveWeightEntry({ date: daysAgo(200), weightKg: 85 })
    renderAppAt('/trends')

    await user.click(await screen.findByRole('button', { name: '1M' }))
    expect(screen.getByText('Nothing recorded in this time range.')).toBeInTheDocument()
  })

  describe('weight estimate', () => {
    // Male, 180 cm, 30 this year: at 80 kg, the formula burns 1780 × 1.2 = 2136 cal a day.
    beforeEach(() => saveProfile({ heightCm: 180, birthDate: `${Number(todayIso().slice(0, 4)) - 30}-01-01`, sex: 'male' }))

    it('estimates weight since the last weigh-in, filling unlogged days with the recent average', async () => {
      await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
      await saveWeightEntry({ date: daysAgo(7), weightKg: 80 })
      // 500 under the formula's burn on the five days logged; the last two days weren't logged.
      for (const n of [7, 6, 5, 4, 3]) await logFood(daysAgo(n), 1636)
      renderAppAt('/trends')

      // 7 days × 500 = 3500 cal ≈ 0.45 kg.
      expect(await screen.findByLabelText('Estimated weight')).toHaveTextContent('79.5 kg')
      expect(screen.getByText(/^−0\.5 kg since 80\.0 kg on/)).toBeInTheDocument()
      expect(screen.getByText('7 days since then: 5 logged, 2 assumed to match your recent average.')).toBeInTheDocument()
      expect(screen.getByLabelText('Daily burn')).toHaveTextContent('2136 cal')
      expect(screen.getByText(/^From the Mifflin-St Jeor formula/)).toBeInTheDocument()
    })

    it('keeps exercise logged on a day without food, assuming the usual amount was eaten', async () => {
      await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
      await saveWeightEntry({ date: daysAgo(7), weightKg: 80 })
      for (const n of [7, 6, 5, 4, 3]) await logFood(daysAgo(n), 1636)
      await saveExerciseLogEntry({ id: 'run', date: daysAgo(2), activity: 'other', label: 'Run', minutes: 0, caloriesBurned: 400, loggedAt: 1 })
      renderAppAt('/trends')

      expect(
        await screen.findByText(
          '7 days since then: 5 logged, 1 with only exercise logged (average eating assumed), 1 assumed to match your recent average.',
        ),
      ).toBeInTheDocument()
      // 5 days 500 under, the run's day 900 under, and the last day at the average of those: about 3967 cal.
      expect(screen.getByText(/^−0\.5 kg since 80\.0 kg on/)).toBeInTheDocument()
    })

    it('blends in what it learns once there are a few weeks of data', async () => {
      await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
      // Steady at 80 kg for four weeks on 2400 a day: the learned burn is 2400.
      for (const n of [28, 21, 14, 7, 1]) await saveWeightEntry({ date: daysAgo(n), weightKg: 80 })
      for (let n = 1; n <= 28; n++) await logFood(daysAgo(n), 2400)
      renderAppAt('/trends')

      // Half learned (28 of 56 days): (2400 + 2136) ÷ 2.
      expect(await screen.findByLabelText('Daily burn')).toHaveTextContent('2268 cal')
      expect(
        screen.getByText(/^50% from the 28 days you logged in the last 8 weeks \(2400 cal\), the rest from the Mifflin-St Jeor formula \(2136 cal\)/),
      ).toBeInTheDocument()
    })

    it('has nothing to estimate after weighing in today', async () => {
      await saveWeightEntry({ date: todayIso(), weightKg: 80 })
      await logFood(daysAgo(1), 2000)
      renderAppAt('/trends')

      expect(await screen.findByText('You weighed in today, so there’s nothing to estimate.')).toBeInTheDocument()
      expect(screen.queryByLabelText('Estimated weight')).not.toBeInTheDocument()
      expect(screen.getByLabelText('Daily burn')).toHaveTextContent('2136 cal')
    })

    it('asks for food to be logged before estimating', async () => {
      await saveWeightEntry({ date: daysAgo(3), weightKg: 80 })
      renderAppAt('/trends')

      expect(await screen.findByText(/to estimate your weight since your last weigh-in/)).toBeInTheDocument()
    })
  })
})
