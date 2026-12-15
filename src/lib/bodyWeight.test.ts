import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { WorkoutDB } from './db'
import { deleteWeight, inRange, listWeights, logWeight, parseWeight, trendAverage } from './bodyWeight'
import { restoreFromTrash } from './trash'

describe('parseWeight', () => {
  it('accepts plain, decimal and comma-decimal numbers, rounded to a tenth', () => {
    expect(parseWeight('183')).toBe(183)
    expect(parseWeight(' 183.44 ')).toBe(183.4)
    expect(parseWeight('183,5')).toBe(183.5)
  })
  it('rejects blanks, junk, zero, negatives and absurd values', () => {
    for (const bad of ['', 'abc', '0', '-5', '99999', '18 3']) expect(parseWeight(bad)).toBeNull()
  })
})

describe('body weight log', () => {
  it('keeps one reading per date, replacing on a repeat, listed oldest first', async () => {
    const store = new WorkoutDB('bw-log')
    expect(await logWeight('2026-12-02', 184, store)).toBe(false)
    expect(await logWeight('2026-12-01', 185, store)).toBe(false)
    expect(await logWeight('2026-12-02', 183.4, store)).toBe(true)
    expect(await listWeights(store)).toEqual([
      { date: '2026-12-01', weightLb: 185 },
      { date: '2026-12-02', weightLb: 183.4 },
    ])
  })

  it('rejects a bad date or weight', async () => {
    const store = new WorkoutDB('bw-bad')
    await expect(logWeight('12/02/2026', 180, store)).rejects.toThrow('date')
    await expect(logWeight('2026-12-02', 0, store)).rejects.toThrow('weight')
  })

  it('can undo a delete from the trash', async () => {
    const store = new WorkoutDB('bw-undo')
    await logWeight('2026-12-01', 185, store)
    const trashId = await deleteWeight('2026-12-01', store)
    expect(await listWeights(store)).toEqual([])
    await restoreFromTrash(trashId, store)
    expect(await listWeights(store)).toEqual([{ date: '2026-12-01', weightLb: 185 }])
  })
})

describe('ranges and trend', () => {
  const rows = [
    { date: '2026-09-01', weightLb: 190 },
    { date: '2026-11-20', weightLb: 186 },
    { date: '2026-12-10', weightLb: 184 },
  ]
  it('keeps readings from the last N days', () => {
    expect(inRange(rows, '30d', '2026-12-14').map((r) => r.date)).toEqual(['2026-11-20', '2026-12-10'])
    expect(inRange(rows, '90d', '2026-12-14')).toHaveLength(2)
    expect(inRange(rows, '1y', '2026-12-14')).toHaveLength(3)
    expect(inRange(rows, 'all', '2026-12-14')).toHaveLength(3)
  })

  it('averages the trailing 7 days, including the day itself', () => {
    const daily = [180, 182, 184, 186].map((w, i) => ({ date: `2026-12-0${i + 1}`, weightLb: w }))
    expect(trendAverage(daily).map((t) => t.weightLb)).toEqual([180, 181, 182, 183])
    const gap = [{ date: '2026-12-01', weightLb: 180 }, { date: '2026-12-20', weightLb: 190 }]
    expect(trendAverage(gap).map((t) => t.weightLb)).toEqual([180, 190])
  })
})
