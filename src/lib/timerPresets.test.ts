import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { WorkoutDB } from './db'
import { deletePreset, loadPresets, savePreset } from './timerPresets'

describe('timer presets', () => {
  it('keeps several named timers in the order saved', async () => {
    const store = new WorkoutDB('tp-many')
    await savePreset('Dead hangs', { onSec: 10, offSec: 60, reps: 6 }, store)
    await savePreset('Repeaters', { onSec: 7, offSec: 3, reps: 6 }, store)
    const all = await loadPresets(store)
    expect(all.map((p) => [p.name, p.onSec, p.offSec, p.reps])).toEqual([
      ['Dead hangs', 10, 60, 6],
      ['Repeaters', 7, 3, 6],
    ])
  })

  it('updates a timer saved under the same name, ignoring case and spaces', async () => {
    const store = new WorkoutDB('tp-update')
    const [first] = await savePreset('Dead hangs', { onSec: 10, offSec: 60, reps: 6 }, store)
    const all = await savePreset('  dead HANGS ', { onSec: 12, offSec: 60, reps: 8 }, store)
    expect(all).toHaveLength(1)
    expect(all[0]).toMatchObject({ id: first.id, name: 'dead HANGS', onSec: 12, reps: 8 })
  })

  it('rejects a blank name and deletes by id', async () => {
    const store = new WorkoutDB('tp-delete')
    await expect(savePreset('  ', { onSec: 10, offSec: 60, reps: 6 }, store)).rejects.toThrow('name')
    const [a] = await savePreset('A', { onSec: 1, offSec: 1, reps: 1 }, store)
    await savePreset('B', { onSec: 2, offSec: 2, reps: 2 }, store)
    expect((await deletePreset(a.id, store)).map((p) => p.name)).toEqual(['B'])
    expect((await loadPresets(store)).map((p) => p.name)).toEqual(['B'])
  })
})
