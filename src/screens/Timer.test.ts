// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte'
import { afterEach, describe, expect, it } from 'vitest'
import Timer from './Timer.svelte'

afterEach(cleanup)

describe('Timer', () => {
  it('starts with a get-ready lead-in, then stops back to the setup', async () => {
    render(Timer)
    expect(screen.getByText(/6 × 10s on, 60s off/)).toBeTruthy()
    await fireEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(screen.getByText('Get ready')).toBeTruthy()
    expect(screen.getByRole('timer').textContent).toContain('0:05')
    await fireEvent.click(screen.getByRole('button', { name: 'Stop' }))
    expect(screen.getByRole('button', { name: 'Start' })).toBeTruthy()
  })
})
