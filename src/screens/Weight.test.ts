// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/svelte'
import { afterEach, describe, expect, it } from 'vitest'
import { db } from '../lib/db'
import { listWeights, logWeight } from '../lib/bodyWeight'
import { todayStr } from '../lib/sessions'
import Weight from './Weight.svelte'

afterEach(async () => {
  cleanup()
  await db.delete()
  await db.open()
})

describe('Weight', () => {
  it('logs today by default from a typed number, then shows it in the graph and list', async () => {
    const { container } = render(Weight)
    expect(screen.getByText('Log a weight to start your graph.')).toBeTruthy()
    const input = screen.getByLabelText('Weight in lb') as HTMLInputElement
    expect(input.getAttribute('inputmode')).toBe('decimal')
    expect((screen.getByLabelText('Date') as HTMLInputElement).value).toBe(todayStr())

    await fireEvent.input(input, { target: { value: '183.4' } })
    await fireEvent.click(screen.getByRole('button', { name: 'Log weight' }))
    await screen.findByText(new RegExp(`Logged 183.4 lb for ${todayStr()}`))
    expect(await listWeights()).toEqual([{ date: todayStr(), weightLb: 183.4 }])
    expect(input.value).toBe('')
    await waitFor(() => expect(container.querySelector('svg[role="img"]')).toBeTruthy())
    expect(screen.getByRole('button', { name: `Delete ${todayStr()}` })).toBeTruthy()
  })

  it('refuses something that is not a weight and logs nothing', async () => {
    render(Weight)
    await fireEvent.input(screen.getByLabelText('Weight in lb'), { target: { value: 'abc' } })
    await fireEvent.click(screen.getByRole('button', { name: 'Log weight' }))
    await screen.findByRole('alert')
    expect(await listWeights()).toEqual([])
  })

  it('deletes a reading', async () => {
    await logWeight(todayStr(), 185)
    render(Weight)
    await fireEvent.click(await screen.findByRole('button', { name: `Delete ${todayStr()}` }))
    await waitFor(async () => expect(await listWeights()).toEqual([]))
    await screen.findByText('Log a weight to start your graph.')
  })
})
