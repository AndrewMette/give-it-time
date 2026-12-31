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

describe('PatternsPage', () => {
  it('asks for more weights or food logged until there is something to chart', async () => {
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    // Today's food doesn't count: the day isn't over.
    await logFood(todayIso(), 500)
    renderAppAt('/patterns')
    expect(await screen.findByText(/Record at least two weights/)).toBeInTheDocument()
  })

  it('shows one chart at a time, starting with weight', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    await logFood(daysAgo(3), 2000)
    await logFood(daysAgo(2), 1800)
    await saveExerciseLogEntry({ id: 'walk', date: daysAgo(2), activity: 'other', label: 'Walk', minutes: 0, caloriesBurned: 400, loggedAt: 1 })
    await logFood(todayIso(), 600)
    renderAppAt('/patterns')

    expect(await screen.findByRole('heading', { name: 'Weight (lb)' })).toBeInTheDocument()
    expect(screen.getByLabelText('Weight change')).toHaveTextContent('−2.2 lb since')
    expect(screen.queryByLabelText('Average net calories')).not.toBeInTheDocument()
    expect(document.querySelectorAll('.MuiLineChart-line')).toHaveLength(1)
    expect(document.querySelectorAll('.MuiLineChart-mark')).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Next chart' }))

    expect(screen.getByRole('heading', { name: 'Net calories (7-day avg)' })).toBeInTheDocument()
    // (2000 + 1400) ÷ 2; today is left out.
    expect(screen.getByLabelText('Average net calories')).toHaveTextContent('1700 net cal/day on avg')
    expect(screen.queryByLabelText('Weight change')).not.toBeInTheDocument()
    expect(document.querySelectorAll('.MuiLineChart-line')).toHaveLength(1)
    // The average is a line without marks.
    expect(document.querySelectorAll('.MuiLineChart-mark')).toHaveLength(0)
  })

  it('cycles through weight, net calories and the tracked macros, wrapping at either end', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, untrackedMacros: ['carbsG'] })
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    await logFood(daysAgo(2), 1800)
    renderAppAt('/patterns')

    const title = async () => (await screen.findByRole('heading', { level: 2 })).textContent
    const next = await screen.findByRole('button', { name: 'Next chart' })
    const titles = [await title()]
    for (let n = 0; n < 5; n++) {
      await user.click(next)
      titles.push(await title())
    }
    expect(titles).toEqual([
      'Weight (lb)',
      'Net calories (7-day avg)',
      'Protein (7-day avg, g)',
      'Fat (7-day avg, g)',
      'Fiber (7-day avg, g)',
      'Weight (lb)',
    ])

    await user.click(screen.getByRole('button', { name: 'Previous chart' }))
    expect(await title()).toBe('Fiber (7-day avg, g)')
    await waitFor(async () => expect((await loadSettings()).patternChart).toBe('fiberG'))
  })

  it('charts the weekly average of a macro', async () => {
    await saveSettings({ ...defaultSettings, patternChart: 'proteinG' })
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    await saveFoodLogEntry({ id: 'a', date: daysAgo(3), name: 'a', loggedAt: 1, calories: 500, proteinG: 100, carbsG: 0, fatG: 0, fiberG: 0 })
    await saveFoodLogEntry({ id: 'b', date: daysAgo(2), name: 'b', loggedAt: 1, calories: 500, proteinG: 120.4, carbsG: 0, fatG: 0, fiberG: 0 })
    renderAppAt('/patterns')

    expect(await screen.findByRole('heading', { name: 'Protein (7-day avg, g)' })).toBeInTheDocument()
    expect(screen.getByLabelText('Average protein')).toHaveTextContent('110 g protein/day on avg')
    expect(document.querySelectorAll('.MuiLineChart-line')).toHaveLength(1)
  })

  it('shows the first chart if the saved one is for a macro no longer tracked', async () => {
    await saveSettings({ ...defaultSettings, patternChart: 'fiberG', untrackedMacros: ['fiberG'] })
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    renderAppAt('/patterns')

    expect(await screen.findByRole('heading', { name: 'Weight (lb)' })).toBeInTheDocument()
  })

  it('charts net calories with only one weight', async () => {
    await saveSettings({ ...defaultSettings, patternChart: 'netCalories' })
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    await logFood(daysAgo(1), 2100)
    renderAppAt('/patterns')

    expect(await screen.findByLabelText('Average net calories')).toHaveTextContent('2100 net cal/day on avg')
    expect(screen.queryByText(/Record at least two weights/)).not.toBeInTheDocument()
    // A lone day of calories needs a mark to be seen.
    expect(document.querySelectorAll('.MuiLineChart-mark')).toHaveLength(1)
  })

  it('says when there is no food logged in the range', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    renderAppAt('/patterns')

    await user.click(await screen.findByRole('button', { name: 'Next chart' }))
    expect(screen.getByText('No food logged in this time range.')).toBeInTheDocument()
  })

  it('charts weight and shows the change over the last 3 months by default', async () => {
    await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
    await saveWeightEntry({ date: daysAgo(200), weightKg: 90 })
    await saveWeightEntry({ date: daysAgo(60), weightKg: 85 })
    await saveWeightEntry({ date: daysAgo(30), weightKg: 83.5 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/patterns')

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
    renderAppAt('/patterns')

    // In pounds by default: 8 kg ≈ 17.6 lb lost since the first weigh-in.
    await user.click(await screen.findByRole('button', { name: '1Y' }))
    expect(screen.getByLabelText('Weight change')).toHaveTextContent('−17.6 lb')

    await user.click(screen.getByRole('button', { name: '1M' }))
    expect(screen.getByLabelText('Weight change')).toHaveTextContent('−6.6 lb')
  })

  it('falls back to 3 months if the removed "All" range was saved', async () => {
    await saveSettings({ ...defaultSettings, patternRange: 'all' as never })
    await saveWeightEntry({ date: daysAgo(100), weightKg: 85 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/patterns')

    expect(await screen.findByRole('button', { name: '3M' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.queryByRole('button', { name: 'All' })).not.toBeInTheDocument()
  })

  it('grays out ranges that would show no more than a shorter one', async () => {
    await saveWeightEntry({ date: daysAgo(40), weightKg: 85 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/patterns')

    // 40 days of weights: 3M shows more than 1M, but 6M and 1Y would show the same as 3M.
    expect(await screen.findByRole('button', { name: '1M' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '3M' })).toBeEnabled()
    expect(screen.getByRole('button', { name: '6M' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '1Y' })).toBeDisabled()
  })

  it('uses the longest range a chart has data for, keeping the saved one for charts with more', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, patternRange: '1y' })
    await saveWeightEntry({ date: daysAgo(300), weightKg: 90 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    await logFood(daysAgo(10), 2000)
    renderAppAt('/patterns')

    expect(await screen.findByRole('button', { name: '1Y' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Next chart' }))

    // Only 10 days of food: just 1M.
    expect(screen.getByRole('button', { name: '1M' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '3M' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '1Y' })).toBeDisabled()

    await user.click(screen.getByRole('button', { name: 'Previous chart' }))
    expect(screen.getByRole('button', { name: '1Y' })).toHaveAttribute('aria-pressed', 'true')
    expect((await loadSettings()).patternRange).toBe('1y')
  })

  it('keeps the chosen range after leaving the page', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(100), weightKg: 85 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/patterns')

    await user.click(await screen.findByRole('button', { name: '1M' }))
    await user.click(screen.getByRole('link', { name: 'Journal' }))
    await user.click(await screen.findByRole('link', { name: 'Patterns' }))

    expect(await screen.findByRole('button', { name: '1M' })).toHaveAttribute('aria-pressed', 'true')
    await waitFor(async () => expect((await loadSettings()).patternRange).toBe('1m'))
  })

  it('says so when a range has no weights', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(300), weightKg: 90 })
    await saveWeightEntry({ date: daysAgo(200), weightKg: 85 })
    renderAppAt('/patterns')

    await user.click(await screen.findByRole('button', { name: '1M' }))
    expect(screen.getByText('No weights recorded in this time range.')).toBeInTheDocument()
  })

  describe('weight estimate', () => {
    // Male, 180 cm, 30 this year: at 80 kg, the formula burns 1780 × 1.2 = 2136 cal a day.
    beforeEach(() => saveProfile({ heightCm: 180, birthDate: `${Number(todayIso().slice(0, 4)) - 30}-01-01`, sex: 'male' }))

    it('estimates weight since the last weigh-in, filling unlogged days with the recent average', async () => {
      await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
      await saveWeightEntry({ date: daysAgo(7), weightKg: 80 })
      // 500 under the formula's burn on the five days logged; the last two days weren't logged.
      for (const n of [7, 6, 5, 4, 3]) await logFood(daysAgo(n), 1636)
      renderAppAt('/patterns')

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
      renderAppAt('/patterns')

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
      renderAppAt('/patterns')

      // Half learned (28 of 56 days): (2400 + 2136) ÷ 2.
      expect(await screen.findByLabelText('Daily burn')).toHaveTextContent('2268 cal')
      expect(
        screen.getByText(/^50% from the 28 days you logged in the last 8 weeks \(2400 cal\), the rest from the Mifflin-St Jeor formula \(2136 cal\)/),
      ).toBeInTheDocument()
    })

    it('has nothing to estimate after weighing in today', async () => {
      await saveWeightEntry({ date: todayIso(), weightKg: 80 })
      await logFood(daysAgo(1), 2000)
      renderAppAt('/patterns')

      expect(await screen.findByText('You weighed in today, so there’s nothing to estimate.')).toBeInTheDocument()
      expect(screen.queryByLabelText('Estimated weight')).not.toBeInTheDocument()
      expect(screen.getByLabelText('Daily burn')).toHaveTextContent('2136 cal')
    })

    it('asks for food to be logged before estimating', async () => {
      await saveWeightEntry({ date: daysAgo(3), weightKg: 80 })
      renderAppAt('/patterns')

      expect(await screen.findByText(/to estimate your weight since your last weigh-in/)).toBeInTheDocument()
    })
  })
})
