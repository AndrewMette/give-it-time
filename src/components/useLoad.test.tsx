import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import LoadProblem from './LoadProblem'
import { useCallback } from 'react'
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

  it('ignores a refresh for an earlier day that finishes after the day changed', async () => {
    const user = userEvent.setup()
    const pending: Record<string, (names: string[]) => void> = {}
    const loadDay = (day: string) =>
      new Promise<string[]>((resolve) => {
        pending[day] = resolve
      })
    function Day({ day }: { day: string }) {
      return <Names load={useCallback(() => loadDay(day), [day])} />
    }
    const { rerender } = render(<Day day="Monday" />)
    await act(async () => pending.Monday(['Ada']))

    // A change on Monday starts a refresh, then the user moves to Tuesday before it finishes.
    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    const mondayRefresh = pending.Monday
    rerender(<Day day="Tuesday" />)
    await act(async () => pending.Tuesday(['Grace']))
    await act(async () => mondayRefresh(['Ada', 'Alan']))

    expect(screen.getByText('Grace')).toBeInTheDocument()
  })

  it('keeps the newest refresh when an older one finishes last', async () => {
    const user = userEvent.setup()
    const pending: ((names: string[]) => void)[] = []
    const load = () => new Promise<string[]>((resolve) => pending.push(resolve))
    render(<Names load={load} />)
    await act(async () => pending[0](['Ada']))

    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    await user.click(screen.getByRole('button', { name: 'Refresh' }))
    await act(async () => pending[2](['Ada', 'Grace']))
    await act(async () => pending[1](['Ada']))

    expect(screen.getByText('Ada, Grace')).toBeInTheDocument()
  })
})
