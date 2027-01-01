import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, formatIsoDate, todayIso } from '../dates'
import type { BasicFood, RecipeFood } from '../db/db'
import { saveExerciseLogEntry } from '../db/exerciseLog'
import { listFoodLogEntries, saveFoodLogEntry } from '../db/foodLog'
import { saveFood } from '../db/foods'
import { defaultSettings, saveSettings } from '../db/settings'
import { breakDb } from '../test/breakDb'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

const peanutButter: BasicFood = {
  id: 'pb',
  kind: 'basic',
  name: 'Peanut butter',
  servingAmount: 2,
  servingUnit: 'tbsp',
  calories: 190,
  proteinG: 7,
  carbsG: 7,
  fatG: 16,
  fiberG: 2,
}
const banana: BasicFood = {
  id: 'banana',
  kind: 'basic',
  name: 'Banana',
  servingAmount: 1,
  servingUnit: '',
  calories: 105,
  proteinG: 1.3,
  carbsG: 27,
  fatG: 0.4,
  fiberG: 3.1,
}
const snack: RecipeFood = {
  id: 'snack',
  kind: 'recipe',
  name: 'PB banana',
  servings: 2,
  ingredients: [
    { foodId: 'banana', amount: 2, unit: '' },
    { foodId: 'pb', amount: 2, unit: 'tbsp' },
  ],
}

async function entryRow(name: string) {
  // Waits for the row itself, not just the list, which may already be showing other entries.
  return waitFor(() => {
    const row = within(screen.getByRole('list', { name: 'Foods eaten' }))
      .getAllByRole('listitem')
      .find((item) => within(item).queryByText(name, { exact: true }))
    if (!row) throw new Error(`No row for ${name}`)
    return row
  })
}

async function chooseFood(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.type(await screen.findByRole('combobox', { name: 'Food' }), name)
  await user.click(await screen.findByRole('option', { name }))
}

