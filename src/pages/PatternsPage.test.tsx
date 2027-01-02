import { screen, waitFor, within } from '@testing-library/react'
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

/** A chart's heading, toggles, summary and chart, with its drawn lines and point marks. */
async function section(title: string) {
  const element = await screen.findByRole('region', { name: title })
  return Object.assign(within(element), {
    lines: () => element.querySelectorAll('.MuiLineChart-line'),
    marks: () => element.querySelectorAll('.MuiLineChart-mark'),
  })
}

describe('PatternsPage', () => {
  it('asks for more weights or food logged until there is something to chart', async () => {
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    // Today's food doesn't count: the day isn't over.
    await logFood(todayIso(), 500)
    renderAppAt('/patterns')
    expect(await screen.findByText(/Record at least two weights/)).toBeInTheDocument()
  })

  it('charts weight and net calories together', async () => {
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    await logFood(daysAgo(3), 2000)
    await logFood(daysAgo(2), 1800)
    await saveExerciseLogEntry({ id: 'walk', date: daysAgo(2), activity: 'other', label: 'Walk', minutes: 0, caloriesBurned: 400, loggedAt: 1 })
    await logFood(todayIso(), 600)
    renderAppAt('/patterns')

    const chart = await section('Weight and net calories')
    expect(chart.getByLabelText('Weight change')).toHaveTextContent('−2.2 lb since')
    // (2000 + 1400) ÷ 2; today is left out.
    expect(chart.getByLabelText('Average net calories')).toHaveTextContent('1700 net cal/day')
    expect(chart.lines()).toHaveLength(2)
    // Lines without marks, for the weigh-ins as for the average.
    expect(chart.marks()).toHaveLength(0)
  })

  it('hides and shows lines, remembering the choice', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    await logFood(daysAgo(2), 1800)
    renderAppAt('/patterns')

    const chart = await section('Weight and net calories')
    const calories = chart.getByRole('button', { name: 'Net calories (7-day avg)' })
    expect(calories).toHaveAttribute('aria-pressed', 'true')
    await user.click(calories)

    expect(calories).toHaveAttribute('aria-pressed', 'false')
    expect(chart.lines()).toHaveLength(1)
    expect(chart.queryByLabelText('Average net calories')).not.toBeInTheDocument()
    expect(chart.getByLabelText('Weight change')).toBeInTheDocument()
    await waitFor(async () => expect((await loadSettings()).hiddenPatternLines).toEqual(['netCalories']))

    await user.click(chart.getByRole('button', { name: 'Weight (lb)' }))
    expect(chart.getByText('Choose a line above to see the chart.')).toBeInTheDocument()

    await user.click(calories)
    expect(chart.lines()).toHaveLength(1)
    expect(chart.getByLabelText('Average net calories')).toBeInTheDocument()
    await waitFor(async () => expect((await loadSettings()).hiddenPatternLines).toEqual(['weight']))
  })

  it('cycles between the two charts, wrapping at either end, and remembers the one shown', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    await logFood(daysAgo(2), 1800)
    renderAppAt('/patterns')

    await section('Weight and net calories')
    await user.click(screen.getByRole('button', { name: 'Next chart' }))
    expect(await section('Macros (7-day avg, g)')).toBeTruthy()
    expect(screen.queryByRole('region', { name: 'Weight and net calories' })).not.toBeInTheDocument()
    await waitFor(async () => expect((await loadSettings()).patternChart).toBe('macros'))

    await user.click(screen.getByRole('button', { name: 'Next chart' }))
    await section('Weight and net calories')
    await user.click(screen.getByRole('button', { name: 'Previous chart' }))
    await section('Macros (7-day avg, g)')
  })

  it('charts the weekly average of every tracked macro together', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, patternChart: 'macros', untrackedMacros: ['carbsG'] })
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    await saveFoodLogEntry({ id: 'a', date: daysAgo(3), name: 'a', loggedAt: 1, calories: 500, proteinG: 100, carbsG: 50, fatG: 20, fiberG: 10 })
    await saveFoodLogEntry({ id: 'b', date: daysAgo(2), name: 'b', loggedAt: 1, calories: 500, proteinG: 120.4, carbsG: 50, fatG: 30, fiberG: 20 })
    renderAppAt('/patterns')

    const chart = await section('Macros (7-day avg, g)')
    const toggles = within(chart.getByRole('group', { name: 'Lines shown on Macros (7-day avg, g)' }))
    expect(toggles.getAllByRole('button').map((chip) => chip.textContent)).toEqual(['Protein', 'Fat', 'Fiber'])
    expect(chart.lines()).toHaveLength(3)
    expect(chart.getByLabelText('Average protein')).toHaveTextContent('110 g protein/day')
    expect(chart.getByLabelText('Average fat')).toHaveTextContent('25 g fat/day')

    await user.click(toggles.getByRole('button', { name: 'Fat' }))
    expect(chart.lines()).toHaveLength(2)
    expect(chart.queryByLabelText('Average fat')).not.toBeInTheDocument()
    await waitFor(async () => expect((await loadSettings()).hiddenPatternLines).toEqual(['fatG']))
  })

  it('shows a lone tracked macro, whose key can\'t be toggled', async () => {
    // Hidden back when other macros were tracked too.
    await saveSettings({ ...defaultSettings, patternChart: 'macros', untrackedMacros: ['carbsG', 'fatG', 'fiberG'], hiddenPatternLines: ['proteinG'] })
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    await saveFoodLogEntry({ id: 'a', date: daysAgo(2), name: 'a', loggedAt: 1, calories: 500, proteinG: 100, carbsG: 0, fatG: 0, fiberG: 0 })
    renderAppAt('/patterns')

    const chart = await section('Macros (7-day avg, g)')
    const key = within(chart.getByRole('group', { name: 'Key for Macros (7-day avg, g)' }))
    expect(key.getByText('Protein')).toBeInTheDocument()
    expect(key.queryByRole('button')).not.toBeInTheDocument()
    expect(chart.lines()).toHaveLength(1)
    expect(chart.getByLabelText('Average protein')).toHaveTextContent('100 g protein/day')
  })

  it('has no macro chart or arrows when no macros are tracked', async () => {
    // A saved macro chart falls back to the first.
    await saveSettings({ ...defaultSettings, patternChart: 'macros', untrackedMacros: ['proteinG', 'carbsG', 'fatG', 'fiberG'] })
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    renderAppAt('/patterns')

    await section('Weight and net calories')
    expect(screen.queryByRole('button', { name: 'Next chart' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Previous chart' })).not.toBeInTheDocument()
  })

  it('charts net calories with only one weight', async () => {
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    await logFood(daysAgo(1), 2100)
    renderAppAt('/patterns')

    const chart = await section('Weight and net calories')
    expect(chart.getByLabelText('Average net calories')).toHaveTextContent('2100 net cal/day')
    expect(screen.queryByText(/Record at least two weights/)).not.toBeInTheDocument()
    // The lone weigh-in and the lone day of calories each need a mark to be seen.
    expect(chart.marks()).toHaveLength(2)
  })

  it('says when there is no food logged in the range', async () => {
    await saveSettings({ ...defaultSettings, patternChart: 'macros' })
    await saveWeightEntry({ date: daysAgo(10), weightKg: 80 })
    await saveWeightEntry({ date: todayIso(), weightKg: 79 })
    renderAppAt('/patterns')

    const macroChart = await section('Macros (7-day avg, g)')
    expect(macroChart.getByText('No food logged in this time range.')).toBeInTheDocument()
  })

  it('charts weight and shows the change over the last 3 months by default', async () => {
    await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
    await saveWeightEntry({ date: daysAgo(200), weightKg: 90 })
    await saveWeightEntry({ date: daysAgo(60), weightKg: 85 })
    await saveWeightEntry({ date: daysAgo(30), weightKg: 83.5 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    renderAppAt('/patterns')

    expect(await screen.findByRole('button', { name: '3M' })).toHaveAttribute('aria-pressed', 'true')
    const since = new Intl.DateTimeFormat(undefined, { month: '2-digit', day: '2-digit' })
    const [year, month, day] = daysAgo(60).split('-').map(Number)
    expect(screen.getByLabelText('Weight change')).toHaveTextContent(`−3.0 kg since ${since.format(new Date(year, month - 1, day))}`)
    // A point per weigh-in in the last 3 months, with no marks. The one from 200 days ago is left out, but the line
    // starts at the range's edge from a weight estimated between it and the next.
    const points = document.querySelector('.MuiLineChart-line')!.getAttribute('d')!.split(/[ML]/).filter(Boolean)
    expect(points).toHaveLength(4)
    expect(document.querySelectorAll('.MuiLineChart-mark')).toHaveLength(0)
  })

  it('starts the weight line at the edge of a range that begins between weigh-ins', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(35), weightKg: 80 })
    await saveWeightEntry({ date: daysAgo(25), weightKg: 79 })
    await saveWeightEntry({ date: daysAgo(10), weightKg: 78 })
    renderAppAt('/patterns')
    await user.click(await screen.findByRole('button', { name: '1M' }))

    const chart = await section('Weight and net calories')
    // The change is from the first real weigh-in in the range, not the estimate.
    expect(chart.getByLabelText('Weight change')).toHaveTextContent('−2.2 lb since')
    const points = chart.lines()[0].getAttribute('d')!.split(/[ML]/).filter(Boolean)
    // An estimated point where the range starts, then the two weigh-ins.
    expect(points).toHaveLength(3)

    // A range that reaches back to the first weigh-in has nothing to estimate.
    await user.click(screen.getByRole('button', { name: '3M' }))
    expect(chart.lines()[0].getAttribute('d')!.split(/[ML]/).filter(Boolean)).toHaveLength(3)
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

  it('uses the longest range the chart\'s shown lines have data for, keeping the saved one', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, patternRange: '1y' })
    await saveWeightEntry({ date: daysAgo(300), weightKg: 90 })
    await saveWeightEntry({ date: todayIso(), weightKg: 82 })
    await logFood(daysAgo(10), 2000)
    renderAppAt('/patterns')

    expect(await screen.findByRole('button', { name: '1Y' })).toHaveAttribute('aria-pressed', 'true')
    const chart = await section('Weight and net calories')
    await user.click(chart.getByRole('button', { name: 'Weight (lb)' }))

    // Without weight, only 10 days of food are shown: just 1M.
    expect(screen.getByRole('button', { name: '1M' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '3M' })).toBeDisabled()
    expect(screen.getByRole('button', { name: '1Y' })).toBeDisabled()

    await user.click(chart.getByRole('button', { name: 'Weight (lb)' }))
    expect(screen.getByRole('button', { name: '1Y' })).toHaveAttribute('aria-pressed', 'true')

    // The macro chart has only the 10 days of food too.
    await user.click(screen.getByRole('button', { name: 'Next chart' }))
    expect(screen.getByRole('button', { name: '1M' })).toHaveAttribute('aria-pressed', 'true')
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

  it('says so when a range has nothing recorded', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: daysAgo(300), weightKg: 90 })
    await saveWeightEntry({ date: daysAgo(200), weightKg: 85 })
    renderAppAt('/patterns')

    await user.click(await screen.findByRole('button', { name: '1M' }))
    expect((await section('Weight and net calories')).getByText('Nothing recorded in this time range.')).toBeInTheDocument()
  })

  describe('weight estimate', () => {
    // Male, 180 cm, 30 this year: at 80 kg, the formula burns 1780 × 1.2 = 2136 cal a day.
    beforeEach(() => saveProfile({ heightCm: 180, birthDate: `${Number(todayIso().slice(0, 4)) - 30}-01-01`, sex: 'male' }))

    it('estimates weight since the last weigh-in, filling unlogged days with the recent average', async () => {
      await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
      await saveWeightEntry({ date: daysAgo(7), weightKg: 80 })
      // 500 under the formula's burn on the five days logged; the last two days weren't logged.
      for (const n of [7, 6, 5, 4, 3]) await logFood(daysAgo(n), 1636)
      renderAppAt('/patterns')

      // 7 days × 500 = 3500 cal ≈ 0.45 kg.
      expect(await screen.findByLabelText('Estimated weight')).toHaveTextContent('79.5 kg')
      expect(screen.getByText(/^−0\.5 kg since your 80\.0 kg weigh-in on/)).toBeInTheDocument()
      expect(screen.getByText('7 days since then: 5 logged, 2 assumed to match your recent average.')).toBeInTheDocument()
      expect(screen.getByLabelText('Calories used a day')).toHaveTextContent('2136 cal')
      expect(screen.getByText(/^From the Mifflin-St Jeor formula/)).toBeInTheDocument()
    })

    it('keeps exercise logged on a day without food, assuming the usual amount was eaten', async () => {
      await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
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
      expect(screen.getByText(/^−0\.5 kg since your 80\.0 kg weigh-in on/)).toBeInTheDocument()
    })

    it('blends in what it learns once there are a few weeks of data', async () => {
      await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
      // Steady at 80 kg for four weeks on 2400 a day: the learned burn is 2400.
      for (const n of [28, 21, 14, 7, 1]) await saveWeightEntry({ date: daysAgo(n), weightKg: 80 })
      for (let n = 1; n <= 28; n++) await logFood(daysAgo(n), 2400)
      renderAppAt('/patterns')

      // Half learned (28 of 56 days): (2400 + 2136) ÷ 2.
      expect(await screen.findByLabelText('Calories used a day')).toHaveTextContent('2268 cal')
      expect(
        screen.getByText(/^50% from the 28 days you logged in the last 8 weeks \(2400 cal\), the rest from the Mifflin-St Jeor formula \(2136 cal\)/),
      ).toBeInTheDocument()
    })

    it('has nothing to estimate after weighing in today', async () => {
      await saveWeightEntry({ date: todayIso(), weightKg: 80 })
      await logFood(daysAgo(1), 2000)
      renderAppAt('/patterns')

      expect(await screen.findByText('You already weighed in today, so there’s nothing to estimate.')).toBeInTheDocument()
      expect(screen.queryByLabelText('Estimated weight')).not.toBeInTheDocument()
      expect(screen.getByLabelText('Calories used a day')).toHaveTextContent('2136 cal')
    })

    it('asks for food to be logged before estimating', async () => {
      await saveWeightEntry({ date: daysAgo(3), weightKg: 80 })
      renderAppAt('/patterns')

      expect(await screen.findByText(/to estimate your weight since your last weigh-in/)).toBeInTheDocument()
    })
  })
})
