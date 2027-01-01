import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, todayIso } from '../dates'
import { listExerciseLogEntries, saveExerciseLogEntry } from '../db/exerciseLog'
import { defaultSettings, saveSettings } from '../db/settings'
import { saveWeightEntry } from '../db/weightEntries'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

/**
 * Waits for the row itself, not just the list, which may already be showing other entries. Pass `text` to wait
 * until the row shows it too, for a row that was already there before a change (the list reloads after saving).
 */
async function entryRow(name: string, text?: string) {
  return waitFor(() => {
    const row = within(screen.getByRole('list', { name: 'Exercises done' }))
      .getAllByRole('listitem')
      .find((item) => within(item).queryByText(name, { exact: true }))
    if (!row) throw new Error(`No row for ${name}`)
    if (text !== undefined) expect(row).toHaveTextContent(text)
    return row
  })
}

async function chooseExercise(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole('combobox', { name: 'Exercise' }))
  await user.click(await screen.findByRole('option', { name }))
}

describe('ActivityPage', () => {
  it('offers every exercise', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await user.click(await screen.findByRole('combobox', { name: 'Exercise' }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Walking',
      'Jogging',
      'Outdoor Cycling',
      'Stationary Cycling',
      'Weight Lifting',
      'Swimming',
      'Yoga',
      'HIIT Class',
      'Other',
    ])
  })

  it('logs an exercise using the latest weight and the MET value', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
    await saveWeightEntry({ date: addDays(todayIso(), -3), weightKg: 80 })
    renderAppAt('/activity')

    await chooseExercise(user, 'Jogging')
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '30')
    // No distance, so jogging's self-paced entry: (7.5 MET − 1) × 80 kg × 0.5 h
    expect(screen.getByLabelText('Estimate')).toHaveTextContent('About 260 cal burned at 80.0 kg7.5 MET · Jogging, general, self-selected pace')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    expect(await entryRow('Jogging')).toHaveTextContent('30 min · 260 cal')
    expect(screen.getByLabelText('Calories burned')).toHaveTextContent('260 cal')
    expect(screen.getByRole('spinbutton', { name: /Minutes/ })).toHaveValue(null)
    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved).toMatchObject({ activity: 'jogging', minutes: 30, met: 7.5, compendiumCode: '12020', weightKg: 80 })
    expect(saved.distanceKm).toBeUndefined()
    expect(saved.caloriesBurned).toBeCloseTo(260)
  })

  it('logs a forgotten exercise on a past day with the weight from that time', async () => {
    const user = userEvent.setup()
    const yesterday = addDays(todayIso(), -1)
    await saveWeightEntry({ date: addDays(todayIso(), -10), weightKg: 90 })
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    const { router } = renderAppAt('/activity')

    await user.click(await screen.findByRole('button', { name: 'Previous day' }))
    expect(router.state.location.search).toBe(`?date=${yesterday}`)
    expect(await screen.findByText('No exercise logged for this day.')).toBeInTheDocument()

    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '60')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    // Self-paced walking (4.0 MET) for an hour at yesterday's 90 kg, not today's 80 kg: 3 × 90
    expect(await entryRow('Walking')).toHaveTextContent('60 min · 270 cal')
    expect(await listExerciseLogEntries(todayIso())).toEqual([])
    expect(await listExerciseLogEntries(yesterday)).toHaveLength(1)
  })

  it('works out speed from distance to pick the MET for jogging', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await chooseExercise(user, 'Jogging')
    expect(screen.queryByRole('combobox', { name: 'Type' })).not.toBeInTheDocument()
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '30')
    await user.type(screen.getByRole('spinbutton', { name: 'Distance' }), '3.1')
    expect(screen.getByText('6.2 mph average')).toBeInTheDocument()
    // 6.2 mph is Compendium 12050 (9.3 MET): 8.3 × 80 × 0.5
    expect(screen.getByLabelText('Estimate')).toHaveTextContent('About 332 cal')
    expect(screen.getByLabelText('Estimate')).toHaveTextContent('9.3 MET · Running, 6-6.3 mph (10 min/mile)')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    expect(await entryRow('Jogging')).toHaveTextContent('30 min · 3.1 mi · 6.2 mph · 332 cal')
    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved).toMatchObject({ met: 9.3, compendiumCode: '12050' })
    expect(saved.distanceKm).toBeCloseTo(4.989, 3)
  })

  it('takes distance in kilometers when that is the chosen unit', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await user.type(await screen.findByRole('spinbutton', { name: /Minutes/ }), '60')
    await user.type(screen.getByRole('spinbutton', { name: 'Distance' }), '5')
    // 5 km/h is 3.1 mph: walking 17190 (3.8 MET)
    expect(screen.getByText('5.0 km/h average')).toBeInTheDocument()
    expect(screen.getByLabelText('Estimate')).toHaveTextContent('3.8 MET')
  })

  it('adds the cost of climbing from elevation gain in feet', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await user.type(await screen.findByRole('spinbutton', { name: /Minutes/ }), '60')
    await user.type(screen.getByRole('spinbutton', { name: 'Distance' }), '3')
    await user.type(screen.getByRole('spinbutton', { name: 'Elevation gain' }), '500')
    // Level walking at 3.0 mph is 17190 (3.8 MET): 2.8 × 80 × 1 = 224, plus 500 ft (152.4 m) × 80 kg × 0.009 = 110
    const estimate = screen.getByLabelText('Estimate')
    expect(estimate).toHaveTextContent('About 334 cal')
    expect(estimate).toHaveTextContent('Includes 110 cal for 500 ft of climbing')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    expect(await entryRow('Walking')).toHaveTextContent('60 min · 3 mi · 3.0 mph · 500 ft climb · 334 cal')
    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved.elevationGainM).toBeCloseTo(152.4)
    expect(saved.climbingCalories).toBeCloseTo(109.7, 1)
    expect(saved.caloriesBurned).toBeCloseTo(333.7, 1)
    expect(screen.getByRole('spinbutton', { name: 'Elevation gain' })).toHaveValue(null)
  })

  it('takes elevation gain in meters with kilometers, and leaves it out when blank', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await chooseExercise(user, 'Outdoor Cycling')
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '60')
    await user.type(screen.getByRole('spinbutton', { name: 'Elevation gain' }), '100')
    expect(screen.getByLabelText('Estimate')).toHaveTextContent('Includes 96 cal for 100 m of climbing')
    await user.clear(screen.getByRole('spinbutton', { name: 'Elevation gain' }))
    expect(screen.getByLabelText('Estimate')).not.toHaveTextContent('climbing')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved).not.toHaveProperty('elevationGainM')
    expect(saved).not.toHaveProperty('climbingCalories')
  })

  it("doesn't ask for added weight unless it's turned on in Settings", async () => {
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    expect(await screen.findByRole('spinbutton', { name: /Minutes/ })).toBeInTheDocument()
    expect(screen.queryByRole('spinbutton', { name: 'Added weight' })).not.toBeInTheDocument()
  })

  it('counts weight carried on walks and jogs, but not rides', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, showAddedWeight: true })
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await user.type(await screen.findByRole('spinbutton', { name: /Minutes/ }), '60')
    await user.type(screen.getByRole('spinbutton', { name: 'Distance' }), '3')
    await user.type(screen.getByRole('spinbutton', { name: 'Added weight' }), '20')
    // 3.0 mph is 17190 (3.8 MET); 20 lb is 9.07 kg: (3.8 × 89.07 − 80) × 1 h
    expect(screen.getByLabelText('Estimate')).toHaveTextContent('About 258 cal burned at 176.4 lb + 20 lb carried')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    expect(await entryRow('Walking')).toHaveTextContent('60 min · 3 mi · 3.0 mph · 20 lb carried · 258 cal')
    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved.addedWeightKg).toBeCloseTo(9.072, 3)
    // Kept for the next exercise, since it's usually the same vest.
    expect(screen.getByRole('spinbutton', { name: 'Added weight' })).toHaveValue(20)

    await chooseExercise(user, 'Jogging')
    expect(screen.getByRole('spinbutton', { name: 'Added weight' })).toBeInTheDocument()
    await chooseExercise(user, 'Outdoor Cycling')
    expect(screen.queryByRole('spinbutton', { name: 'Added weight' })).not.toBeInTheDocument()
  })

  it('suggests the weight carried last time, and saves none when cleared', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, showAddedWeight: true, unitSystem: 'metric' })
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    await saveExerciseLogEntry({
      id: 'old',
      date: addDays(todayIso(), -1),
      activity: 'walking',
      minutes: 60,
      addedWeightKg: 9,
      met: 4,
      compendiumCode: '17255',
      weightKg: 80,
      caloriesBurned: 276,
      loggedAt: 1,
    })
    renderAppAt('/activity')

    const field = await screen.findByRole('spinbutton', { name: 'Added weight' })
    await waitFor(() => expect(field).toHaveValue(9))
    await user.clear(field)
    await user.type(field, '30')
    expect(screen.getByText('Heavier than about 30% of your weight, so the estimate may be low.')).toBeInTheDocument()
    await user.clear(field)
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '30')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    expect(await entryRow('Walking')).not.toHaveTextContent('carried')
    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved).not.toHaveProperty('addedWeightKg')
  })

  it('starts on the exercise and type logged most recently, on any day', async () => {
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    const logged = { minutes: 30, met: 6, compendiumCode: '02050', weightKg: 80, caloriesBurned: 150 }
    await saveExerciseLogEntry({ ...logged, id: 'lifting', date: addDays(todayIso(), -2), activity: 'weightLifting', variant: 'powerLifting', loggedAt: 2 })
    // Logged earlier, though for a later day.
    await saveExerciseLogEntry({ ...logged, id: 'yoga', date: addDays(todayIso(), -1), activity: 'yoga', variant: 'hatha', loggedAt: 1 })
    renderAppAt('/activity')

    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Exercise' })).toHaveTextContent('Weight Lifting'))
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveTextContent('Power Lifting')
  })

  it('starts on walking before anything is logged', async () => {
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')
    expect(await screen.findByRole('combobox', { name: 'Exercise' })).toHaveTextContent('Walking')
  })

  it('asks for the type of weight lifting and uses its MET', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await chooseExercise(user, 'Weight Lifting')
    expect(screen.queryByRole('spinbutton', { name: 'Distance' })).not.toBeInTheDocument()
    expect(screen.queryByRole('spinbutton', { name: 'Elevation gain' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'Type' }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(
      expect.arrayContaining(['Circuit Training', 'Power Lifting', 'Bodybuilding']),
    )
    await user.click(screen.getByRole('option', { name: 'Power Lifting' }))
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '45')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    // 6.0 MET: 5 × 80 × 0.75
    expect(await entryRow('Weight Lifting')).toHaveTextContent('Power Lifting · 45 min · 300 cal')
    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved).toMatchObject({ activity: 'weightLifting', variant: 'powerLifting', met: 6, compendiumCode: '02050' })
  })

  it('suggests weight lifting’s MET for the type, which can be changed before saving', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await chooseExercise(user, 'Weight Lifting')
    const metField = screen.getByRole('spinbutton', { name: 'MET' })
    expect(metField).toHaveValue(3.5)
    await user.click(screen.getByRole('combobox', { name: 'Type' }))
    await user.click(screen.getByRole('option', { name: 'Power Lifting' }))
    expect(metField).toHaveValue(6)

    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '60')
    await user.clear(metField)
    await user.type(metField, '1')
    expect(screen.getByText('Enter a MET above 1 and up to 20.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add exercise' })).toBeDisabled()
    await user.clear(metField)
    await user.type(metField, '4.5')
    // (4.5 − 1) × 80 kg × 1 h
    expect(screen.getByLabelText('Estimate')).toHaveTextContent('About 280 cal burned')
    expect(screen.getByLabelText('Estimate')).toHaveTextContent('4.5 MET (6 suggested)')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    expect(await entryRow('Weight Lifting')).toHaveTextContent('Power Lifting · 60 min · 280 cal')
    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved).toMatchObject({ variant: 'powerLifting', met: 4.5, compendiumCode: '02050', caloriesBurned: 280 })
    // The next exercise starts from the suggestion again.
    expect(metField).toHaveValue(6)
  })

  it('suggests the new type’s MET when the type changes, and only offers a MET for weight lifting', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await chooseExercise(user, 'Weight Lifting')
    await user.clear(screen.getByRole('spinbutton', { name: 'MET' }))
    await user.type(screen.getByRole('spinbutton', { name: 'MET' }), '8')
    await user.click(screen.getByRole('combobox', { name: 'Type' }))
    await user.click(screen.getByRole('option', { name: 'Circuit Training' }))
    expect(screen.getByRole('spinbutton', { name: 'MET' })).toHaveValue(5.8)

    await chooseExercise(user, 'Swimming')
    expect(screen.queryByRole('spinbutton', { name: 'MET' })).not.toBeInTheDocument()
  })

  it('defaults swimming to its first type and resets the type when the exercise changes', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await chooseExercise(user, 'Weight Lifting')
    await user.click(screen.getByRole('combobox', { name: 'Type' }))
    await user.click(screen.getByRole('option', { name: 'Circuit Training' }))
    await chooseExercise(user, 'Swimming')
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveTextContent('Freestyle Laps, Slow')
  })

  it('logs outdoor cycling by distance and time', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await chooseExercise(user, 'Outdoor Cycling')
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '60')
    await user.type(screen.getByRole('spinbutton', { name: 'Distance' }), '12.5')
    // 12.5 mph is Compendium 01030 (8.0 MET): 7 × 80 × 1
    expect(screen.getByLabelText('Estimate')).toHaveTextContent('About 560 cal')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    expect(await entryRow('Outdoor Cycling')).toHaveTextContent('60 min · 12.5 mi · 12.5 mph · 560 cal')
    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved).toMatchObject({ activity: 'outdoorCycling', compendiumCode: '01030' })
  })

  it('starts stationary cycling on moderate effort', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await chooseExercise(user, 'Stationary Cycling')
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveTextContent('Moderate Effort')
    expect(screen.queryByRole('spinbutton', { name: 'Distance' })).not.toBeInTheDocument()
    expect(screen.queryByRole('spinbutton', { name: 'Elevation gain' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('combobox', { name: 'Type' }))
    await user.click(screen.getByRole('option', { name: 'Vigorous Effort' }))
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '30')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    // 10.8 MET: 9.8 × 80 × 0.5
    expect(await entryRow('Stationary Cycling')).toHaveTextContent('Vigorous Effort · 30 min · 392 cal')
  })

  it.each([
    ['Yoga', 'Vinyasa', 'Vinyasa · 60 min · 136 cal'], // 2.7 MET: 1.7 × 80 × 1
    ['HIIT Class', 'Vigorous (Tabata, Burpees)', 'Vigorous (Tabata, Burpees) · 60 min · 800 cal'], // 11.0 MET: 10 × 80
  ])('logs %s by type', async (exercise, type, expected) => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/activity')

    await chooseExercise(user, exercise)
    await user.click(screen.getByRole('combobox', { name: 'Type' }))
    await user.click(screen.getByRole('option', { name: type }))
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '60')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    expect(await entryRow(exercise)).toHaveTextContent(expected)
  })

  it('logs an Other exercise with its own name and calories, even without a weight', async () => {
    const user = userEvent.setup()
    renderAppAt('/activity')

    await chooseExercise(user, 'Other')
    expect(screen.queryByText(/Calories burned depend on your weight/)).not.toBeInTheDocument()
    const add = screen.getByRole('button', { name: 'Add exercise' })
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Tennis')
    expect(add).toBeDisabled()
    await user.type(screen.getByRole('spinbutton', { name: /Calories burned/ }), '410')
    // Minutes are optional for Other.
    expect(add).toBeEnabled()
    await user.click(add)

    expect(await entryRow('Tennis')).toHaveTextContent('410 cal')
    expect(screen.getByLabelText('Calories burned')).toHaveTextContent('410 cal')
    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved).toMatchObject({ activity: 'other', label: 'Tennis', minutes: 0, caloriesBurned: 410 })
    expect(saved.met).toBeUndefined()
    expect(saved.weightKg).toBeUndefined()

    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Pickleball')
    await user.type(screen.getByRole('spinbutton', { name: /Calories burned/ }), '300')
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '45')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))
    expect(await entryRow('Pickleball')).toHaveTextContent('45 min · 300 cal')

    // Typing 0 minutes is the same as leaving them blank.
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Stretching')
    await user.type(screen.getByRole('spinbutton', { name: /Calories burned/ }), '20')
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '0')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))
    expect(await entryRow('Stretching')).toHaveTextContent('20 cal')
    expect((await listExerciseLogEntries(todayIso())).find((entry) => entry.label === 'Stretching')).toMatchObject({ minutes: 0 })
  })

  it('logs to the day the page was opened on when left open past midnight', async () => {
    jest.useFakeTimers({ now: new Date(2026, 11, 27, 23, 30), advanceTimers: true })
    try {
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      renderAppAt('/activity')
      await chooseExercise(user, 'Other')
      await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Late walk')
      await user.type(screen.getByRole('spinbutton', { name: /Calories burned/ }), '150')

      jest.setSystemTime(new Date(2026, 11, 28, 8, 0))
      fireEvent(document, new Event('visibilitychange'))
      expect(await screen.findByRole('button', { name: 'Back to today' })).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Add exercise' }))

      expect(await entryRow('Late walk')).toBeInTheDocument()
      expect((await listExerciseLogEntries('2026-12-27')).map((e) => e.label)).toEqual(['Late walk'])
      expect(await listExerciseLogEntries('2026-12-28')).toEqual([])
    } finally {
      jest.useRealTimers()
    }
  })

  it('asks for a weight when none is recorded', async () => {
    const user = userEvent.setup()
    renderAppAt('/activity')

    expect(await screen.findByText(/Calories burned depend on your weight/)).toBeInTheDocument()
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '30')
    expect(screen.getByRole('button', { name: 'Add exercise' })).toBeDisabled()
  })

  describe('editing an exercise', () => {
    const jog = {
      id: 'e1',
      date: todayIso(),
      activity: 'jogging' as const,
      minutes: 30,
      met: 7.5,
      compendiumCode: '12020',
      weightKg: 80,
      caloriesBurned: 260,
      loggedAt: 1,
    }
    const tennis = { id: 'e2', date: todayIso(), activity: 'other' as const, label: 'Tennis', minutes: 0, caloriesBurned: 410, loggedAt: 2 }

    it('loads a tapped entry into the form and saves the change in place, working out calories again', async () => {
      const user = userEvent.setup()
      await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
      await saveWeightEntry({ date: todayIso(), weightKg: 80 })
      await saveExerciseLogEntry(jog)
      await saveExerciseLogEntry(tennis)
      renderAppAt('/activity')

      await user.click(within(await entryRow('Jogging')).getByRole('button', { name: /^Jogging/ }))
      expect(screen.getByRole('heading', { name: 'Edit Jogging' })).toBeInTheDocument()
      const minutes = screen.getByRole('spinbutton', { name: /Minutes/ })
      expect(minutes).toHaveValue(30)
      await user.clear(minutes)
      await user.type(minutes, '60')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await entryRow('Jogging', '60 min · 520 cal')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Add exercise' })).toBeInTheDocument()
      expect(screen.queryByRole('heading', { name: 'Edit Jogging' })).not.toBeInTheDocument()
      const entries = await listExerciseLogEntries(todayIso())
      expect(entries.map((entry) => entry.id)).toEqual(['e1', 'e2'])
      expect(entries[0]).toMatchObject({ minutes: 60, loggedAt: 1 })
      expect(entries[0].caloriesBurned).toBeCloseTo(520)
    })

    it('keeps distance, climb and weight carried exactly as stored when only other fields change', async () => {
      const user = userEvent.setup()
      // Weight carried isn't asked for in Settings, but this entry has one, so it's kept.
      await saveWeightEntry({ date: todayIso(), weightKg: 80 })
      await saveExerciseLogEntry({ ...jog, activity: 'walking', distanceKm: 5, elevationGainM: 100, addedWeightKg: 9 })
      renderAppAt('/activity')

      await user.click(within(await entryRow('Walking')).getByRole('button', { name: /^Walking/ }))
      expect(screen.getByRole('spinbutton', { name: 'Distance' })).toHaveValue(3.11)
      expect(screen.getByRole('spinbutton', { name: 'Elevation gain' })).toHaveValue(328)
      expect(screen.getByRole('spinbutton', { name: 'Added weight' })).toHaveValue(19.8)
      const minutes = screen.getByRole('spinbutton', { name: /Minutes/ })
      await user.clear(minutes)
      await user.type(minutes, '45')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(async () => expect((await listExerciseLogEntries(todayIso()))[0].minutes).toBe(45))
      expect((await listExerciseLogEntries(todayIso()))[0]).toMatchObject({ distanceKm: 5, elevationGainM: 100, addedWeightKg: 9 })
    })

    it('edits an Other exercise’s name and calories', async () => {
      const user = userEvent.setup()
      await saveExerciseLogEntry(tennis)
      renderAppAt('/activity')

      await user.click(within(await entryRow('Tennis')).getByRole('button', { name: /^Tennis/ }))
      expect(screen.getByRole('textbox', { name: /Name/ })).toHaveValue('Tennis')
      const calories = screen.getByRole('spinbutton', { name: /Calories burned/ })
      expect(calories).toHaveValue(410)
      expect(screen.getByRole('spinbutton', { name: /Minutes/ })).toHaveValue(null)
      await user.clear(calories)
      await user.type(calories, '350')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await entryRow('Tennis', '350 cal')).toBeInTheDocument()
      expect(await listExerciseLogEntries(todayIso())).toEqual([expect.objectContaining({ id: 'e2', label: 'Tennis', minutes: 0, caloriesBurned: 350 })])
    })

    it('keeps the MET a weight lifting entry was saved with', async () => {
      const user = userEvent.setup()
      await saveWeightEntry({ date: todayIso(), weightKg: 80 })
      await saveExerciseLogEntry({
        id: 'lift',
        date: todayIso(),
        activity: 'weightLifting',
        variant: 'powerLifting',
        minutes: 60,
        met: 4.5,
        compendiumCode: '02050',
        weightKg: 80,
        caloriesBurned: 280,
        loggedAt: 1,
      })
      renderAppAt('/activity')

      await user.click(within(await entryRow('Weight Lifting')).getByRole('button', { name: /^Weight Lifting/ }))
      expect(screen.getByRole('spinbutton', { name: 'MET' })).toHaveValue(4.5)
      await user.clear(screen.getByRole('spinbutton', { name: /Minutes/ }))
      await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '30')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(async () => expect((await listExerciseLogEntries(todayIso()))[0]).toMatchObject({ minutes: 30, met: 4.5, caloriesBurned: 140 }))
    })

    it('leaves the entry unchanged on Cancel', async () => {
      const user = userEvent.setup()
      await saveExerciseLogEntry(tennis)
      renderAppAt('/activity')

      await user.click(within(await entryRow('Tennis')).getByRole('button', { name: /^Tennis/ }))
      await user.type(screen.getByRole('spinbutton', { name: /Calories burned/ }), '0')
      await user.click(screen.getByRole('button', { name: 'Cancel' }))

      expect(screen.getByRole('button', { name: 'Add exercise' })).toBeInTheDocument()
      expect(screen.getByRole('spinbutton', { name: /Calories burned/ })).toHaveValue(null)
      expect(await entryRow('Tennis')).toHaveTextContent('410 cal')
      expect(await listExerciseLogEntries(todayIso())).toEqual([tennis])
    })

    it('stops editing when the day changes', async () => {
      const user = userEvent.setup()
      await saveExerciseLogEntry(tennis)
      renderAppAt('/activity')

      await user.click(within(await entryRow('Tennis')).getByRole('button', { name: /^Tennis/ }))
      await user.click(screen.getByRole('button', { name: 'Previous day' }))

      expect(await screen.findByText('No exercise logged for this day.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Add exercise' })).toBeInTheDocument()
      expect(screen.queryByRole('textbox', { name: /Name/ })).toHaveValue('')
    })

    it('stops editing an entry that gets deleted', async () => {
      const user = userEvent.setup()
      await saveExerciseLogEntry(tennis)
      renderAppAt('/activity')

      await user.click(within(await entryRow('Tennis')).getByRole('button', { name: /^Tennis/ }))
      await user.click(screen.getByRole('button', { name: 'Delete Tennis' }))

      expect(await screen.findByText('No exercise logged yet today.')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Add exercise' })).toBeInTheDocument()
    })
  })

  it('deletes an exercise and can undo it', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    await saveExerciseLogEntry({
      id: 'e1',
      date: todayIso(),
      activity: 'swimming',
      minutes: 45,
      met: 5.8,
      weightKg: 80,
      caloriesBurned: 288,
      loggedAt: 1,
    })
    renderAppAt('/activity')

    await user.click(within(await entryRow('Swimming')).getByRole('button', { name: 'Delete Swimming' }))
    expect(await screen.findByText('No exercise logged yet today.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await entryRow('Swimming')).toHaveTextContent('45 min · 288 cal')
    await waitFor(() => expect(screen.getByLabelText('Minutes exercised')).toHaveTextContent('45 min'))
  })
})
