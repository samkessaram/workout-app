import { db, type BodyWeight } from './db'

export const MAX_WEIGHT_LB = 1500

/** Parses what was typed ("183.4", "183,4"). Null when it is not a plausible weight. */
export function parseWeight(text: string): number | null {
  const n = Number(text.trim().replace(',', '.'))
  if (!Number.isFinite(n) || n <= 0 || n > MAX_WEIGHT_LB) return null
  return Math.round(n * 10) / 10
}

export const dayNum = (date: string): number => Math.round(Date.parse(`${date}T00:00:00Z`) / 86_400_000)

export async function listWeights(store = db): Promise<BodyWeight[]> {
  return (await store.bodyWeights.toArray()).sort((a, b) => a.date.localeCompare(b.date))
}

/** One reading per date: logging a date again replaces it. Returns true when it replaced one. */
export async function logWeight(date: string, weightLb: number, store = db): Promise<boolean> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Pick a date')
  if (!(weightLb > 0 && weightLb <= MAX_WEIGHT_LB)) throw new Error('Enter a weight in lb')
  return store.transaction('rw', store.bodyWeights, async () => {
    const existed = (await store.bodyWeights.get(date)) !== undefined
    await store.bodyWeights.put({ date, weightLb })
    return existed
  })
}

/** Removes a reading, keeping a copy in the trash. Returns the trash id for undo. */
export async function deleteWeight(date: string, store = db, now = Date.now()): Promise<number> {
  return store.transaction('rw', store.bodyWeights, store.trash, async () => {
    const row = await store.bodyWeights.get(date)
    if (!row) throw new Error(`No weight logged for ${date}`)
    const trashId = (await store.trash.add({ label: `Weight ${row.date} · ${row.weightLb} lb`, deletedAt: now, rows: { bodyWeights: [row] } })) as number
    await store.bodyWeights.delete(date)
    return trashId
  })
}

export const RANGES = ['30d', '90d', '1y', 'all'] as const
export type Range = (typeof RANGES)[number]
const RANGE_DAYS: Record<Exclude<Range, 'all'>, number> = { '30d': 30, '90d': 90, '1y': 365 }

/** Readings from the last N days up to and including `today`; `entries` must be sorted by date. */
export function inRange(entries: BodyWeight[], range: Range, today: string): BodyWeight[] {
  if (range === 'all') return entries
  const from = dayNum(today) - RANGE_DAYS[range]
  return entries.filter((e) => dayNum(e.date) >= from)
}

/** Average of the readings in the trailing `days` days (including the day itself), per reading. */
export function trendAverage(entries: BodyWeight[], days = 7): BodyWeight[] {
  return entries.map((e) => {
    const end = dayNum(e.date)
    const window = entries.filter((x) => dayNum(x.date) > end - days && dayNum(x.date) <= end)
    const avg = window.reduce((t, x) => t + x.weightLb, 0) / window.length
    return { date: e.date, weightLb: Math.round(avg * 10) / 10 }
  })
}

export function fmtLb(n: number): string {
  return `${Math.round(n * 10) / 10} lb`
}
