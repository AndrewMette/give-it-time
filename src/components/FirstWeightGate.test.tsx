import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { todayIso } from '../dates'
import { loadSettings } from '../db/settings'
import { listWeightEntries, saveWeightEntry } from '../db/weightEntries'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'
import { toKg } from '../units'

beforeEach(resetDb)

describe('first weight', () => {
  it('requires a weight before showing the app when none is recorded', async () => {
    renderAppAt('/foods', { requireFirstWeight: true })

    expect(await screen.findByRole('heading', { name: 'Welcome to Give It Time' })).toBeInTheDocument()
    expect(screen.queryByRole('navigation')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Foods' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
  })

  it("records today's weight and then opens the app", async () => {
    const user = userEvent.setup()
    renderAppAt('/foods', { requireFirstWeight: true })

    await user.type(await screen.findByRole('spinbutton', { name: /Current weight/ }), '181.4')
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByRole('heading', { name: 'Foods' })).toBeInTheDocument()
    const [entry] = await listWeightEntries()
    expect(entry.date).toBe(todayIso())
    expect(entry.weightKg).toBeCloseTo(toKg(181.4, 'lb'))
  })

  it('lets the user choose kilograms, which also becomes their unit setting', async () => {
    const user = userEvent.setup()
    renderAppAt('/weight', { requireFirstWeight: true })

    expect(await screen.findByRole('button', { name: 'Pounds (lb)' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(screen.getByRole('button', { name: 'Kilograms (kg)' }))
    expect(screen.getByRole('button', { name: 'Kilograms (kg)' })).toHaveAttribute('aria-pressed', 'true')

    await user.type(screen.getByRole('spinbutton', { name: /Current weight/ }), '82.5')
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('82.5 kg')).toBeInTheDocument()
    expect((await listWeightEntries())[0].weightKg).toBe(82.5)
    await waitFor(async () => expect((await loadSettings()).weightUnit).toBe('kg'))
  })

  it('skips straight to the app when a weight is already recorded', async () => {
    await saveWeightEntry({ date: '2026-12-01', weightKg: 80 })
    renderAppAt('/foods', { requireFirstWeight: true })

    expect(await screen.findByRole('heading', { name: 'Foods' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Welcome to Give It Time' })).not.toBeInTheDocument()
  })
})
