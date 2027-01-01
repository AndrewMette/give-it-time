import { screen, waitFor } from '@testing-library/react'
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

  it("saves today's weight and the profile together, then opens the app", async () => {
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

    expect(await screen.findByRole('heading', { name: 'Pantry' })).toBeInTheDocument()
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
