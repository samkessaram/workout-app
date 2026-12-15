import { db, type TrashEntry } from './db'
import { lastActivity } from './sessions'

export const TRASH_DAYS = 30
const DAY = 24 * 60 * 60 * 1000

export async function listTrash(store = db): Promise<TrashEntry[]> {
  return (await store.trash.toArray()).sort((a, b) => b.deletedAt - a.deletedAt)
}

/** Puts back every row the delete removed or changed. Returns false when it was already restored or expired. */
export async function restoreFromTrash(id: number, store = db): Promise<boolean> {
  return store.transaction('rw', store.tables, async () => {
    const entry = await store.trash.get(id)
    if (!entry) return false
    const { rows } = entry
    if (rows.exercises) await store.exercises.bulkPut(rows.exercises)
    if (rows.routines) await store.routines.bulkPut(rows.routines)
    if (rows.painFlags) await store.painFlags.bulkPut(rows.painFlags)
    if (rows.bodyWeights) await store.bodyWeights.bulkPut(rows.bodyWeights)
    if (rows.suggestionLog) await store.suggestionLog.bulkPut(rows.suggestionLog)
    if (rows.sessions) {
      const busy = (await store.sessions.toArray()).some((s) => s.closedAt === undefined)
      // Only one Session may be open, so a restored one yields to the one in progress.
      await store.sessions.bulkPut(
        rows.sessions.map((s) => (busy && s.closedAt === undefined ? { ...s, closedAt: lastActivity(s) } : s)),
      )
    }
    await store.trash.delete(id)
    return true
  })
}

export async function purgeTrash(store = db, now = Date.now()): Promise<void> {
  await store.trash.where('deletedAt').below(now - TRASH_DAYS * DAY).delete()
}
