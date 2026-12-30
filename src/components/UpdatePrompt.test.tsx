import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { setUpdateWaiting, updateServiceWorker } from '../test/pwaRegisterMock'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)
afterEach(() => {
  setUpdateWaiting(false)
  updateServiceWorker.mockClear()
})

describe('the update prompt', () => {
  it('stays hidden while the app is up to date', async () => {
    renderAppAt('/weight')
    expect(await screen.findByRole('heading', { name: 'Weight' })).toBeInTheDocument()
    expect(screen.queryByText(/new version/)).not.toBeInTheDocument()
  })

  it('offers a new version, and switches to it on Reload', async () => {
    const user = userEvent.setup()
    setUpdateWaiting(true)
    renderAppAt('/weight')

    expect(await screen.findByText('A new version of Give It Time is available.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Reload' }))
    expect(updateServiceWorker).toHaveBeenCalled()
  })

  it('goes away on Later, leaving the update for next time', async () => {
    const user = userEvent.setup()
    setUpdateWaiting(true)
    renderAppAt('/weight')

    await user.click(await screen.findByRole('button', { name: 'Later' }))
    await waitFor(() => expect(screen.queryByText(/new version/)).not.toBeInTheDocument())
    expect(updateServiceWorker).not.toHaveBeenCalled()
  })
})
