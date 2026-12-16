import { db, type Session } from './db'
import { getSetting, setSetting } from './settings.svelte'

export interface Milestone {
  /** Stable id, so a dismissed one stays dismissed. */
  key: string
  message: string
}

export const WORKOUT_MILESTONES = [1, 10, 25, 50, 75, 100, 150, 200, 250, 300, 400, 500]
export const STREAK_MILESTONES = [4, 8, 12, 26, 52, 104]

const DAY = 24 * 60 * 60 * 1000
const dayNumber = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY)
/** Weeks run Monday to Sunday; 1970-01-01 was a Thursday, so shift to make the Monday the boundary. */
const weekNumber = (date: string) => Math.floor((dayNumber(date) + 3) / 7)

/** Closed Sessions with at least one Set. An open or empty Session is not a workout yet. */
const workouts = (sessions: Session[]) => sessions.filter((s) => s.closedAt !== undefined && s.sets.length > 0)

/**
 * Consecutive calendar weeks with a workout, ending this week. A week with no workout yet does not
 * break the streak until it is over, so the streak may end last week.
 */
export function weekStreak(sessions: Session[], today: string): number {
  const weeks = new Set(workouts(sessions).map((s) => weekNumber(s.date)))
  const thisWeek = weekNumber(today)
  let w = weeks.has(thisWeek) ? thisWeek : thisWeek - 1
  let n = 0
  while (weeks.has(w)) {
    n++
    w--
  }
  return n
}

/** Milestones the lifter has reached right now: their workout count or week streak is exactly on one. */
export function currentMilestones(sessions: Session[], today: string): Milestone[] {
  const out: Milestone[] = []
  const count = workouts(sessions).length
  if (WORKOUT_MILESTONES.includes(count)) {
    out.push({
      key: `workouts:${count}`,
      message: count === 1 ? 'First workout logged. Nice start.' : `Workout #${count} done. Keep it going.`,
    })
  }
  const streak = weekStreak(sessions, today)
  if (STREAK_MILESTONES.includes(streak)) {
    out.push({ key: `streak:${streak}`, message: `${streak} weeks in a row with a workout.` })
  }
  return out
}

export async function unseenMilestones(today: string, store = db): Promise<Milestone[]> {
  const seen = await getSetting<string[]>('milestonesSeen', [], store)
  return currentMilestones(await store.sessions.toArray(), today).filter((m) => !seen.includes(m.key))
}

export async function dismissMilestone(key: string, store = db): Promise<void> {
  const seen = await getSetting<string[]>('milestonesSeen', [], store)
  if (!seen.includes(key)) await setSetting('milestonesSeen', [...seen, key], store)
}
