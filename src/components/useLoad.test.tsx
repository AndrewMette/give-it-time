import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoadProblem from './LoadProblem'
import { useLoad } from './useLoad'

function Names({ load }: { load: () => Promise<string[]> }) {
  const { data, error, failed, reload, retry } = useLoad(load)
  if (failed) return <LoadProblem what="the names" error={error} onRetry={retry} />
  if (!data) return null
  return (
    <>
      <p>{data.join(', ')}</p>
      <button onClick={() => void reload()}>Refresh</button>
    </>
  )
}

describe('useLoad', () => {
  it('shows what went wrong when loading fails, and loads again on Try again', async () => {
    const user = userEvent.setup()
    const load = jest.fn<Promise<string[]>, []>().mockRejectedValueOnce(new Error('disk')).mockResolvedValue(['Ada'])
    render(<Names load={load} />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Couldn’t load the names. Something went wrong with the data stored on this device.',
    )
    await user.click(screen.getByRole('button', { name: 'Try again' }))

    expect(await screen.findByText('Ada')).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('offers Reload instead when a newer version of the app took over the data', async () => {
    const outdated = Object.assign(new Error('closed'), { name: 'VersionError' })
    render(<Names load={() => Promise.reject(outdated)} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('Give It Time was updated in another tab or window.')
    expect(screen.getByRole('button', { name: 'Reload' })).toBeInTheDocument()
  })

  it('shows the problem if refreshing after a change fails', async () => {
    const user = userEvent.setup()
    const load = jest.fn<Promise<string[]>, []>().mockResolvedValueOnce(['Ada']).mockRejectedValue(new Error('disk'))
    render(<Names load={load} />)

    await user.click(await screen.findByRole('button', { name: 'Refresh' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load the names.')
    expect(screen.queryByText('Ada')).not.toBeInTheDocument()
  })
})