describe('JournalPage', () => {
  it('shows an empty day', async () => {
    renderAppAt('/')
    expect(await screen.findByText('Nothing logged yet today.')).toBeInTheDocument()
    expect(screen.getByLabelText('Calories eaten')).toHaveTextContent('0 cal')
    expect(screen.getByLabelText('Net calories')).toHaveTextContent('0 cal')
  })

  it("shows net calories: eaten minus that day's exercise", async () => {
    const user = userEvent.setup()
    const yesterday = addDays(todayIso(), -1)
    const food = { name: 'Latte', calories: 1200.4, proteinG: 0, carbsG: 0, fatG: 0, fiberG: 0 }
    await saveFoodLogEntry({ ...food, id: 'f1', date: todayIso(), loggedAt: 1 })
    await saveFoodLogEntry({ ...food, id: 'f2', date: yesterday, loggedAt: 1, calories: 500 })
    const exercise = { activity: 'jogging', minutes: 30, met: 7.5, weightKg: 80, loggedAt: 1 } as const
    await saveExerciseLogEntry({ ...exercise, id: 'e1', date: todayIso(), caloriesBurned: 259.6 })
    await saveExerciseLogEntry({ ...exercise, id: 'e2', date: todayIso(), activity: 'other', caloriesBurned: 100 })
    await saveExerciseLogEntry({ ...exercise, id: 'e3', date: yesterday, caloriesBurned: 700 })
    renderAppAt('/')

    // Rounded first, so 1200 − 360 shows as 840.
    expect(await screen.findByLabelText('Net calories')).toHaveTextContent('840 cal')
    expect(screen.getByLabelText('Calories eaten')).toHaveTextContent('1200 cal')
    expect(screen.getByLabelText('Calories burned')).toHaveTextContent('360 cal')

    // Net can go below zero.
    await user.click(screen.getByRole('button', { name: 'Previous day' }))
    expect(await screen.findByLabelText('Net calories')).toHaveTextContent('-200 cal')

  })

  it('closes the phone keyboard when a food is tapped', async () => {
    const user = userEvent.setup()
    await saveFood(banana)
    renderAppAt('/log-food')

    const box = await screen.findByRole('combobox', { name: 'Food' })
    await user.type(box, 'ban')
    const option = await screen.findByRole('option', { name: 'Banana' })
    fireEvent.touchStart(option)
    await user.click(option)

    expect(box).toHaveValue('Banana')
    expect(box).not.toHaveFocus()
  })

  it('logs an amount of a saved food', async () => {
    const user = userEvent.setup()
    await saveFood(peanutButter)
    const { router } = renderAppAt('/')

    await user.click(await screen.findByRole('link', { name: 'Log food' }))
    await chooseFood(user, 'Peanut butter')
    const amount = screen.getByRole('spinbutton', { name: 'Amount' })
    expect(amount).toHaveValue(2)
    await user.clear(amount)
    await user.type(amount, '3')
    expect(screen.getByText('285 cal · 10.5 g protein · 10.5 g carbs · 24 g fat · 3 g fiber')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Log' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(await entryRow('Peanut butter')).toHaveTextContent('3 tbsp · 285 cal10.5 g protein · 10.5 g carbs · 24 g fat · 3 g fiber')
    expect(screen.getByLabelText('Calories eaten')).toHaveTextContent('285 cal')
    const [saved] = await listFoodLogEntries(todayIso())
    expect(saved).toMatchObject({ foodId: 'pb', amount: 3, unit: 'tbsp', calories: 285 })
  })

  it('logs a serving of a recipe and totals the day', async () => {
    const user = userEvent.setup()
    await saveFood(banana)
    await saveFood(peanutButter)
    await saveFood(snack)
    renderAppAt('/log-food')

    await chooseFood(user, 'PB banana')
    await user.click(screen.getByRole('button', { name: 'Log' }))
    expect(await entryRow('PB banana')).toHaveTextContent('1 serving · 200 cal')

    await user.click(screen.getByRole('link', { name: 'Log food' }))
    await chooseFood(user, 'Banana')
    await user.click(screen.getByRole('button', { name: 'Log' }))
    expect(await entryRow('Banana')).toHaveTextContent('1 each · 105 cal')
    expect(screen.getByLabelText('Calories eaten')).toHaveTextContent('305 cal')
    expect(screen.getByLabelText('Macros eaten')).toHaveTextContent('6.1 g protein · 57.5 g carbs · 8.8 g fat · 7.2 g fiber')
  })

  it('logs an item that is not a saved food, with only tracked macros and blanks as 0', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, untrackedMacros: ['fiberG'] })
    renderAppAt('/log-food')

    await user.type(await screen.findByRole('combobox', { name: 'Food' }), 'Latte')
    await user.type(screen.getByRole('spinbutton', { name: /Calories/ }), '190')
    await user.type(screen.getByRole('spinbutton', { name: 'Protein' }), '12')
    expect(screen.queryByRole('spinbutton', { name: 'Fiber' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Log' }))

    expect(await entryRow('Latte')).toHaveTextContent('190 cal12 g protein · 0 g carbs · 0 g fat')
    const [saved] = await listFoodLogEntries(todayIso())
    expect(saved).toMatchObject({ name: 'Latte', calories: 190, proteinG: 12, carbsG: 0, fatG: 0, fiberG: 0 })
    expect(saved.foodId).toBeUndefined()
  })

  it('stays on Log food with everything entered when saving fails', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/log-food')
    await user.type(await screen.findByRole('combobox', { name: 'Food' }), 'Latte')
    await user.type(screen.getByRole('spinbutton', { name: /Calories/ }), '190')
    await breakDb()

    await user.click(screen.getByRole('button', { name: 'Log' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/^Couldn’t save\./)
    expect(router.state.location.pathname).toBe('/log-food')
    expect(screen.getByRole('combobox', { name: 'Food' })).toHaveValue('Latte')
    expect(screen.getByRole('spinbutton', { name: /Calories/ })).toHaveValue(190)
  })

  it('asks for calories when the typed name is not a saved food', async () => {
    const user = userEvent.setup()
    await saveFood(banana)
    renderAppAt('/log-food')

    const food = await screen.findByRole('combobox', { name: 'Food' })
    expect(screen.queryByRole('spinbutton', { name: /Calories/ })).not.toBeInTheDocument()
    await user.type(food, 'Banana split')
    expect(screen.getByText('Not one of your foods. Enter its calories below.')).toBeInTheDocument()
    expect(screen.queryByRole('spinbutton', { name: 'Amount' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log' })).toBeDisabled()
    await user.type(screen.getByRole('spinbutton', { name: /Calories/ }), '450')
    await user.click(screen.getByRole('button', { name: 'Log' }))

    expect(await entryRow('Banana split')).toHaveTextContent('450 cal')
    const [saved] = await listFoodLogEntries(todayIso())
    expect(saved.foodId).toBeUndefined()
  })

  it("picks a saved food when its name is typed exactly, in any case", async () => {
    const user = userEvent.setup()
    await saveFood(banana)
    renderAppAt('/log-food')

    const food = await screen.findByRole('combobox', { name: 'Food' })
    await user.type(food, 'banana')
    expect(screen.getByRole('spinbutton', { name: 'Amount' })).toHaveValue(1)
    expect(screen.queryByRole('spinbutton', { name: /Calories/ })).not.toBeInTheDocument()

    // Typing on past the name makes it a new item again.
    await user.type(food, ' bread')
    expect(screen.queryByRole('spinbutton', { name: 'Amount' })).not.toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: /Calories/ })).toBeInTheDocument()
  })

  it('keeps what was logged when the food is later changed', async () => {
    await saveFood(banana)
    await saveFoodLogEntry({
      id: 'e1',
      date: todayIso(),
      name: 'Banana',
      foodId: 'banana',
      amount: 1,
      unit: 'each',
      loggedAt: 1,
      calories: 105,
      proteinG: 1.3,
      carbsG: 27,
      fatG: 0.4,
      fiberG: 3.1,
    })
    await saveFood({ ...banana, calories: 999 })
    renderAppAt('/')
    expect(await entryRow('Banana')).toHaveTextContent('105 cal')
  })

  describe('editing an entry', () => {
    const loggedBanana = {
      id: 'e1',
      date: todayIso(),
      name: 'Banana',
      foodId: 'banana',
      amount: 1,
      unit: 'each',
      loggedAt: 1,
      calories: 105,
      proteinG: 1.3,
      carbsG: 27,
      fatG: 0.4,
      fiberG: 3.1,
    }

    it('changes the amount of a saved food, scaling what was logged even if the food changed since', async () => {
      const user = userEvent.setup()
      await saveFood({ ...banana, calories: 999 })
      await saveFoodLogEntry(loggedBanana)
      await saveFoodLogEntry({ ...loggedBanana, id: 'e2', name: 'Toast', foodId: undefined, amount: undefined, unit: undefined, loggedAt: 2 })
      const { router } = renderAppAt('/')

      await user.click(within(await entryRow('Banana')).getByRole('link', { name: /^Banana/ }))
      expect(await screen.findByRole('heading', { name: 'Edit food' })).toBeInTheDocument()
      expect(screen.getByRole('combobox', { name: 'Food' })).toHaveValue('Banana')
      expect(screen.getByText('Logged as 1 each')).toBeInTheDocument()
      const amount = screen.getByRole('spinbutton', { name: 'Amount' })
      expect(amount).toHaveValue(1)
      await user.clear(amount)
      await user.type(amount, '2')
      expect(screen.getByText('210 cal · 2.6 g protein · 54 g carbs · 0.8 g fat · 6.2 g fiber')).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Save' }))

      await waitFor(() => expect(router.state.location.pathname).toBe('/'))
      expect(await entryRow('Banana')).toHaveTextContent('2 each · 210 cal')
      const entries = await listFoodLogEntries(todayIso())
      // Still one entry, in the same place in the list.
      expect(entries.map((entry) => entry.name)).toEqual(['Banana', 'Toast'])
      expect(entries[0]).toMatchObject({ id: 'e1', foodId: 'banana', amount: 2, unit: 'each', loggedAt: 1 })
      expect(entries[0].calories).toBeCloseTo(210)
    })

    it('switches to a different food, using its nutrition', async () => {
      const user = userEvent.setup()
      await saveFood(banana)
      await saveFood(peanutButter)
      await saveFoodLogEntry(loggedBanana)
      renderAppAt('/')

      await user.click(within(await entryRow('Banana')).getByRole('link', { name: /^Banana/ }))
      const food = await screen.findByRole('combobox', { name: 'Food' })
      await user.clear(food)
      await chooseFood(user, 'Peanut butter')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await entryRow('Peanut butter')).toHaveTextContent('2 tbsp · 190 cal')
      expect(await listFoodLogEntries(todayIso())).toEqual([expect.objectContaining({ id: 'e1', foodId: 'pb', amount: 2 })])
    })

    it('edits a one-off item, keeping macros that aren’t tracked', async () => {
      const user = userEvent.setup()
      await saveSettings({ ...defaultSettings, untrackedMacros: ['fiberG'] })
      await saveFoodLogEntry({ id: 'e1', date: todayIso(), name: 'Latte', loggedAt: 1, calories: 190, proteinG: 12, carbsG: 0, fatG: 0, fiberG: 4 })
      renderAppAt('/')

      await user.click(within(await entryRow('Latte')).getByRole('link', { name: /^Latte/ }))
      const calories = await screen.findByRole('spinbutton', { name: 'Calories' })
      expect(calories).toHaveValue(190)
      expect(screen.getByRole('spinbutton', { name: /Protein/ })).toHaveValue(12)
      await user.clear(calories)
      await user.type(calories, '240')
      await user.click(screen.getByRole('button', { name: 'Save' }))

      expect(await entryRow('Latte')).toHaveTextContent('240 cal')
      expect(await listFoodLogEntries(todayIso())).toEqual([expect.objectContaining({ id: 'e1', calories: 240, proteinG: 12, fiberG: 4 })])
    })

    it('stays on the entry’s day and leaves it unchanged on Cancel', async () => {
      const user = userEvent.setup()
      const yesterday = addDays(todayIso(), -1)
      await saveFoodLogEntry({ ...loggedBanana, date: yesterday })
      const { router } = renderAppAt(`/?date=${yesterday}`)

      await user.click(within(await entryRow('Banana')).getByRole('link', { name: /^Banana/ }))
      expect(await screen.findByText(formatIsoDate(yesterday))).toBeInTheDocument()
      await user.click(screen.getByRole('link', { name: 'Cancel' }))

      await waitFor(() => expect(router.state.location.search).toBe(`?date=${yesterday}`))
      expect(await entryRow('Banana')).toHaveTextContent('1 each · 105 cal')
    })

    it('says so when the entry no longer exists', async () => {
      renderAppAt('/log-food?entry=gone')
      expect(await screen.findByText('This entry was deleted.')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Back to Journal' })).toBeInTheDocument()
    })
  })

  it('deletes an entry and can undo it', async () => {
    const user = userEvent.setup()
    await saveFoodLogEntry({ id: 'e1', date: todayIso(), name: 'Latte', loggedAt: 1, calories: 190, proteinG: 12, carbsG: 0, fatG: 0, fiberG: 0 })
    renderAppAt('/')

    await user.click(within(await entryRow('Latte')).getByRole('button', { name: 'Delete Latte' }))
    expect(await screen.findByText('Nothing logged yet today.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await entryRow('Latte')).toBeInTheDocument()
    expect(screen.getByLabelText('Calories eaten')).toHaveTextContent('190 cal')
  })

  it('keeps the Journal tab selected while logging food', async () => {
    renderAppAt('/log-food')
    expect(await screen.findByRole('link', { name: 'Journal' })).toHaveClass('Mui-selected')
  })

  it('starts on today and cannot go into the future', async () => {
    renderAppAt('/')
    expect(await screen.findByLabelText('Date')).toHaveValue(todayIso())
    expect(screen.getByText('Today')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next day' })).toBeDisabled()
  })

  it('logs forgotten food on a previous day without touching today', async () => {
    const user = userEvent.setup()
    const yesterday = addDays(todayIso(), -1)
    await saveFood(banana)
    const { router } = renderAppAt('/')

    await user.click(await screen.findByRole('button', { name: 'Previous day' }))
    expect(router.state.location.search).toBe(`?date=${yesterday}`)
    expect(screen.getByLabelText('Date')).toHaveValue(yesterday)
    expect(await screen.findByText('Nothing logged for this day.')).toBeInTheDocument()

    await user.click(screen.getByRole('link', { name: 'Log food' }))
    await chooseFood(user, 'Banana')
    await user.click(screen.getByRole('button', { name: 'Log' }))

    // Back on the same past day, with the entry saved under it.
    await waitFor(() => expect(router.state.location.search).toBe(`?date=${yesterday}`))
    expect(await entryRow('Banana')).toBeInTheDocument()
    expect((await listFoodLogEntries(yesterday)).map((e) => e.name)).toEqual(['Banana'])
    expect(await listFoodLogEntries(todayIso())).toEqual([])

    await user.click(screen.getByRole('button', { name: 'Back to today' }))
    expect(router.state.location.search).toBe('')
    expect(await screen.findByText('Nothing logged yet today.')).toBeInTheDocument()
  })

  describe('left open past midnight', () => {
    // Timers run in step with the real clock, so IndexedDB and the user's typing work as usual.
    beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 27, 23, 30), advanceTimers: true }))
    afterEach(() => jest.useRealTimers())

    function nextMorning() {
      jest.setSystemTime(new Date(2026, 11, 28, 8, 0))
      // The phone was asleep: the app finds out the day changed when it comes back to the foreground.
      fireEvent(document, new Event('visibilitychange'))
    }

    it('logs food to the day the form was opened for', async () => {
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      const { router } = renderAppAt('/log-food')
      await user.type(await screen.findByRole('combobox', { name: 'Food' }), 'Late snack')
      await user.type(screen.getByRole('spinbutton', { name: /Calories/ }), '300')
      expect(screen.getByText(/^Today, /)).toBeInTheDocument()

      nextMorning()
      // No longer "Today", but still the day it was opened on.
      expect(await screen.findByText(formatIsoDate('2026-12-27'))).toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: 'Log' }))

      await waitFor(() => expect(router.state.location.search).toBe('?date=2026-12-27'))
      expect(await entryRow('Late snack')).toBeInTheDocument()
      expect((await listFoodLogEntries('2026-12-27')).map((e) => e.name)).toEqual(['Late snack'])
      expect(await listFoodLogEntries('2026-12-28')).toEqual([])
    })

    it('starts on the new day once the user navigates', async () => {
      const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime })
      renderAppAt('/')
      expect(await screen.findByLabelText('Date')).toHaveValue('2026-12-27')

      nextMorning()
      expect(await screen.findByRole('button', { name: 'Back to today' })).toBeInTheDocument()
      await user.click(screen.getByRole('link', { name: 'Log food' }))
      await user.click(screen.getByRole('link', { name: 'Journal' }))
      expect(await screen.findByLabelText('Date')).toHaveValue('2026-12-27')

      await user.click(screen.getByRole('button', { name: 'Back to today' }))
      expect(await screen.findByLabelText('Date')).toHaveValue('2026-12-28')
      expect(screen.getByText('Today')).toBeInTheDocument()
    })
  })

  it('jumps to a date typed into the date field', async () => {
    const lastWeek = addDays(todayIso(), -7)
    await saveFoodLogEntry({ id: 'e1', date: lastWeek, name: 'Latte', loggedAt: 1, calories: 190, proteinG: 12, carbsG: 0, fatG: 0, fiberG: 0 })
    renderAppAt('/')

    fireEvent.change(await screen.findByLabelText('Date'), { target: { value: lastWeek } })
    expect(await entryRow('Latte')).toBeInTheDocument()
  })

  it.each([
    ['a future date', () => addDays(todayIso(), 1)],
    ['an invalid date', () => '2026-02-30'],
  ])('shows today for %s in the URL', async (_, date) => {
    renderAppAt(`/?date=${date()}`)
    expect(await screen.findByLabelText('Date')).toHaveValue(todayIso())
  })

  it('shows a problem instead of an empty day when the day can’t be loaded', async () => {
    const user = userEvent.setup()
    renderAppAt('/')
    await screen.findByText('Nothing logged yet today.')
    await breakDb()

    await user.click(screen.getByRole('button', { name: 'Previous day' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t load this day’s calories. Give It Time was updated in another tab or window. Reload the app to keep going.',
    )
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
    expect(screen.queryByText('Nothing logged for this day.')).not.toBeInTheDocument()
    expect(screen.queryByLabelText('Net calories')).not.toBeInTheDocument()
  })
})
