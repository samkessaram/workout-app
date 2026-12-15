import { db } from './db'
import type { IntervalConfig } from './interval'
import { getSetting, setSetting } from './settings.svelte'

export interface TimerPreset extends IntervalConfig {
  id: string
  name: string
}

const KEY = 'timerPresets'

export async function loadPresets(store = db): Promise<TimerPreset[]> {
  return getSetting<TimerPreset[]>(KEY, [], store)
}

/** Saves under a name. An existing preset with the same name (ignoring case) is updated in place. */
export async function savePreset(name: string, config: IntervalConfig, store = db): Promise<TimerPreset[]> {
  const clean = name.trim()
  if (!clean) throw new Error('Give the timer a name')
  const { onSec, offSec, reps } = config
  const all = await loadPresets(store)
  const i = all.findIndex((p) => p.name.toLowerCase() === clean.toLowerCase())
  const next: TimerPreset = { id: i >= 0 ? all[i].id : crypto.randomUUID(), name: clean, onSec, offSec, reps }
  const out = i >= 0 ? all.map((p, j) => (j === i ? next : p)) : [...all, next]
  await setSetting(KEY, out, store)
  return out
}

export async function deletePreset(id: string, store = db): Promise<TimerPreset[]> {
  const out = (await loadPresets(store)).filter((p) => p.id !== id)
  await setSetting(KEY, out, store)
  return out
}
