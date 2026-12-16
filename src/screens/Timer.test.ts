// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { db } from '../lib/db'
import { getSetting } from '../lib/settings.svelte'
import { loadPresets } from '../lib/timerPresets'
import Timer from './Timer.svelte'

afterEach(async () => {
  cleanup()
  await db.delete()
  await db.open()
})

describe('Timer', () => {
  it('starts with a get-ready lead-in, then stops back to the setup', async () => {
    render(Timer)
    expect(screen.getByText(/6 × 10s on, 60s off/)).toBeTruthy()
    await fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText('Get ready')).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toContain('0:05')
    // Start saves the last-used intervals; let that finish before the database is torn down.
    await waitFor(async () => expect(await getSetting('intervalConfig', null)).not.toBeNull())
    await fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy()
  })

  it('offers a Reset once finished that runs the same intervals again', async () => {
    vi.useFakeTimers()
    try {
      render(Timer)
      await fireEvent.click(screen.getByRole('button', { name: 'Start' }))
      await vi.advanceTimersByTimeAsync(10 * 60 * 1000)
      expect(screen.getByText('Done')).toBeTruthy()
      await fireEvent.click(screen.getByRole('button', { name: 'Reset' }))
      expect(screen.getByText('Get ready')).toBeTruthy()
      expect(screen.getByRole('timer').textContent).toContain('0:05')
    } finally {
      vi.useRealTimers()
    }
  })

  it('saves named timers, lists several, loads one back and deletes it', async () => {
    render(Timer)
    // Let the screen's initial reads of saved settings finish before the database is reset.
    await new Promise((r) => setTimeout(r, 50))
    const name = screen.getByLabelText('Timer name')
    await fireEvent.input(name, { target: { value: 'Dead hangs' } })
    await fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText(/Dead hangs/, { selector: 'button' })

    // Change the intervals, save a second timer under another name.
    await fireEvent.click(screen.getAllByRole('button', { name: 'Increase' })[0])
    await fireEvent.input(name, { target: { value: 'Repeaters' } })
    await fireEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByText(/Repeaters/, { selector: 'button' })
    expect(screen.getByText(/6 × 10s on, 60s off/, { selector: 'button *, button' })).toBeTruthy()

    // Loading the first puts its intervals and name back.
    await fireEvent.click(screen.getByText(/Dead hangs/, { selector: 'button' }))
    expect((name as HTMLInputElement).value).toBe('Dead hangs')

    await fireEvent.click(screen.getByRole('button', { name: 'Delete Dead hangs' }))
    await fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
    await waitFor(async () => expect((await loadPresets()).map((p) => p.name)).toEqual(['Repeaters']))
    expect(screen.queryByText(/Dead hangs/, { selector: 'button' })).toBeNull()
    expect(screen.getByText(/Repeaters/, { selector: 'button' })).toBeTruthy()
  })
})
