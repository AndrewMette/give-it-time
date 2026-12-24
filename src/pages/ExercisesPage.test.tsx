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
  it('offers walking, jogging, weight lifting and swimming', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: todayIso(), weightKg: 80 })
    renderAppAt('/exercises')

    await user.click(await screen.findByRole('combobox', { name: 'Exercise' }))
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Walking',
      'Jogging',
      'Weight Lifting',
      'Swimming',
    ])
  })

  it('logs an exercise using the latest weight and the MET value', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, weightUnit: 'kg' })
    await saveWeightEntry({ date: addDays(todayIso(), -3), weightKg: 80 })
    renderAppAt('/exercises')

    await chooseExercise(user, 'Jogging')
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '30')
    // (7.5 MET − 1) × 80 kg × 0.5 h
    expect(screen.getByText('About 260 cal burned at 80.0 kg')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))

    expect(await entryRow('Jogging')).toHaveTextContent('30 min · 260 cal')
    expect(screen.getByLabelText('Calories burned')).toHaveTextContent('260 cal')
    expect(screen.getByRole('spinbutton', { name: /Minutes/ })).toHaveValue(null)
    const [saved] = await listExerciseLogEntries(todayIso())
    expect(saved).toMatchObject({ activity: 'jogging', minutes: 30, met: 7.5, weightKg: 80 })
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

    // Walking (3.8 MET) for an hour at yesterday's 90 kg, not today's 80 kg: 2.8 × 90
    expect(await entryRow('Walking')).toHaveTextContent('60 min · 252 cal')
    expect(await listExerciseLogEntries(todayIso())).toEqual([])
    expect(await listExerciseLogEntries(yesterday)).toHaveLength(1)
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
