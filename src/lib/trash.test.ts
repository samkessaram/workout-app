import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { WorkoutDB } from './db'
import { deleteExercise, newExercise, saveExercise } from './exercises'
import { deleteRoutine, entryFor, saveRoutine } from './routines'
import { addSet, closeSession, deleteSession, getActiveSession, startSession } from './sessions'
import { listTrash, purgeTrash, restoreFromTrash, TRASH_DAYS } from './trash'

const opts = { type: 'lower' as const, location: 'gym', trainer: false, timer: true }
const DAY = 24 * 60 * 60 * 1000

describe('trash', () => {
  it('restores a deleted Session with its Suggestion log', async () => {
    const store = new WorkoutDB('t-session')
    const id = await startSession(opts, store, 1000)
    await addSet(id, { exerciseId: 1, weight: 100, unit: 'lb', reps: 10, warmup: false }, store, 2000)
    await closeSession(id, store, 3000)
    await store.suggestionLog.add({ sessionId: id, exerciseId: 1, stage: 'CALIBRATION', rule: 'calibration', suggested: {} })

    const trashId = await deleteSession(id, store)
    expect(await store.sessions.get(id)).toBeUndefined()
    expect(await store.suggestionLog.count()).toBe(0)

    expect(await restoreFromTrash(trashId, store)).toBe(true)
    expect((await store.sessions.get(id))!.sets).toHaveLength(1)
    expect(await store.suggestionLog.count()).toBe(1)
    expect(await listTrash(store)).toEqual([])
    expect(await restoreFromTrash(trashId, store)).toBe(false)
  })

  it('restores a deleted Routine', async () => {
    const store = new WorkoutDB('t-routine')
    const exId = await saveExercise({ ...newExercise('lb'), name: 'Leg Press', equipment: 'machine' }, store)
    const ex = (await store.exercises.get(exId))!
    const id = await saveRoutine({ sessionType: 'lower', name: 'Lower A', entries: [entryFor(ex)] }, store)
    const trashId = await deleteRoutine(id, store)
    expect(await store.routines.count()).toBe(0)
    await restoreFromTrash(trashId, store)
    expect((await store.routines.get(id))!.entries).toHaveLength(1)
  })

  it('restores a deleted Exercise along with its Routine entries, planned slots and Pain flags', async () => {
    const store = new WorkoutDB('t-exercise')
    const exId = await saveExercise({ ...newExercise('lb'), name: 'Leg Press', equipment: 'machine' }, store)
    const ex = (await store.exercises.get(exId))!
    const rid = await saveRoutine({ sessionType: 'lower', name: 'Lower A', entries: [entryFor(ex)] }, store)
    const sid = await startSession({ ...opts, exerciseIds: [exId] }, store)
    await store.painFlags.add({ exerciseId: exId, severity: 'dull', action: 'continue', createdAt: 1 })

    const trashId = await deleteExercise(exId, store)
    expect(await store.exercises.get(exId)).toBeUndefined()
    expect((await store.routines.get(rid))!.entries).toEqual([])
    expect((await store.sessions.get(sid))!.exerciseIds).toEqual([])
    expect(await store.painFlags.count()).toBe(0)

    await restoreFromTrash(trashId, store)
    expect((await store.exercises.get(exId))!.name).toBe('Leg Press')
    expect((await store.routines.get(rid))!.entries).toHaveLength(1)
    expect((await store.sessions.get(sid))!.exerciseIds).toEqual([exId])
    expect(await store.painFlags.count()).toBe(1)
  })

  it('closes a restored open Session when another is in progress', async () => {
    const store = new WorkoutDB('t-busy')
    const gone = await startSession(opts, store, 1000)
    const trashId = await deleteSession(gone, store)
    const live = await startSession(opts, store, 5000)
    await restoreFromTrash(trashId, store)
    expect((await store.sessions.get(gone))!.closedAt).toBe(1000)
    expect((await getActiveSession(store))?.id).toBe(live)
  })

  it('purges entries older than the retention window only', async () => {
    const store = new WorkoutDB('t-purge')
    const old = await startSession(opts, store, 0)
    const recent = await startSession(opts, store, 0)
    const now = 100 * DAY
    await deleteSession(old, store, now - (TRASH_DAYS + 1) * DAY)
    await deleteSession(recent, store, now - DAY)
    await purgeTrash(store, now)
    expect((await listTrash(store)).map((t) => t.rows.sessions![0].id)).toEqual([recent])
  })
})
