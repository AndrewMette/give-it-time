import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays, todayIso } from '../dates'
import { exportBackup } from '../db/backup'
import type { Profile } from '../db/db'
import { loadProfile, saveProfile } from '../db/profile'
import { defaultSettings, loadSettings, saveSettings } from '../db/settings'
import { listWeightEntries, saveWeightEntry } from '../db/weightEntries'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'
import { toKg } from '../units'

beforeEach(resetDb)

const profile: Profile = { heightCm: 178, birthDate: '1990-05-14', sex: 'male' }

describe('a new user', () => {
  it('asks for their weight and profile on one screen before showing the app', async () => {
    renderAppAt('/pantry', { requireSetup: true })

    expect(await screen.findByRole('heading', { name: 'Welcome to Give It Time' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Pantry' })).not.toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: /Current weight/ })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Feet' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it("saves today's weight and the profile together, then opens the app on Settings for the tour", async () => {
    const user = userEvent.setup()
    renderAppAt('/pantry', { requireSetup: true })

    await user.type(await screen.findByRole('spinbutton', { name: /Current weight/ }), '181.4')
    await user.type(screen.getByRole('spinbutton', { name: 'Feet' }), '5')
    await user.type(screen.getByRole('spinbutton', { name: 'Inches' }), '10')
    await user.type(screen.getByLabelText('Date of birth'), '1990-05-14')
    const continueButton = screen.getByRole('button', { name: 'Continue' })
    expect(continueButton).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Female' }))
    await user.click(continueButton)

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    const [entry] = await listWeightEntries()
    expect(entry.date).toBe(todayIso())
    expect(entry.weightKg).toBeCloseTo(toKg(181.4, 'lb'))
    const saved = await loadProfile()
    expect(saved).toMatchObject({ birthDate: '1990-05-14', sex: 'female' })
    expect(saved?.heightCm).toBeCloseTo(177.8)
  })

  it('needs the weight as well as the profile', async () => {
    const user = userEvent.setup()
    renderAppAt('/pantry', { requireSetup: true })

    await user.type(await screen.findByRole('spinbutton', { name: 'Feet' }), '6')
    await user.type(screen.getByLabelText('Date of birth'), '1990-05-14')
    await user.click(screen.getByRole('button', { name: 'Male' }))
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()

    await user.type(screen.getByRole('spinbutton', { name: /Current weight/ }), '190')
    expect(screen.getByRole('button', { name: 'Continue' })).toBeEnabled()
  })

  it('lets the user choose metric, converting the height entered and saving the unit setting', async () => {
    const user = userEvent.setup()
    renderAppAt('/weight', { requireSetup: true })

    expect(await screen.findByRole('button', { name: 'Imperial (lb, ft)' })).toHaveAttribute('aria-pressed', 'true')
    await user.type(screen.getByRole('spinbutton', { name: 'Feet' }), '6')
    await user.click(screen.getByRole('button', { name: 'Metric (kg, cm)' }))
    expect(screen.getByRole('button', { name: 'Metric (kg, cm)' })).toHaveAttribute('aria-pressed', 'true')
    const cm = screen.getByRole('spinbutton', { name: 'Centimeters' })
    expect(cm).toHaveValue(183)
    await waitFor(async () => expect((await loadSettings()).unitSystem).toBe('metric'))

    await user.type(screen.getByRole('spinbutton', { name: /Current weight/ }), '82.5')
    await user.clear(cm)
    await user.type(cm, '165')
    await user.type(screen.getByLabelText('Date of birth'), '1985-01-02')
    await user.click(screen.getByRole('button', { name: 'Male' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    await user.click(await screen.findByRole('button', { name: 'Skip tour' }))
    await user.click(screen.getByRole('link', { name: 'Weight' }))
    expect(await screen.findByText('82.5 kg')).toBeInTheDocument()
    expect((await listWeightEntries())[0].weightKg).toBe(82.5)
    expect(await loadProfile()).toEqual({ heightCm: 165, birthDate: '1985-01-02', sex: 'male' })
  })

  it('explains a height or date of birth that cannot be right', async () => {
    const user = userEvent.setup()
    await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
    renderAppAt('/pantry', { requireSetup: true })

    await user.type(await screen.findByRole('spinbutton', { name: /Current weight/ }), '80')
    await user.type(screen.getByRole('spinbutton', { name: 'Centimeters' }), '17')
    expect(screen.getByText('Enter a height between 50 cm and 272 cm.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Date of birth'), addDays(todayIso(), 1))
    expect(screen.getByText('Enter a date in the past.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Male' }))
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })
})

describe('asking only for what’s missing', () => {
  it('asks only for a weight when the profile is recorded', async () => {
    const user = userEvent.setup()
    await saveProfile(profile)
    renderAppAt('/pantry', { requireSetup: true })

    await user.type(await screen.findByRole('spinbutton', { name: /Current weight/ }), '181.4')
    expect(screen.queryByLabelText('Date of birth')).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
    expect((await listWeightEntries())[0].weightKg).toBeCloseTo(toKg(181.4, 'lb'))
    expect(await loadProfile()).toEqual(profile)
  })

  it('asks only for the profile when a weight is recorded', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: '2026-12-01', weightKg: 80 })
    renderAppAt('/pantry', { requireSetup: true })

    await user.type(await screen.findByRole('spinbutton', { name: 'Feet' }), '5')
    expect(screen.queryByRole('spinbutton', { name: /Current weight/ })).not.toBeInTheDocument()
    await user.type(screen.getByLabelText('Date of birth'), '1990-05-14')
    await user.click(screen.getByRole('button', { name: 'Female' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
    expect((await listWeightEntries()).map((entry) => entry.weightKg)).toEqual([80])
    expect(await loadProfile()).toMatchObject({ birthDate: '1990-05-14', sex: 'female' })
  })

  it('skips straight to the app when the weight and profile are both recorded', async () => {
    await saveWeightEntry({ date: '2026-12-01', weightKg: 80 })
    await saveProfile(profile)
    renderAppAt('/pantry', { requireSetup: true })

    expect(await screen.findByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Welcome to Give It Time' })).not.toBeInTheDocument()
  })
})

describe('keeping the data', () => {
  const persist = jest.fn(async () => true)
  beforeEach(() => {
    persist.mockClear()
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { persisted: async () => false, persist } })
  })
  afterEach(() => {
    delete (navigator as { storage?: unknown }).storage
  })

  it('asks the browser to keep the data once setup is done', async () => {
    const user = userEvent.setup()
    await saveProfile(profile)
    renderAppAt('/pantry', { requireSetup: true })

    await user.type(await screen.findByRole('spinbutton', { name: /Current weight/ }), '180')
    expect(persist).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
    await waitFor(() => expect(persist).toHaveBeenCalledTimes(1))
  })

  it('doesn’t ask again once the browser keeps it', async () => {
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { persisted: async () => true, persist } })
    await saveWeightEntry({ date: '2026-12-01', weightKg: 80 })
    await saveProfile(profile)
    renderAppAt('/pantry', { requireSetup: true })

    expect(await screen.findByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
    expect(persist).not.toHaveBeenCalled()
  })
})

describe('importing a backup instead', () => {
  async function backupFile({ withProfile }: { withProfile: boolean }) {
    await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
    await saveWeightEntry({ date: '2026-12-01', weightKg: 75 })
    if (withProfile) await saveProfile(profile)
    const text = JSON.stringify(await exportBackup())
    await resetDb()
    return new File([text], 'backup.json', { type: 'application/json' })
  }

  it('opens the app when the backup has everything', async () => {
    const user = userEvent.setup()
    const file = await backupFile({ withProfile: true })
    renderAppAt('/weight', { requireSetup: true })

    await screen.findByRole('heading', { name: 'Welcome to Give It Time' })
    await user.upload(screen.getByLabelText('Import a backup'), file)

    expect(await screen.findByRole('heading', { name: 'Weight' })).toBeInTheDocument()
    expect(await loadProfile()).toEqual(profile)
    expect((await loadSettings()).unitSystem).toBe('metric')
  })

  it('still asks for what the backup is missing', async () => {
    const user = userEvent.setup()
    const file = await backupFile({ withProfile: false })
    renderAppAt('/weight', { requireSetup: true })

    await user.upload(await screen.findByLabelText('Import a backup'), file)

    expect(await screen.findByRole('spinbutton', { name: 'Centimeters' })).toBeInTheDocument()
    expect(screen.queryByRole('spinbutton', { name: /Current weight/ })).not.toBeInTheDocument()
    expect((await listWeightEntries()).map((entry) => entry.weightKg)).toEqual([75])
  })

  it('says why a file can’t be imported', async () => {
    const user = userEvent.setup()
    renderAppAt('/weight', { requireSetup: true })

    await user.upload(await screen.findByLabelText('Import a backup'), new File(['{}'], 'other.json', { type: 'application/json' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('This file isn’t a Give It Time backup.')
    expect(screen.getByRole('heading', { name: 'Welcome to Give It Time' })).toBeInTheDocument()
  })
})

describe('the tour', () => {
  async function finishSetup(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByRole('spinbutton', { name: /Current weight/ }), '180')
    await user.type(screen.getByRole('spinbutton', { name: 'Feet' }), '5')
    await user.type(screen.getByLabelText('Date of birth'), '1990-05-14')
    await user.click(screen.getByRole('button', { name: 'Female' }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('heading', { name: 'Settings' })
  }
  const settingsMessage = /Indicate if you ever use a weighted vest or pack/
  const pantryMessage = /Here you can add foods you regularly eat and combine them into recipes/
  const weightMessage = /Enter your weight whenever you step on the scale/
  const activityMessage = /Enter the exercise or other activity you do/
  const patternsMessage = /Here you’ll see graphs of your weight and net calories/
  const navButton = (name: string) => within(screen.getByRole('navigation')).getByRole('link', { name })

  it('circles the exercise and macro settings and points at Pantry, until Pantry is tapped', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/', { requireSetup: true })
    await finishSetup(user)

    expect(router.state.location.pathname).toBe('/settings')
    expect(screen.getByText(settingsMessage)).toHaveTextContent('Then tap the Pantry button.')
    const circled = [...document.querySelectorAll('[data-tour-highlight]')].map((element) => element.querySelector('legend')?.textContent)
    expect(circled).toEqual(['Exercise', 'Macros to track'])
    expect(navButton('Pantry')).toHaveAttribute('data-tour', 'spotlight')
    for (const name of ['Journal', 'Activity', 'Weight', 'Patterns', 'Settings']) {
      expect(navButton(name)).toHaveAttribute('data-tour', 'dimmed')
    }

    await user.click(navButton('Pantry'))

    expect(await screen.findByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
    expect(screen.queryByText(settingsMessage)).not.toBeInTheDocument()
    expect(navButton('Pantry')).toHaveAttribute('data-tour', 'dimmed')
  })

  it('then shows Pantry, where foods and recipes can be added, pointing at Weight until it’s tapped', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/', { requireSetup: true })
    await finishSetup(user)
    await user.click(navButton('Pantry'))

    expect(await screen.findByText(pantryMessage)).toHaveTextContent('Try it now if you want, then tap the Weight button.')
    expect(navButton('Weight')).toHaveAttribute('data-tour', 'spotlight')
    for (const name of ['Journal', 'Activity', 'Patterns', 'Pantry', 'Settings']) {
      expect(navButton(name)).toHaveAttribute('data-tour', 'dimmed')
      expect(navButton(name)).toHaveAttribute('aria-disabled', 'true')
    }
    await expect(user.click(navButton('Journal'))).rejects.toThrow(/pointer-events: none/)
    expect(router.state.location.pathname).toBe('/pantry')
    expect(document.documentElement.style.overflow).toBe('')

    // Adding a food works as usual, and the tour carries on.
    await user.click(screen.getByRole('link', { name: 'Add food' }))
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Banana')
    await user.type(screen.getByRole('spinbutton', { name: /Calories per serving/ }), '105')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Banana')).toBeInTheDocument()
    expect(screen.getByText(pantryMessage)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Add recipe' })).toBeInTheDocument()

    await user.click(navButton('Weight'))

    expect(await screen.findByRole('heading', { name: 'Weight' })).toBeInTheDocument()
    expect(screen.queryByText(pantryMessage)).not.toBeInTheDocument()
    expect(navButton('Weight')).toHaveAttribute('data-tour', 'dimmed')
  })

  it('then shows Weight, explaining weigh-ins, pointing at Activity until it’s tapped', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/', { requireSetup: true })
    await finishSetup(user)
    await user.click(navButton('Pantry'))
    await user.click(navButton('Weight'))

    expect(await screen.findByText(weightMessage)).toHaveTextContent(
      'You already weighed in today, so tap the Activity button to continue.',
    )
    expect(navButton('Activity')).toHaveAttribute('data-tour', 'spotlight')
    for (const name of ['Journal', 'Weight', 'Patterns', 'Pantry', 'Settings']) {
      expect(navButton(name)).toHaveAttribute('data-tour', 'dimmed')
      expect(navButton(name)).toHaveAttribute('aria-disabled', 'true')
    }
    await expect(user.click(navButton('Journal'))).rejects.toThrow(/pointer-events: none/)
    expect(router.state.location.pathname).toBe('/weight')

    // Saving a weight works as usual, and the tour carries on.
    const weight = screen.getByRole('spinbutton', { name: /Weight/ })
    await user.clear(weight)
    await user.type(weight, '179')
    await user.click(screen.getByRole('button', { name: 'Save weight' }))
    await waitFor(() => expect(screen.getByRole('list', { name: 'Weight history' })).toHaveTextContent('179.0 lb'))
    expect(screen.getByText(weightMessage)).toBeInTheDocument()

    await user.click(navButton('Activity'))

    expect(await screen.findByRole('heading', { name: 'Activity' })).toBeInTheDocument()
    expect(screen.queryByText(weightMessage)).not.toBeInTheDocument()
    expect(navButton('Activity')).toHaveAttribute('data-tour', 'dimmed')
  })

  it('then shows Activity, explaining how exercise is logged, pointing at Journal until it’s tapped', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/', { requireSetup: true })
    await finishSetup(user)
    await user.click(navButton('Pantry'))
    await user.click(navButton('Weight'))
    await user.click(navButton('Activity'))

    expect(await screen.findByText(activityMessage)).toHaveTextContent('Try it now if you want, then tap the Journal button.')
    expect(navButton('Journal')).toHaveAttribute('data-tour', 'spotlight')
    for (const name of ['Activity', 'Weight', 'Patterns', 'Pantry', 'Settings']) {
      expect(navButton(name)).toHaveAttribute('data-tour', 'dimmed')
      expect(navButton(name)).toHaveAttribute('aria-disabled', 'true')
    }
    await expect(user.click(navButton('Patterns'))).rejects.toThrow(/pointer-events: none/)
    expect(router.state.location.pathname).toBe('/activity')

    // Logging an exercise works as usual, and the tour carries on.
    await user.click(screen.getByRole('combobox', { name: 'Exercise' }))
    await user.click(await screen.findByRole('option', { name: 'Jogging' }))
    await user.type(screen.getByRole('spinbutton', { name: /Minutes/ }), '30')
    await user.click(screen.getByRole('button', { name: 'Add exercise' }))
    await waitFor(() => expect(screen.getByRole('list', { name: 'Exercises done' })).toHaveTextContent('Jogging'))
    expect(screen.getByText(activityMessage)).toBeInTheDocument()

    await user.click(navButton('Journal'))

    expect(await screen.findByRole('heading', { name: 'Journal' })).toBeInTheDocument()
    expect(screen.queryByText(activityMessage)).not.toBeInTheDocument()
    expect(navButton('Activity')).toHaveAttribute('data-tour', 'dimmed')
  })

  it('then shows Journal, pointing at Patterns until it’s tapped', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/', { requireSetup: true })
    await finishSetup(user)
    for (const name of ['Pantry', 'Weight', 'Activity', 'Journal']) await user.click(navButton(name))

    expect(await screen.findByText(/The Journal page is probably the busiest/)).toHaveTextContent(
      'Tap the Patterns button for the last part of the tour.',
    )
    expect(navButton('Patterns')).toHaveAttribute('data-tour', 'spotlight')
    for (const name of ['Journal', 'Activity', 'Weight', 'Pantry', 'Settings']) {
      expect(navButton(name)).toHaveAttribute('aria-disabled', 'true')
    }
    expect(router.state.location.pathname).toBe('/')
  })

  it('ends on Patterns, with nothing disabled, when Finish tour is tapped', async () => {
    const user = userEvent.setup()
    renderAppAt('/', { requireSetup: true })
    await finishSetup(user)
    for (const name of ['Pantry', 'Weight', 'Activity', 'Journal', 'Patterns']) await user.click(navButton(name))

    expect(await screen.findByText(patternsMessage)).toHaveTextContent(
      'To finish the tour, tap Finish tour or any button below.',
    )
    expect(screen.queryByRole('button', { name: 'Skip tour' })).not.toBeInTheDocument()
    for (const name of ['Journal', 'Activity', 'Weight', 'Patterns', 'Pantry', 'Settings']) {
      expect(navButton(name)).not.toHaveAttribute('data-tour')
      expect(navButton(name)).not.toHaveAttribute('aria-disabled')
    }

    await user.click(screen.getByRole('button', { name: 'Finish tour' }))

    expect(screen.queryByText(patternsMessage)).not.toBeInTheDocument()
  })

  it('ends on Patterns when any button is tapped', async () => {
    const user = userEvent.setup()
    renderAppAt('/', { requireSetup: true })
    await finishSetup(user)
    for (const name of ['Pantry', 'Weight', 'Activity', 'Journal', 'Patterns']) await user.click(navButton(name))
    await screen.findByText(patternsMessage)

    await user.click(navButton('Settings'))

    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument()
    expect(screen.queryByText(settingsMessage)).not.toBeInTheDocument()
    await user.click(navButton('Patterns'))
    expect(await screen.findByRole('heading', { name: 'Patterns' })).toBeInTheDocument()
    expect(screen.queryByText(patternsMessage)).not.toBeInTheDocument()
  })

  it('can be skipped from Activity', async () => {
    const user = userEvent.setup()
    renderAppAt('/', { requireSetup: true })
    await finishSetup(user)
    await user.click(navButton('Pantry'))
    await user.click(navButton('Weight'))
    await user.click(navButton('Activity'))

    await user.click(await screen.findByRole('button', { name: 'Skip tour' }))

    expect(screen.queryByText(activityMessage)).not.toBeInTheDocument()
    expect(navButton('Patterns')).not.toHaveAttribute('aria-disabled')
    expect(navButton('Journal')).not.toHaveAttribute('data-tour')
  })

  it('can be skipped from Weight', async () => {
    const user = userEvent.setup()
    renderAppAt('/', { requireSetup: true })
    await finishSetup(user)
    await user.click(navButton('Pantry'))
    await user.click(navButton('Weight'))

    await user.click(await screen.findByRole('button', { name: 'Skip tour' }))

    expect(screen.queryByText(weightMessage)).not.toBeInTheDocument()
    expect(navButton('Journal')).not.toHaveAttribute('aria-disabled')
    expect(navButton('Activity')).not.toHaveAttribute('data-tour')
  })

  it('can be skipped from Pantry', async () => {
    const user = userEvent.setup()
    renderAppAt('/', { requireSetup: true })
    await finishSetup(user)
    await user.click(navButton('Pantry'))

    await user.click(await screen.findByRole('button', { name: 'Skip tour' }))

    expect(screen.queryByText(pantryMessage)).not.toBeInTheDocument()
    expect(navButton('Journal')).not.toHaveAttribute('aria-disabled')
    expect(navButton('Weight')).not.toHaveAttribute('data-tour')
  })

  it('allows nothing but the exercise and macro settings and Pantry: no other tabs, settings or scrolling', async () => {
    const user = userEvent.setup()
    const { router } = renderAppAt('/', { requireSetup: true })
    await finishSetup(user)

    for (const name of ['Journal', 'Activity', 'Weight', 'Patterns', 'Settings']) {
      expect(navButton(name)).toHaveAttribute('aria-disabled', 'true')
    }
    await expect(user.click(navButton('Weight'))).rejects.toThrow(/pointer-events: none/)
    expect(router.state.location.pathname).toBe('/settings')

    expect(screen.getByRole('radio', { name: /Imperial/ })).toBeDisabled()
    expect(screen.getByRole('radio', { name: /Metric/ })).toBeDisabled()
    expect(await screen.findByRole('heading', { name: 'About you' })).toBeInTheDocument()
    expect(screen.getByRole('spinbutton', { name: 'Feet' })).toBeDisabled()
    expect(screen.getByLabelText('Date of birth')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Male' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Export data' })).toBeDisabled()
    expect(screen.getByLabelText('Import data')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Delete all data' })).toBeDisabled()
    expect(document.documentElement.style.overflow).toBe('hidden')

    await user.click(screen.getByRole('checkbox', { name: 'Ask for added weight on walks and jogs' }))
    await user.click(screen.getByRole('checkbox', { name: 'Fiber' }))
    await waitFor(async () => expect(await loadSettings()).toMatchObject({ showAddedWeight: true, untrackedMacros: ['fiberG'] }))

    await user.click(navButton('Pantry'))
    expect(await screen.findByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
    expect(document.documentElement.style.overflow).toBe('')
    await user.click(screen.getByRole('button', { name: 'Skip tour' }))
    await user.click(navButton('Settings'))
    expect(await screen.findByRole('spinbutton', { name: 'Feet' })).toBeEnabled()
    expect(screen.getByRole('radio', { name: /Metric/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Delete all data' })).toBeEnabled()
  })

  it('can be skipped', async () => {
    const user = userEvent.setup()
    renderAppAt('/', { requireSetup: true })
    await finishSetup(user)

    await user.click(screen.getByRole('button', { name: 'Skip tour' }))

    expect(screen.queryByText(settingsMessage)).not.toBeInTheDocument()
    expect(document.querySelector('[data-tour-highlight]')).toBeNull()
    expect(navButton('Pantry')).not.toHaveAttribute('data-tour')
    expect(navButton('Weight')).not.toHaveAttribute('aria-disabled')
    expect(screen.getByRole('button', { name: 'Delete all data' })).toBeEnabled()
    expect(document.documentElement.style.overflow).toBe('')
  })

  it('isn’t offered when only part of the setup was missing', async () => {
    const user = userEvent.setup()
    await saveProfile(profile)
    renderAppAt('/pantry', { requireSetup: true })

    await user.type(await screen.findByRole('spinbutton', { name: /Current weight/ }), '180')
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
    expect(navButton('Pantry')).not.toHaveAttribute('data-tour')
  })

  it('isn’t offered after importing a backup', async () => {
    const user = userEvent.setup()
    await saveWeightEntry({ date: '2026-12-01', weightKg: 75 })
    await saveProfile(profile)
    const text = JSON.stringify(await exportBackup())
    await resetDb()
    renderAppAt('/pantry', { requireSetup: true })

    await user.upload(await screen.findByLabelText('Import a backup'), new File([text], 'backup.json', { type: 'application/json' }))

    expect(await screen.findByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
    expect(screen.queryByText(settingsMessage)).not.toBeInTheDocument()
  })
})
