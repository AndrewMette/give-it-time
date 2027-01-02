import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { version } from '../../package.json'
import { exportBackup } from '../db/backup'
import { listExerciseLogEntries, saveExerciseLogEntry } from '../db/exerciseLog'
import { listFoodLogEntries, saveFoodLogEntry } from '../db/foodLog'
import { listFoods, saveFood } from '../db/foods'
import { loadProfile, saveProfile } from '../db/profile'
import { defaultSettings, loadSettings, saveSettings } from '../db/settings'
import { listWeightEntries, saveWeightEntry } from '../db/weightEntries'
import { daysBetween, formatIsoDate, todayIso } from '../dates'
import { breakDb } from '../test/breakDb'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

describe('SettingsPage', () => {
  it('shows the app’s version', async () => {
    renderAppAt('/settings')
    expect(await screen.findByText(`Give It Time ${version}`)).toBeInTheDocument()
  })

  it('defaults to imperial units', async () => {
    renderAppAt('/settings')
    expect(await screen.findByRole('radio', { name: 'Imperial (lb, mi, ft, in)' })).toBeChecked()
  })

  it('shows the saved units', async () => {
    await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
    renderAppAt('/settings')
    expect(await screen.findByRole('radio', { name: 'Metric (kg, km, m, cm)' })).toBeChecked()
  })

  it('saves new units when selected', async () => {
    const user = userEvent.setup()
    renderAppAt('/settings')

    await user.click(await screen.findByRole('radio', { name: 'Metric (kg, km, m, cm)' }))

    expect(screen.getByRole('radio', { name: 'Metric (kg, km, m, cm)' })).toBeChecked()
    await waitFor(async () => expect(await loadSettings()).toEqual({ ...defaultSettings, unitSystem: 'metric' }))
  })

  it('shows the profile and saves changes to it', async () => {
    const user = userEvent.setup()
    await saveProfile({ heightCm: 177.8, birthDate: '1990-05-14', sex: 'female' })
    renderAppAt('/settings')

    const inches = await screen.findByRole('spinbutton', { name: 'Inches' })
    expect(screen.getByRole('spinbutton', { name: 'Feet' })).toHaveValue(5)
    expect(inches).toHaveValue(10)
    expect(screen.getByLabelText('Date of birth')).toHaveValue('1990-05-14')
    expect(screen.getByRole('button', { name: 'Female' })).toHaveAttribute('aria-pressed', 'true')
    const save = screen.getByRole('button', { name: 'Save' })
    expect(save).toBeDisabled()

    await user.clear(inches)
    await user.type(inches, '11')
    await user.click(screen.getByRole('button', { name: 'Male' }))
    await user.click(save)

    expect(await screen.findByText('Saved')).toBeInTheDocument()
    expect(save).toBeDisabled()
    const saved = await loadProfile()
    expect(saved).toMatchObject({ birthDate: '1990-05-14', sex: 'male' })
    expect(saved?.heightCm).toBeCloseTo(180.34)
  })

  it('shows the height in centimeters after switching to metric', async () => {
    const user = userEvent.setup()
    await saveProfile({ heightCm: 177.8, birthDate: '1990-05-14', sex: 'female' })
    renderAppAt('/settings')

    await user.click(await screen.findByRole('radio', { name: 'Metric (kg, km, m, cm)' }))
    expect(screen.getByRole('spinbutton', { name: 'Centimeters' })).toHaveValue(178)
    expect(screen.queryByRole('spinbutton', { name: 'Feet' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('puts a setting back and says so when it can’t be saved', async () => {
    const user = userEvent.setup()
    renderAppAt('/settings')
    const metric = await screen.findByRole('radio', { name: 'Metric (kg, km, m, cm)' })
    await breakDb()

    await user.click(metric)

    expect(await screen.findByRole('alert')).toHaveTextContent(/^Couldn’t save that setting\./)
    expect(screen.getByRole('radio', { name: 'Imperial (lb, mi, ft, in)' })).toBeChecked()
  })

  it('turns on asking for added weight', async () => {
    const user = userEvent.setup()
    renderAppAt('/settings')

    const checkbox = await screen.findByRole('checkbox', { name: 'Ask for added weight on walks and jogs' })
    expect(checkbox).not.toBeChecked()
    await user.click(checkbox)
    await waitFor(async () => expect(await loadSettings()).toEqual({ ...defaultSettings, showAddedWeight: true }))
  })

  it('tracks every macro by default', async () => {
    renderAppAt('/settings')
    for (const name of ['Protein', 'Carbs', 'Fat', 'Fiber']) {
      expect(await screen.findByRole('checkbox', { name })).toBeChecked()
    }
  })

  it('saves which macros are tracked', async () => {
    const user = userEvent.setup()
    renderAppAt('/settings')

    await user.click(await screen.findByRole('checkbox', { name: 'Carbs' }))
    await user.click(screen.getByRole('checkbox', { name: 'Fiber' }))
    expect(screen.getByRole('checkbox', { name: 'Carbs' })).not.toBeChecked()
    await waitFor(async () => expect((await loadSettings()).untrackedMacros).toEqual(['carbsG', 'fiberG']))

    await user.click(screen.getByRole('checkbox', { name: 'Carbs' }))
    await waitFor(async () => expect((await loadSettings()).untrackedMacros).toEqual(['fiberG']))
  })

  describe('delete all data', () => {
    beforeEach(async () => {
      await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
      await saveWeightEntry({ date: '2026-12-20', weightKg: 82 })
      await saveFood({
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
      })
    })

    it('keeps everything when the confirmation is cancelled', async () => {
      const user = userEvent.setup()
      renderAppAt('/settings')

      await user.click(await screen.findByRole('button', { name: 'Delete all data' }))
      const dialog = screen.getByRole('dialog', { name: 'Delete all data?' })
      expect(dialog).toHaveTextContent(
        'This permanently deletes all of your weights, foods, recipes, logged food, exercises, profile, and settings from this device.',
      )
      await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(await listWeightEntries()).toHaveLength(1)
      expect(await listFoods()).toHaveLength(1)
      expect(await loadSettings()).toEqual({ ...defaultSettings, unitSystem: 'metric' })
    })

    it('erases weights, foods, logged food, exercises, the profile and settings once confirmed', async () => {
      const user = userEvent.setup()
      await saveProfile({ heightCm: 165, birthDate: '1985-01-02', sex: 'male' })
      await saveFoodLogEntry({ id: 'f1', date: todayIso(), name: 'Latte', loggedAt: 1, calories: 190, proteinG: 12, carbsG: 0, fatG: 0, fiberG: 0 })
      await saveExerciseLogEntry({ id: 'e1', date: todayIso(), activity: 'other', label: 'Tennis', minutes: 0, caloriesBurned: 410, loggedAt: 1 })
      renderAppAt('/settings')
      expect(await screen.findByRole('spinbutton', { name: 'Centimeters' })).toHaveValue(165)
      expect(await screen.findByRole('radio', { name: 'Metric (kg, km, m, cm)' })).toBeChecked()

      await user.click(screen.getByRole('button', { name: 'Delete all data' }))
      await user.click(
        within(screen.getByRole('dialog', { name: 'Delete all data?' })).getByRole('button', { name: 'Delete everything' }),
      )

      expect(await screen.findByText('All data deleted')).toBeInTheDocument()
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(screen.getByRole('radio', { name: 'Imperial (lb, mi, ft, in)' })).toBeChecked()
      expect(await listWeightEntries()).toEqual([])
      expect(await listFoods()).toEqual([])
      expect(await listFoodLogEntries(todayIso())).toEqual([])
      expect(await listExerciseLogEntries(todayIso())).toEqual([])
      expect(await loadSettings()).toEqual(defaultSettings)
      expect(await loadProfile()).toBeUndefined()
      expect(await screen.findByRole('spinbutton', { name: 'Feet' })).toHaveValue(null)
    })

    it('focuses Cancel so an accidental Enter does not delete anything', async () => {
      const user = userEvent.setup()
      renderAppAt('/settings')

      await user.click(await screen.findByRole('button', { name: 'Delete all data' }))

      expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' })).toHaveFocus()
    })
  })

  describe('export and import', () => {
    async function backupFile(name = 'backup.json') {
      await saveSettings({ ...defaultSettings, unitSystem: 'metric' })
      await saveWeightEntry({ date: '2026-12-01', weightKg: 75 })
      await saveWeightEntry({ date: '2026-12-15', weightKg: 74 })
      await saveProfile({ heightCm: 165, birthDate: '1985-01-02', sex: 'female' })
      const text = JSON.stringify(await exportBackup(new Date(2026, 11, 20, 9)))
      await resetDb()
      return new File([text], name, { type: 'application/json' })
    }

    it('downloads a backup of everything', async () => {
      const user = userEvent.setup()
      await saveWeightEntry({ date: '2026-12-20', weightKg: 82 })
      const blobs: Blob[] = []
      URL.createObjectURL = jest.fn((blob: Blob) => {
        blobs.push(blob)
        return 'blob:backup'
      })
      URL.revokeObjectURL = jest.fn()
      const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
        expect(this.download).toBe(`give-it-time-backup-${todayIso()}.json`)
      })
      renderAppAt('/settings')
      expect(await screen.findByText('No backups yet')).toBeInTheDocument()

      await user.click(await screen.findByRole('button', { name: 'Export data' }))

      expect(await screen.findByText('Backup downloaded')).toBeInTheDocument()
      expect(screen.getByText('Last backup: today')).toBeInTheDocument()
      expect((await loadSettings()).lastBackupAt).not.toBeNull()
      expect(click).toHaveBeenCalledTimes(1)
      const backup = JSON.parse(await blobs[0].text())
      expect(backup.stores.weightEntries.map((record: { value: { weightKg: number } }) => record.value.weightKg)).toEqual([82])
      click.mockRestore()
    })

    it('doesn’t count a backup when the share sheet is closed without saving', async () => {
      const user = userEvent.setup()
      renderAppAt('/settings')
      const exportButton = await screen.findByRole('button', { name: 'Export data' })
      // A phone, after rendering so the theme doesn't pick up this stand-in for matchMedia.
      const share = jest.fn().mockRejectedValue(new DOMException('Share canceled', 'AbortError'))
      window.matchMedia = jest.fn().mockReturnValue({ matches: true })
      Object.assign(navigator, { canShare: () => true, share })
      try {
        await user.click(exportButton)

        await waitFor(() => expect(share).toHaveBeenCalled())
        expect(screen.getByText('No backups yet')).toBeInTheDocument()
        expect((await loadSettings()).lastBackupAt).toBeNull()
      } finally {
        delete (window as { matchMedia?: unknown }).matchMedia
        delete (navigator as { canShare?: unknown }).canShare
        delete (navigator as { share?: unknown }).share
      }
    })

    it('shares only the backup file on a phone, so saving it doesn’t add a text file', async () => {
      const user = userEvent.setup()
      renderAppAt('/settings')
      const exportButton = await screen.findByRole('button', { name: 'Export data' })
      // A phone, after rendering so the theme doesn't pick up this stand-in for matchMedia.
      const share = jest.fn().mockResolvedValue(undefined)
      window.matchMedia = jest.fn().mockReturnValue({ matches: true })
      Object.assign(navigator, { canShare: () => true, share })
      try {
        await user.click(exportButton)

        expect(await screen.findByText('Last backup: today')).toBeInTheDocument()
        expect(share).toHaveBeenCalledTimes(1)
        const [shared] = share.mock.calls[0] as [ShareData]
        expect(Object.keys(shared)).toEqual(['files'])
        expect(shared.files?.map((file) => file.name)).toEqual([`give-it-time-backup-${todayIso()}.json`])
      } finally {
        delete (window as { matchMedia?: unknown }).matchMedia
        delete (navigator as { canShare?: unknown }).canShare
        delete (navigator as { share?: unknown }).share
      }
    })

    it('says how long ago the last backup was', async () => {
      await saveSettings({ ...defaultSettings, lastBackupAt: new Date(2026, 11, 8, 20).getTime() })
      renderAppAt('/settings')
      expect(await screen.findByText(`Last backup: ${daysBetween('2026-12-08', todayIso())} days ago`)).toBeInTheDocument()
    })

    it('replaces everything with an imported backup once confirmed', async () => {
      const user = userEvent.setup()
      const file = await backupFile()
      await saveWeightEntry({ date: '2026-12-27', weightKg: 90 })
      await saveProfile({ heightCm: 190, birthDate: '1970-03-03', sex: 'male' })
      renderAppAt('/settings')
      expect(await screen.findByRole('radio', { name: 'Imperial (lb, mi, ft, in)' })).toBeChecked()

      await user.upload(screen.getByLabelText('Import data'), file)
      const dialog = await screen.findByRole('dialog', { name: 'Replace all data?' })
      expect(dialog).toHaveTextContent(`The backup from ${formatIsoDate('2026-12-20')} has 2 weights, 0 foods and recipes, 0 foods logged, 0 exercises and your profile.`)
      await user.click(within(dialog).getByRole('button', { name: 'Replace data' }))

      expect(await screen.findByText('Data imported')).toBeInTheDocument()
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      // Settings and the profile form show the backup's, without leaving the page.
      expect(screen.getByRole('radio', { name: 'Metric (kg, km, m, cm)' })).toBeChecked()
      expect(await screen.findByRole('button', { name: 'Female' })).toHaveAttribute('aria-pressed', 'true')
      expect((await listWeightEntries()).map((entry) => entry.date)).toEqual(['2026-12-01', '2026-12-15'])
      // What's here now is that backup, so it counts as the last one.
      expect(screen.getByText(`Last backup: ${daysBetween('2026-12-20', todayIso())} days ago`)).toBeInTheDocument()
    })

    it('keeps everything when the import is cancelled', async () => {
      const user = userEvent.setup()
      const file = await backupFile()
      await saveWeightEntry({ date: '2026-12-27', weightKg: 90 })
      renderAppAt('/settings')

      await user.upload(await screen.findByLabelText('Import data'), file)
      await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Cancel' }))

      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect((await listWeightEntries()).map((entry) => entry.date)).toEqual(['2026-12-27'])
    })

    it('says when deleting everything fails', async () => {
      const user = userEvent.setup()
      renderAppAt('/settings')
      await user.click(await screen.findByRole('button', { name: 'Delete all data' }))
      await breakDb()

      await user.click(within(screen.getByRole('dialog', { name: 'Delete all data?' })).getByRole('button', { name: 'Delete everything' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(/^Couldn’t delete your data\./)
      expect(screen.queryByText('All data deleted')).not.toBeInTheDocument()
    })

    it('says when an import fails', async () => {
      const user = userEvent.setup()
      const file = await backupFile()
      renderAppAt('/settings')
      await user.upload(await screen.findByLabelText('Import data'), file)
      const dialog = await screen.findByRole('dialog', { name: 'Replace all data?' })
      await breakDb()

      await user.click(within(dialog).getByRole('button', { name: 'Replace data' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(/^Couldn’t import that backup\./)
      expect(screen.queryByText('Data imported')).not.toBeInTheDocument()
    })

    it('says why a file can’t be imported, and changes nothing', async () => {
      const user = userEvent.setup()
      await saveWeightEntry({ date: '2026-12-27', weightKg: 90 })
      renderAppAt('/settings')

      await user.upload(await screen.findByLabelText('Import data'), new File(['not a backup'], 'notes.json', { type: 'application/json' }))

      expect(await screen.findByRole('alert')).toHaveTextContent('This file isn’t a Give It Time backup.')
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(await listWeightEntries()).toHaveLength(1)
    })
  })
})
