import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { openDB } from 'idb'
import { DB_NAME, DB_VERSION } from '../db/db'
import { renderAppAt } from '../test/renderWithRouter'
import { resetDb } from '../test/resetDb'

beforeEach(resetDb)

describe('startup problems', () => {
  it('says the data couldn’t be opened, and opens the app on Try again', async () => {
    const user = userEvent.setup()
    const open = jest.spyOn(indexedDB, 'open').mockImplementationOnce(() => {
      throw new DOMException('Broken', 'UnknownError')
    })
    renderAppAt('/weight')

    expect(await screen.findByRole('heading', { name: 'Couldn’t open your data' })).toBeInTheDocument()
    expect(screen.getByText(/Your data hasn’t been changed/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByRole('heading', { name: 'Weight' })).toBeInTheDocument()
    open.mockRestore()
  })

  it('asks for a reload when a newer version has the database', async () => {
    ;(await openDB(DB_NAME, DB_VERSION + 1)).close()
    renderAppAt('/weight')

    expect(await screen.findByRole('heading', { name: 'Give It Time was updated' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  })

  // Needs a version before the current one, so it only runs once DB_VERSION is past 1 (it was reset to 1).
  ;(DB_VERSION > 1 ? it : it.skip)('waits for other tabs to close before finishing an update', async () => {
    // Another tab still on the previous version, with every store but the newest.
    const older = await openDB(DB_NAME, DB_VERSION - 1, {
      upgrade(db) {
        db.createObjectStore('weightEntries', { keyPath: 'id' }).createIndex('byDate', 'date')
        db.createObjectStore('settings')
      },
    })
    renderAppAt('/weight')

    expect(await screen.findByRole('heading', { name: 'Finishing an update' })).toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    older.close()

    expect(await screen.findByRole('heading', { name: 'Weight' })).toBeInTheDocument()
  })
})
