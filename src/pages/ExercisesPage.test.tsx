import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, todayIso } from '../dates'
import { listExerciseLogEntries, saveExerciseLogEntry } from '../db/exerciseLog'
import { defaultSettings, saveSettings } from '../db/settings'
import { saveWeightEntry } from '../db/weightEntries'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

async function entryRow(name: string) {
  const list = await screen.findByRole('list', { name: 'Exercises done' })
  const row = within(list)
    .getAllByRole('listitem')
    .find((item) => within(item).queryByText(name, { exact: true }))
  if (!row) throw new Error(`No row for ${name}`)
  return row
}

async function chooseExercise(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole('combobox', { name: 'Exercise' }))
  await user.click(await screen.findByRole('option', { name }))
}

describe('ExercisesPage', () => {
  it('offers every exercise', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/exercises')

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
    await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
    await saveWeightEntry({ date: addDays(todayIso(), -3), weightKg: 80 })
    renderAppAt('/exercises')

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
    const { router } = renderAppAt('/exercises')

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
    renderAppAt('/exercises')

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
    await saveSettings({ ...defaultSettings, distanceUnit: 'km' })
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/exercises')

    await user.type(await screen.findByRole('spinbutton', { name: /Minutes/ }), '60')
    await user.type(screen.getByRole('spinbutton', { name: 'Distance' }), '5')
    // 5 km/h is 3.1 mph: walking 17190 (3.8 MET)
    expect(screen.getByText('5.0 km/h average')).toBeInTheDocument()
    expect(screen.getByLabelText('Estimate')).toHaveTextContent('3.8 MET')
  })

  it('asks for the type of weight lifting and uses its MET', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/exercises')

    await chooseExercise(user, 'Weight Lifting')
    expect(screen.queryByRole('spinbutton', { name: 'Distance' })).not.toBeInTheDocument()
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

  it('defaults swimming to its first type and resets the type when the exercise changes', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/exercises')

    await chooseExercise(user, 'Weight Lifting')
    await user.click(screen.getByRole('combobox', { name: 'Type' }))
    await user.click(screen.getByRole('option', { name: 'Circuit Training' }))
    await chooseExercise(user, 'Swimming')
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveTextContent('Freestyle Laps, Slow')
  })

  it('logs outdoor cycling by distance and time', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/exercises')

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
    renderAppAt('/exercises')

    await chooseExercise(user, 'Stationary Cycling')
    expect(screen.getByRole('combobox', { name: 'Type' })).toHaveTextContent('Moderate Effort')
    expect(screen.queryByRole('spinbutton', { name: 'Distance' })).not.toBeInTheDocument()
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
    renderAppAt('/exercises')

    await chooseExercise(user, exercise)
    await user.click(screen.getByRole('combobox', { name: 'Type' }))
    await user.click(screen.getByRole('option', { name: type }))
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '60')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    expect(await entryRow(exercise)).toHaveTextContent(expected)
  })

  it('logs an Other exercise with its own name and calories, even without a weight', async () => {
    const user = userEvent.setup()
    renderAppAt('/exercises')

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
  })

  it('asks for a weight when none is recorded', async () => {
    const user = userEvent.setup()
    renderAppAt('/exercises')

    expect(await screen.findByText(/Calories burned depend on your weight/)).toBeInTheDocument()
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '30')
    expect(screen.getByRole('button', { name: 'Add exercise' })).toBeDisabled()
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
    renderAppAt('/exercises')

    await user.click(within(await entryRow('Swimming')).getByRole('button', { name: 'Delete Swimming' }))
    expect(await screen.findByText('No exercise logged yet today.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await entryRow('Swimming')).toHaveTextContent('45 min · 288 cal')
    await waitFor(() => expect(screen.getByLabelText('Minutes exercised')).toHaveTextContent('45 min'))
  })
})
