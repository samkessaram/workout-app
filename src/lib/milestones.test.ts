import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { WorkoutDB, type Session } from './db'
import { currentMilestones, dismissMilestone, unseenMilestones, weekStreak } from './milestones'

const set = { id: 'a', exerciseId: 1, weight: 100, unit: 'lb' as const, reps: 8, warmup: false, at: 1 }
const session = (date: string, extra: Partial<Session> = {}): Session => ({
  date,
  type: 'upper',
  location: 'gym',
  trainer: false,
  timer: false,
  startedAt: Date.parse(`${date}T12:00:00Z`),
  closedAt: Date.parse(`${date}T13:00:00Z`),
  exerciseIds: [1],
  sets: [set],
  ...extra,
})
const many = (n: number) => Array.from({ length: n }, (_, i) => session(`2024-01-${String((i % 28) + 1).padStart(2, '0')}`))

describe('weekStreak', () => {
  // 2026-12-14 is a Monday.
  it('counts consecutive Monday-to-Sunday weeks with a workout', () => {
    const s = [session('2026-12-13'), session('2026-12-03'), session('2026-11-26'), session('2026-11-10')]
    expect(weekStreak(s, '2026-12-15')).toBe(3) // the week of 11-09 is not adjacent
  })

  it('keeps last week\'s streak alive until this week is over', () => {
    const s = [session('2026-12-08'), session('2026-12-01')]
    expect(weekStreak(s, '2026-12-15')).toBe(2)
    expect(weekStreak(s, '2026-12-22')).toBe(0)
  })

  it('counts two workouts in one week once, and ignores open or empty Sessions', () => {
    const s = [session('2026-12-14'), session('2026-12-16'), session('2026-12-07', { closedAt: undefined }), session('2026-12-08', { sets: [] })]
    expect(weekStreak(s, '2026-12-17')).toBe(1)
  })
})

describe('currentMilestones', () => {
  it('fires on exact workout counts only', () => {
    expect(currentMilestones(many(10), '2030-01-01').map((m) => m.key)).toEqual(['workouts:10'])
    expect(currentMilestones(many(11), '2030-01-01')).toEqual([])
  })

  it('fires on a streak milestone', () => {
    const s = ['2026-12-14', '2026-12-07', '2026-11-30', '2026-11-23'].map((d) => session(d))
    expect(currentMilestones(s, '2026-12-15').map((m) => m.key)).toEqual(['streak:4'])
  })
})

describe('unseenMilestones', () => {
  it('hides a dismissed milestone', async () => {
    const store = new WorkoutDB('milestones')
    await store.sessions.bulkAdd(many(10))
    expect((await unseenMilestones('2030-01-01', store)).map((m) => m.key)).toEqual(['workouts:10'])
    await dismissMilestone('workouts:10', store)
    expect(await unseenMilestones('2030-01-01', store)).toEqual([])
  })
})
